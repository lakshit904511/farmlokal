const express = require('express');
const router = express.Router();
const productService = require('../services/productService');
const logger = require('../utils/logger');

// GET /api/products - Get products with pagination, sorting, search, filters
router.get('/', async (req, res, next) => {
  try {
    const startTime = Date.now();

    const options = {
      cursor: req.query.cursor,
      limit: parseInt(req.query.limit) || 20,
      sortBy: req.query.sortBy || 'created_at',
      sortOrder: req.query.sortOrder || 'DESC',
      search: req.query.search,
      category: req.query.category,
      minPrice: req.query.minPrice ? parseFloat(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice ? parseFloat(req.query.maxPrice) : undefined
    };

    const result = await productService.getProducts(options);

    const responseTime = Date.now() - startTime;
    logger.info(`GET /products - ${responseTime}ms - ${result.data.length} items`);

    res.json({
      success: true,
      ...result,
      responseTime: `${responseTime}ms`
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/products/:id - Get single product
router.get('/:id', async (req, res, next) => {
  try {
    const product = await productService.getProductById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }

    res.json({
      success: true,
      data: product
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/products - Create product
router.post('/', async (req, res, next) => {
  try {
    const { name, description, price, category } = req.body;

    if (!name || !price || !category) {
      return res.status(400).json({
        success: false,
        error: 'Name, price, and category are required'
      });
    }

    const product = await productService.createProduct({
      name,
      description,
      price,
      category
    });

    res.status(201).json({
      success: true,
      data: product
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
