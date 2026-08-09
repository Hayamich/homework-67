const express = require('express');
const router = express.Router();
const { getDB } = require('../config/db');

/**
 * 1. GET /api/products/process-cursor
 * Використання MongoDB Cursor для потокової (Stream) обробки документів.
 * Послідовно перебирає документи без завантаження всього масиву в оперативну пам'ять (RAM).
 */
router.get('/process-cursor', async (req, res) => {
    try {
        const db = getDB();
        const cursor = db.collection('products').find({});

        // Встановлюємо HTTP-заголовки для потокового JSON
        res.setHeader('Content-Type', 'application/json');
        res.write('[\n');

        let isFirst = true;

        // Асинхронний перебір документів через курсор
        for await (const doc of cursor) {
            if (!isFirst) {
                res.write(',\n');
            }

            // Обробка та трансформація документа "на льоту"
            const processedItem = {
                id: doc._id,
                title: doc.title,
                category: doc.category,
                price: doc.price,
                priceWithTax: Number((doc.price * 1.2).toFixed(2)),
                inStock: doc.quantity > 0,
                processedAt: new Date().toISOString()
            };

            res.write(JSON.stringify(processedItem));
            isFirst = false;
        }

        res.write('\n]');
        res.end();
    } catch (error) {
        console.error('Помилка під час обробки курсором:', error);
        if (!res.headersSent) {
            res.status(500).json({ success: false, error: 'Помилка сервера при обробці даних' });
        }
    }
});

/**
 * 2. GET /api/products/stats
 * Агрегаційний запит для збору складних статистичних даних за допомогою Aggregation Pipeline.
 */
router.get('/stats', async (req, res) => {
    try {
        const db = getDB();

        const pipeline = [
            // Етап 1: Фільтрація неархівованих товарів
            {
                $match: {
                    isArchived: { $ne: true }
                }
            },

            // Етап 2: Групування за категорією та обчислення метрик
            {
                $group: {
                    _id: '$category',
                    totalProducts: { $sum: 1 },
                    totalStockQuantity: { $sum: '$quantity' },
                    totalInventoryValue: { $sum: { $multiply: ['$price', '$quantity'] } },
                    avgPrice: { $avg: '$price' },
                    minPrice: { $min: '$price' },
                    maxPrice: { $max: '$price' },
                    uniqueTagsList: { $addToSet: '$tags' } // Збір масивів тегів
                }
            },

            // Етап 3: Форматування та обчислення додаткових полів
            {
                $project: {
                    _id: 0,
                    category: '$_id',
                    totalProducts: 1,
                    totalStockQuantity: 1,
                    totalInventoryValue: { $round: ['$totalInventoryValue', 2] },
                    averagePrice: { $round: ['$avgPrice', 2] },
                    priceRange: {
                        min: '$minPrice',
                        max: '$maxPrice'
                    },
                    // Об'єднання масивів тегів та підрахунок кількість унікальних значень
                    uniqueTagsCount: {
                        $size: {
                            $reduce: {
                                input: '$uniqueTagsList',
                                initialValue: [],
                                in: { $setUnion: ['$$value', '$$this'] }
                            }
                        }
                    }
                }
            },

            // Етап 4: Сортування за вартістю товарних запасів (за спаданням)
            {
                $sort: { totalInventoryValue: -1 }
            }
        ];

        const stats = await db.collection('products').aggregate(pipeline).toArray();

        res.status(200).json({
            success: true,
            timestamp: new Date().toISOString(),
            count: stats.length,
            data: stats
        });
    } catch (error) {
        console.error('Помилка виконання агрегаційного запиту:', error);
        res.status(500).json({ success: false, error: 'Помилка сервера при розрахунку статистики' });
    }
});

/**
 * 3. POST /api/products/seed
 * Маршрут для швидкого заповнення бази даних тестовими даними
 */
router.post('/seed', async (req, res) => {
    try {
        const db = getDB();
        const collection = db.collection('products');

        await collection.deleteMany({});

        const sampleData = [
            { title: 'Ноутбук Pro 15', category: 'Електроніка', price: 1200, quantity: 10, tags: ['laptop', 'tech'], isArchived: false },
            { title: 'Смартфон X', category: 'Електроніка', price: 800, quantity: 25, tags: ['phone', 'tech', 'mobile'], isArchived: false },
            { title: 'Бездротова миша', category: 'Аксесуари', price: 25, quantity: 50, tags: ['mouse', 'tech'], isArchived: false },
            { title: 'Механічна клавіатура', category: 'Аксесуари', price: 110, quantity: 0, tags: ['keyboard', 'tech'], isArchived: false },
            { title: 'Монітор 27"', category: 'Електроніка', price: 350, quantity: 15, tags: ['display', 'tech'], isArchived: false },
            { title: 'Офісне крісло', category: 'Меблі', price: 200, quantity: 5, tags: ['furniture', 'office'], isArchived: false }
        ];

        const result = await collection.insertMany(sampleData);

        res.status(201).json({
            success: true,
            message: 'Тестові дані успішно додані в базу даних',
            insertedCount: result.insertedCount
        });
    } catch (error) {
        console.error('Помилка заповнення даними:', error);
        res.status(500).json({ success: false, error: 'Помилка при створенні тестових даних' });
    }
});

module.exports = router;