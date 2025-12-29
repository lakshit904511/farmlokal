const { getRedisClient } = require('../config/redis');
const axios = require('axios');
const logger = require('../utils/logger');

const TOKEN_KEY = 'oauth:access_token';
const TOKEN_LOCK_KEY = 'oauth:token_lock';
const LOCK_TTL = 10; // 10 seconds lock

class AuthService {
  constructor() {
    this.tokenFetchInProgress = false;
  }

  // Mock OAuth token fetch (simulates OAuth2 Client Credentials flow)
  async fetchTokenFromProvider() {
    // Simulating OAuth2 token endpoint response
    // In production, this would call the actual OAuth provider
    logger.info('Fetching new OAuth token from provider');
    
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Mock token response
    return {
      access_token: `mock_token_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      token_type: 'Bearer',
      expires_in: 3600 // 1 hour
    };
  }

  // Get token with Redis caching and lock mechanism
  async getAccessToken() {
    const redis = getRedisClient();

    // Try to get cached token
    try {
      const cachedToken = await redis.get(TOKEN_KEY);
      if (cachedToken) {
        logger.info('Using cached OAuth token');
        return JSON.parse(cachedToken);
      }
    } catch (err) {
      logger.warn('Redis error getting token:', err.message);
    }

    // Acquire lock to prevent concurrent token fetches
    try {
      const lockAcquired = await redis.set(TOKEN_LOCK_KEY, '1', {
        NX: true,
        EX: LOCK_TTL
      });

      if (!lockAcquired) {
        // Another process is fetching the token, wait and retry
        logger.info('Waiting for token fetch by another process');
        await new Promise(resolve => setTimeout(resolve, 500));
        return this.getAccessToken();
      }

      // Fetch new token
      const tokenResponse = await this.fetchTokenFromProvider();

      // Cache the token (expire 5 minutes before actual expiry)
      const ttl = Math.max(tokenResponse.expires_in - 300, 60);
      await redis.setEx(TOKEN_KEY, ttl, JSON.stringify(tokenResponse));

      // Release lock
      await redis.del(TOKEN_LOCK_KEY);

      logger.info('New OAuth token fetched and cached');
      return tokenResponse;
    } catch (err) {
      // Release lock on error
      try {
        await redis.del(TOKEN_LOCK_KEY);
      } catch (e) {
        // Ignore
      }
      logger.error('Error fetching OAuth token:', err.message);
      throw err;
    }
  }

  // Refresh token
  async refreshToken() {
    const redis = getRedisClient();
    try {
      await redis.del(TOKEN_KEY);
    } catch (err) {
      logger.warn('Error deleting token from cache:', err.message);
    }
    return this.getAccessToken();
  }
}

module.exports = new AuthService();
