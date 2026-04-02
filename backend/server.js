/* 
* Server.js is the entry point of the application.
* It sets up the Express server, connects to the MongoDB databases, and defines the API routes for authentication, 
* user management, group management, and expense management.
* The server listens on a specified port and handles incoming requests to the defined routes.
*/


/* Importing dependencies */
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { connectDB } = require('./config/db');
const { authenticateToken } = require('./middleware/authMiddleware');

dotenv.config();

/* Setting up the Express app */
const app = express();
const PORT = process.env.PORT || 3000;

/* Middleware */
app.use(cors());
app.use(express.json());

/* Starting the server */
const startServer = async () => {
    try {
        await connectDB();
        console.log('Connected to MongoDB databases');

        const Auth = require('./models/Auth');
        try {
            const indexes = await Auth.collection.indexes();
            const hasLegacyUsernameIndex = indexes.some((index) => index.name === 'username_1');

            if (hasLegacyUsernameIndex) {
                await Auth.collection.dropIndex('username_1');
                console.log('Dropped legacy auth username index');
            }
        } catch (indexError) {
            if (indexError?.codeName !== 'IndexNotFound') {
                throw indexError;
            }
        }

        const authRoutes = require('./routes/authRoutes');
        const userRoutes = require('./routes/userRoutes');
        const groupRoutes = require('./routes/groupRoutes');
        const expenseRoutes = require('./routes/expenseRoutes');

        app.use('/api/auth', authRoutes);
        app.use('/api/users', authenticateToken, userRoutes);
        app.use('/api/groups', authenticateToken, groupRoutes);
        app.use('/api/expenses', authenticateToken, expenseRoutes);

        app.get('/', (req, res) => {
            res.json({ message: 'Splitwise API is running' });
        });

        app.get('/health', (req, res) => {
            res.json({ status: 'ok' });
        });

        app.use((req, res) => {
            res.status(404).json({ message: 'Route not found' });
        });

        app.use((err, req, res, next) => {
            console.error(err);
            res.status(500).json({ message: 'Internal server error' });
        });

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error('Error starting server:', error);
        process.exit(1);
    }
};

startServer();