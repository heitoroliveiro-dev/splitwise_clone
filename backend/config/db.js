const mongoose = require('mongoose');

const requiredDatabases = ['auth', 'user', 'expense', 'group'];
const connections = {};

const getMongoUris = () => {
    const singleUri = process.env.MONGO_URI;
    return {
        auth: process.env.MONGO_URI_AUTH || singleUri,
        user: process.env.MONGO_URI_USER || singleUri,
        expense: process.env.MONGO_URI_EXPENSE,
        group: process.env.MONGO_URI_GROUP,
    };
};

const connectDB = async () => {
    const mongoUris = getMongoUris();

    for (const dbName of Object.keys(mongoUris)) {
        const uri = mongoUris[dbName];

        if (!uri) {
            if (requiredDatabases.includes(dbName)) {
                throw new Error(`Missing MongoDB URI for ${dbName}. Set MONGO_URI_${dbName.toUpperCase()}.`);
            }
            continue;
        }

        if (connections[dbName] && connections[dbName].readyState === 1) {
            continue;
        }

        const connection = mongoose.createConnection(uri, {
            maxPoolSize: 10,
        });

        await connection.asPromise();
        connections[dbName] = connection;
        console.log(`Connected to ${dbName} database`);
    }
};

const getConnection = (dbName) => {
    const connection = connections[dbName];
    if (!connection) {
        throw new Error(`Database connection '${dbName}' is not initialized. Call connectDB() before loading models.`);
    }
    return connection;
};

module.exports = {
    connectDB,
    getConnection,
};