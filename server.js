const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// CORS - support multiple origins for dev + production
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:8080',
    process.env.CLIENT_URL
].filter(Boolean);

// Middleware
app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (mobile apps, curl, etc.)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import routes
const authRoutes = require('./src/routes/authRoutes');

// Routes
app.use('/api/auth', authRoutes);

// Root route
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Noorish Backend Server is Running',
        endpoints: {
            health: '/health',
            auth: '/api/auth/sync',
            me: '/api/auth/me?uid=USER_ID'
        }
    });
});

// Health check
app.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'Noorish backend is healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// ✅ CORRECT 404 HANDLER - No wildcard '*'
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: `Route not found: ${req.method} ${req.originalUrl}`
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: err.message
    });
});

// Start server - bind to 0.0.0.0 for Railway/production
const server = app.listen(PORT, '0.0.0.0', () => {
    console.log('\n' + '='.repeat(50));
    console.log('🚀 Noorish Backend is running!');
    console.log('='.repeat(50));
    console.log(`📡 Port: ${PORT}`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`💚 Health: /health`);
    console.log('='.repeat(50) + '\n');
});

// Handle server errors
server.on('error', (error) => {
    console.error('❌ Server error:', error);
});

// Graceful shutdown (Railway sends SIGTERM)
const gracefulShutdown = (signal) => {
    console.log(`\n👋 Received ${signal}. Shutting down server...`);
    server.close(() => {
        console.log('💤 Server stopped');
        process.exit(0);
    });
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));