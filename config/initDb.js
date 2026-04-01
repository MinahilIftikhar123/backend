const fs = require('fs');
const path = require('path');
const sql = require('mssql');
require('dotenv').config();

const initializeDatabase = async () => {
  let masterPool = null;
  let appPool = null;

  try {
    // Step 1: Connect to master database to create the application database if it doesn't exist
    const masterConfig = {
      server: process.env.DB_SERVER,
      database: 'master',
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

    masterPool = new sql.ConnectionPool(masterConfig);
    await masterPool.connect();
    console.log('Connected to master database');

    const dbName = process.env.DB_NAME;
    
    // Check if database exists
    const checkDbRequest = masterPool.request();
    const dbResult = await checkDbRequest.query(
      `SELECT name FROM sys.databases WHERE name = '${dbName}'`
    );

    if (dbResult.recordset.length === 0) {
      // Database doesn't exist, create it
      const createDbRequest = masterPool.request();
      await createDbRequest.query(`CREATE DATABASE [${dbName}]`);
      console.log(`Database '${dbName}' created successfully`);
    } else {
      console.log(`Database '${dbName}' already exists`);
    }

    // Close master pool connection
    await masterPool.close();
    masterPool = null;

    // Step 2: Connect to the application database and create tables
    const appConfig = {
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

    appPool = new sql.ConnectionPool(appConfig);
    await appPool.connect();
    console.log(`Connected to application database '${dbName}'`);

    // Read and execute schema.sql
    const schemaPath = path.join(__dirname, '../schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf-8');

    const schemaRequest = appPool.request();
    await schemaRequest.batch(schema);

    console.log('Database schema initialized successfully');

    // Close app pool connection
    await appPool.close();
    appPool = null;

    return true;
  } catch (err) {
    console.error('Error initializing database:', err.message);
    throw err;
  } finally {
    // Ensure connections are closed
    if (masterPool) {
      try {
        await masterPool.close();
      } catch (e) {
        console.error('Error closing master pool:', e.message);
      }
    }
    if (appPool) {
      try {
        await appPool.close();
      } catch (e) {
        console.error('Error closing app pool:', e.message);
      }
    }
  }
};

module.exports = { initializeDatabase };
