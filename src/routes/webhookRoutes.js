const express = require('express');
const router = express.Router();
const webhookService = require('../services/webhookService');
const logger = require('../utils/logger');

// POST /api/webhooks/receive - Receive webhook events (API B - callback/webhook based)
router.post('/receive', async (req, res, next) => {
  try {
    const { event_id, event_type, data } = req.body;

    if (!event_id || !event_type) {
      return res.status(400).json({
        success: false,
        error: 'event_id and event_type are required'
      });
    }

    const result = await webhookService.processEvent(event_id, event_type, data);

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/webhooks/register - Register callback URL
router.post('/register', async (req, res, next) => {
  try {
    const { callback_url, events } = req.body;

    if (!callback_url || !events || !Array.isArray(events)) {
      return res.status(400).json({
        success: false,
        error: 'callback_url and events array are required'
      });
    }

    const registration = await webhookService.registerCallback(callback_url, events);

    res.status(201).json({
      success: true,
      data: registration
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
