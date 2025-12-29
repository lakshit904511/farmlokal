const { getPool } = require('../config/database');
const logger = require('../utils/logger');

class WebhookService {
  // Check if event was already processed (idempotency)
  async isEventProcessed(eventId) {
    const pool = getPool();
    const [rows] = await pool.execute(
      'SELECT event_id FROM webhook_events WHERE event_id = ?',
      [eventId]
    );
    return rows.length > 0;
  }

  // Mark event as processed
  async markEventProcessed(eventId, eventType, payload) {
    const pool = getPool();
    await pool.execute(
      'INSERT INTO webhook_events (event_id, event_type, payload) VALUES (?, ?, ?)',
      [eventId, eventType, JSON.stringify(payload)]
    );
  }

  // Process webhook event with idempotency
  async processEvent(eventId, eventType, payload) {
    // Check for duplicate
    const alreadyProcessed = await this.isEventProcessed(eventId);
    if (alreadyProcessed) {
      logger.info(`Webhook event ${eventId} already processed, skipping`);
      return { success: true, message: 'Event already processed', duplicate: true };
    }

    // Process the event based on type
    logger.info(`Processing webhook event: ${eventType}`);

    switch (eventType) {
      case 'order.created':
        // Handle order created
        logger.info('Order created:', payload);
        break;
      case 'order.updated':
        // Handle order updated
        logger.info('Order updated:', payload);
        break;
      case 'product.stock_updated':
        // Handle stock update
        logger.info('Product stock updated:', payload);
        break;
      default:
        logger.warn(`Unknown event type: ${eventType}`);
    }

    // Mark as processed
    await this.markEventProcessed(eventId, eventType, payload);

    return { success: true, message: 'Event processed', duplicate: false };
  }

  // Register callback URL (mock implementation)
  async registerCallback(callbackUrl, events) {
    logger.info(`Registering callback URL: ${callbackUrl} for events: ${events.join(', ')}`);
    // In a real implementation, this would store the callback URL
    // and send events to it when they occur
    return {
      id: `callback_${Date.now()}`,
      url: callbackUrl,
      events,
      status: 'active'
    };
  }
}

module.exports = new WebhookService();
