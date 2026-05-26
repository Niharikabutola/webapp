require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const validateEnv = () => {
    const missing = [];

    if (!process.env.MONGO_URI?.trim()) missing.push('MONGO_URI');
    if (!process.env.JWT_SECRET?.trim()) missing.push('JWT_SECRET');

    if (missing.length) {
        console.error('\n❌ Missing in backend/.env:', missing.join(', '));
        console.error('\nSetup:');
        console.error('  1. Copy  backend/.env.example  →  backend/.env');
        console.error('  2. Edit   MONGO_URI  (from MongoDB Atlas)');
        console.error('  3. Edit   JWT_SECRET (any long random string)');
        console.error('  4. Run    npm run dev\n');
        process.exit(1);
    }
};

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/courses', require('./routes/courseRoutes'));
app.use('/api/quizzes', require('./routes/quizRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/videos', require('./routes/videoRoutes'));

app.get('/', (req, res) => {
    res.send('Welcome to the EduNexus API! 🚀');
});

app.get('/api/health', (req, res) => {
    const dbState = require('mongoose').connection.readyState;
    res.json({
        success: true,
        api: 'ok',
        database: dbState === 1 ? 'connected' : 'disconnected'
    });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    validateEnv();
    await connectDB();

    app.listen(PORT, () => {
        console.log(`🚀 Server running at http://localhost:${PORT}`);
    });
};

startServer();
