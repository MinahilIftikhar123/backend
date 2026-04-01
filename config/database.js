const sql = require('mssql');
require('dotenv').config();

const config = {
  server: 'WIN-E42ON4FFTEE',
  database: 'crypto_db',
  port: 1433,
  authentication: {
    type: 'ntlm',
    options: {
      domain: ''
    }
  },
  connectionTimeout: 15000,
  requestTimeout: 30000,
  pool: {
    min: 1,
    max: 10
  },
  options: {
    encrypt: true,
    trustServerCertificate: true,
    integratedSecurity: true
  }
};

// Connection pool
let pool = null;

const getPool = async () => {
  if (pool && !pool.closing) {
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
    console.error('Error connecting to SQL Server:', err.message);
    process.exit(1);
  }
};

const executeQuery = async (query, inputs = {}) => {
  try {
    const pool = await getPool();
    const request = pool.request();
    
    for (const [key, value] of Object.entries(inputs)) {
      request.input(key, value);
    }
    
    const result = await request.query(query);
    return result;
  } catch (err) {
    console.error('Error executing query:', err);
    throw err;
  }
};

module.exports = { getPool, sql, executeQuery, config };
