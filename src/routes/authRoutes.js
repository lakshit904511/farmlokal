const express = require('express');
const router = express.Router();
const authService = require('../services/authService');
const externalApiService = require('../services/externalApiService');
const logger = require('../utils/logger');

// GET /api/auth/token - Get OAuth token
router.get('/token', async (req, res, next) => {
  try {
    const token = await authService.getAccessToken();
    res.json({
      success: true,
      data: {
        access_token: token.access_token,
        token_type: token.token_type,
        expires_in: token.expires_in
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/refresh - Refresh OAuth token
router.post('/refresh', async (req, res, next) => {
  try {
    const token = await authService.refreshToken();
    res.json({
      success: true,
      data: {
        access_token: token.access_token,
        token_type: token.token_type,
        expires_in: token.expires_in
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/external/orders - Get orders from external API (API A - synchronous)
router.get('/external/orders', async (req, res, next) => {
  try {
    const orders = await externalApiService.getOrders();
    res.json({
      success: true,
      data: orders
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/external/orders/:id - Get single order from external API
router.get('/external/orders/:id', async (req, res, next) => {
  try {
    const order = await externalApiService.getOrder(req.params.id);
    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
