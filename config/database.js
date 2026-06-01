const sql = require('mssql');
require('dotenv').config();
console.log(process.env.DB_SERVER)
const config = {
    server: process.env.DB_SERVER,
    database: process.env.DB_NAME,

    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    options: {
        encrypt: process.env.DB_ENCRYPT === 'true' || false,
        trustServerCertificate: true
    },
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
    console.error('Error connecting to SQL Server:', err);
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
