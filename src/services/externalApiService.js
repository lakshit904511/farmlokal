const axios = require('axios');
const logger = require('../utils/logger');

// External API A - Synchronous with retries and exponential backoff
class ExternalApiService {
  constructor() {
    this.baseUrl = 'https://jsonplaceholder.typicode.com';
    this.maxRetries = 3;
    this.baseDelay = 1000; // 1 second
    this.timeout = 5000; // 5 seconds timeout
  }

  // Fetch data with retries and exponential backoff
  async fetchWithRetry(endpoint, retryCount = 0) {
    try {
      logger.info(`Fetching from external API: ${endpoint} (attempt ${retryCount + 1})`);
      
      const response = await axios.get(`${this.baseUrl}${endpoint}`, {
        timeout: this.timeout,
        headers: {
          'Accept': 'application/json'
        }
      });

      return response.data;
    } catch (error) {
      if (retryCount < this.maxRetries) {
        const delay = this.baseDelay * Math.pow(2, retryCount);
        logger.warn(`API call failed, retrying in ${delay}ms...`);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.fetchWithRetry(endpoint, retryCount + 1);
      }

      logger.error(`External API failed after ${this.maxRetries} retries:`, error.message);
      throw new Error(`External API unavailable: ${error.message}`);
    }
  }

  // Get orders (mock)
  async getOrders() {
    return this.fetchWithRetry('/posts?_limit=10');
  }

  // Get single order (mock)
  async getOrder(id) {
    return this.fetchWithRetry(`/posts/${id}`);
  }
}

module.exports = new ExternalApiService();
