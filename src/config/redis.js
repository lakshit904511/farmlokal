const { createClient } = require('redis');
const logger = require('../utils/logger');

let client = null;

async function initializeRedis() {
  client = createClient({
    socket: {
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379
    }
  });

  client.on('error', (err) => logger.error('Redis Client Error:', err));
  client.on('connect', () => logger.info('Redis connected'));

  await client.connect();
  return client;
}

function getRedisClient() {
  return client;
}

module.exports = { initializeRedis, getRedisClient };
