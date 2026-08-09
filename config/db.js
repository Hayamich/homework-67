const { MongoClient } = require('mongodb');

let dbInstance = null;
let clientInstance = null;

/**
 * Підключення до бази даних MongoDB Atlas
 */
async function connectDB() {
    if (dbInstance) return dbInstance;

    const uri = process.env.MONGODB_URI;
    const dbName = process.env.DB_NAME || 'shop';

    if (!uri) {
        throw new Error('MONGODB_URI не вказано в файлі .env');
    }

    try {
        clientInstance = new MongoClient(uri);
        await clientInstance.connect();
        console.log('✅ Успішно підключено до MongoDB Atlas');

        dbInstance = clientInstance.db(dbName);
        return dbInstance;
    } catch (error) {
        console.error('❌ Помилка підключення до MongoDB Atlas:', error);
        process.exit(1);
    }
}

/**
 * Отримання поточного екземпляра бази даних
 */
function getDB() {
    if (!dbInstance) {
        throw new Error('База даних ще не ініціалізована. Спочатку викличте connectDB()');
    }
    return dbInstance;
}

/**
 * Закриття з'єднання з базою даних
 */
async function closeDB() {
    if (clientInstance) {
        await clientInstance.close();
        console.log('🔌 З\'єднання з MongoDB закрито');
    }
}

module.exports = { connectDB, getDB, closeDB };