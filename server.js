const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();
const { getPool } = require('./config/database');
const swaggerSpec = require('./config/swagger');
const userRoutes = require('./routes/userRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const walletRoutes = require('./routes/walletRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Initialize database connection
const initializeApp = async () => {
  try {
    await getPool();
    console.log('Database connection established');

    // Routes
    app.use('/api/users', userRoutes);
    app.use('/api/transactions', transactionRoutes);
    app.use('/api/wallets', walletRoutes);

    // Root endpoint - Welcome and API docs link
    app.get('/', (req, res) => {
      res.json({
        message: 'Welcome to User Management API',
        docs: 'http://localhost:' + PORT + '/api-docs',
        health: 'http://localhost:' + PORT + '/health'
      });
    });

    // Health check endpoint
    app.get('/health', (req, res) => {
      res.json({ status: 'Server is running' });
    });

    // Error handling middleware
    app.use((err, req, res, next) => {
      console.error('Error:', err);
      res.status(err.status || 500).json({
        error: err.message || 'Internal server error'
      });
    });

    // Start server
    app.listen(PORT, () => {
      console.log(`\n✓ Server running on port ${PORT}`);
      console.log(`✓ API Docs: http://localhost:${PORT}/api-docs\n`);
    });
  } catch (err) {
    console.error('Failed to initialize app:', err);
    process.exit(1);
  }
};

initializeApp();

module.exports = app;
