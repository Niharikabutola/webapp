const mongoose = require('mongoose');

const connectDB = async () => {
    const uri = process.env.MONGO_URI?.trim();

    if (!uri) {
        console.error('\n❌ MONGO_URI is missing.');
        console.error('   1. Copy backend/.env.example → backend/.env');
        console.error('   2. Paste your MongoDB connection string as MONGO_URI');
        console.error('   3. Restart: npm run dev\n');
        process.exit(1);
    }

    try {
        const conn = await mongoose.connect(uri);
        console.log(`✅ MongoDB connected: ${conn.connection.host}`);
        console.log(`   Database: ${conn.connection.name}`);
    } catch (error) {
        console.error(`\n❌ MongoDB connection failed: ${error.message}`);
        console.error('   Check MONGO_URI in backend/.env (username, password, IP whitelist on Atlas)\n');
        process.exit(1);
    }
};

module.exports = connectDB;
