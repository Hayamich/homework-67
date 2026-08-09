require('dotenv').config();
const express = require('express');
const { connectDB, closeDB } = require('./config/db');
const productRoutes = require('./routes/products');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware для JSON
app.use(express.json());

// Підключення роутера товарів
app.use('/api/products', productRoutes);

// Головний маршрут для перевірки статусу
app.get('/', (req, res) => {
    res.json({
        message: 'Express + MongoDB Atlas API з курсорами та агрегацією працює!',
        endpoints: {
            cursorProcessing: 'GET /api/products/process-cursor',
            aggregationStats: 'GET /api/products/stats',
            seedData: 'POST /api/products/seed'
        }
    });
});

app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Маршрут не знайдено' });
});

// Запуск сервера
async function startServer() {
    try {
        await connectDB();
        const server = app.listen(PORT, () => {
            console.log(`🚀 Сервер запущено на порту ${PORT}`);
            console.log(`🔗 URL: http://localhost:${PORT}`);
        });

        const gracefulShutdown = async () => {
            console.log('\nЗупинка сервера...');
            server.close(async () => {
                await closeDB();
                process.exit(0);
            });
        };

        process.on('SIGINT', gracefulShutdown);
        process.on('SIGTERM', gracefulShutdown);

    } catch (error) {
        console.error('Не вдалося запустити сервер:', error);
    }
}

startServer().catch((error) => {
    console.error('Критична помилка при запуску сервера:', error);
});