const mysql = require('mysql2/promise');
const logger = require('../utils/logger');

let pool = null;

async function initializeDatabase() {
  pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'farmlokal',
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 20,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
  });

  // Create products table with indexes
  const createTableSQL = `
    CREATE TABLE IF NOT EXISTS products (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      price DECIMAL(10, 2) NOT NULL,
      category VARCHAR(100) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_price (price),
      INDEX idx_category (category),
      INDEX idx_created_at (created_at),
      INDEX idx_name (name),
      FULLTEXT INDEX idx_search (name, description)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  // Create webhook_events table for idempotency
  const createWebhookTableSQL = `
    CREATE TABLE IF NOT EXISTS webhook_events (
      event_id VARCHAR(36) PRIMARY KEY,
      event_type VARCHAR(100) NOT NULL,
      payload JSON,
      processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_event_type (event_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  try {
    await pool.execute(createTableSQL);
    await pool.execute(createWebhookTableSQL);
    logger.info('Database initialized successfully');
  } catch (error) {
    logger.error('Database initialization error:', error);
    throw error;
  }
}

function getPool() {
  return pool;
}

module.exports = { initializeDatabase, getPool };
