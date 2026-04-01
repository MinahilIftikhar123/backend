const sql = require('mssql');
require('dotenv').config();

const config = {
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  port: parseInt(process.env.DB_PORT) || 1433,
  authentication: {
    type: 'ntlm',
    options: {
      domain: ''
    }
  },
  connectionTimeout: 15000,
  requestTimeout: 30000,
  options: {
    encrypt: false,
    trustServerCertificate: true
  }
};

// Connection pool
let pool = null;

const getPool = async () => {
  if (pool) {
    return pool;
  }

  pool = new sql.ConnectionPool(config);

  pool.on('error', err => {
    console.error('SQL Server Pool Error:', err);
  });

  try {
    await pool.connect();
    console.log('Connected to SQL Server Database');
    return pool;
  } catch (err) {
    console.error('Error connecting to SQL Server:', err);
    process.exit(1);
  }
};

module.exports = { getPool, sql };
