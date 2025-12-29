const express = require('express');
const router = express.Router();
const { getPool } = require('../config/database');
const { getRedisClient } = require('../config/redis');

// GET /api/metrics - Basic metrics endpoint
router.get('/', async (req, res, next) => {
  try {
    const pool = getPool();
    const redis = getRedisClient();

    // Get database connection pool stats
    const poolStats = pool.pool ? {
      totalConnections: pool.pool._allConnections?.length || 0,
      freeConnections: pool.pool._freeConnections?.length || 0,
      connectionQueue: pool.pool._connectionQueue?.length || 0
    } : { status: 'pool info unavailable' };

    // Get product count
    const [countResult] = await pool.execute('SELECT COUNT(*) as count FROM products');
    const productCount = countResult[0].count;

    // Redis ping
    const redisPing = await redis.ping();

    res.json({
      success: true,
      data: {
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        database: {
          status: 'connected',
          productCount,
          pool: poolStats
        },
        redis: {
          status: redisPing === 'PONG' ? 'connected' : 'disconnected'
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
