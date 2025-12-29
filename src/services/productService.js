const { getPool } = require('../config/database');
const { getRedisClient } = require('../config/redis');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

const CACHE_TTL = 300; // 5 minutes

class ProductService {
  // Get products with cursor-based pagination, sorting, search, and filters
  async getProducts(options) {
    const {
      cursor,
      limit = 20,
      sortBy = 'created_at',
      sortOrder = 'DESC',
      search,
      category,
      minPrice,
      maxPrice
    } = options;

    const pool = getPool();
    const redis = getRedisClient();

    // Generate cache key
    const cacheKey = `products:${JSON.stringify(options)}`;

    // Try to get from cache
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        logger.info('Cache hit for products');
        return JSON.parse(cached);
      }
    } catch (err) {
      logger.warn('Redis cache error:', err.message);
    }

    // Build query
    const validSortFields = ['price', 'created_at', 'name'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
    const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    let whereConditions = [];
    let params = [];

    // Cursor-based pagination
    if (cursor) {
      const decoded = Buffer.from(cursor, 'base64').toString('utf-8');
      const [cursorValue, cursorId] = decoded.split(':');
      
      if (order === 'DESC') {
        whereConditions.push(`(${sortField} < ? OR (${sortField} = ? AND id < ?))`);
        params.push(cursorValue, cursorValue, cursorId);
      } else {
        whereConditions.push(`(${sortField} > ? OR (${sortField} = ? AND id > ?))`);
        params.push(cursorValue, cursorValue, cursorId);
      }
    }

    // Search
    if (search) {
      whereConditions.push(`(name LIKE ? OR description LIKE ?)`);
      params.push(`%${search}%`, `%${search}%`);
    }

    // Category filter
    if (category) {
      whereConditions.push(`category = ?`);
      params.push(category);
    }

    // Price range filter
    if (minPrice !== undefined) {
      whereConditions.push(`price >= ?`);
      params.push(minPrice);
    }
    if (maxPrice !== undefined) {
      whereConditions.push(`price <= ?`);
      params.push(maxPrice);
    }

    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(' AND ')}` 
      : '';

    // Fetch limit + 1 to determine if there are more results
    const query = `
      SELECT id, name, description, price, category, created_at, updated_at
      FROM products
      ${whereClause}
      ORDER BY ${sortField} ${order}, id ${order}
      LIMIT ?
    `;
    params.push(limit + 1);

    const [rows] = await pool.execute(query, params);

    // Determine if there are more results
    const hasMore = rows.length > limit;
    const products = hasMore ? rows.slice(0, limit) : rows;

    // Generate next cursor
    let nextCursor = null;
    if (hasMore && products.length > 0) {
      const lastProduct = products[products.length - 1];
      const cursorValue = sortField === 'created_at' 
        ? lastProduct.created_at.toISOString() 
        : lastProduct[sortField];
      nextCursor = Buffer.from(`${cursorValue}:${lastProduct.id}`).toString('base64');
    }

    const result = {
      data: products,
      pagination: {
        hasMore,
        nextCursor,
        limit
      }
    };

    // Cache the result
    try {
      await redis.setEx(cacheKey, CACHE_TTL, JSON.stringify(result));
    } catch (err) {
      logger.warn('Redis cache set error:', err.message);
    }

    return result;
  }

  // Get single product by ID
  async getProductById(id) {
    const pool = getPool();
    const redis = getRedisClient();
    const cacheKey = `product:${id}`;

    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (err) {
      logger.warn('Redis cache error:', err.message);
    }

    const [rows] = await pool.execute(
      'SELECT * FROM products WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      return null;
    }

    try {
      await redis.setEx(cacheKey, CACHE_TTL, JSON.stringify(rows[0]));
    } catch (err) {
      logger.warn('Redis cache set error:', err.message);
    }

    return rows[0];
  }

  // Create product
  async createProduct(data) {
    const pool = getPool();
    const id = uuidv4();

    await pool.execute(
      `INSERT INTO products (id, name, description, price, category) VALUES (?, ?, ?, ?, ?)`,
      [id, data.name, data.description, data.price, data.category]
    );

    // Invalidate list cache
    await this.invalidateListCache();

    return this.getProductById(id);
  }

  // Invalidate cache
  async invalidateListCache() {
    const redis = getRedisClient();
    try {
      const keys = await redis.keys('products:*');
      if (keys.length > 0) {
        await redis.del(keys);
      }
      logger.info('Product list cache invalidated');
    } catch (err) {
      logger.warn('Cache invalidation error:', err.message);
    }
  }
}

module.exports = new ProductService();
