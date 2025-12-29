# FarmLokal Backend API

A Node.js backend API for FarmLokal - a hyperlocal marketplace connecting households with local farmers.

## Tech Stack

- **Node.js** with Express.js
- **MySQL** (MariaDB) for data storage
- **Redis** for caching and token storage

## Project Structure

```
/app/backend/
├── src/
│   ├── server.js              # Main entry point
│   ├── config/
│   │   ├── database.js        # MySQL connection pool
│   │   └── redis.js           # Redis client setup
│   ├── middleware/
│   │   ├── errorHandler.js    # Centralized error handling
│   │   └── rateLimiter.js     # Rate limiting (100 req/min)
│   ├── routes/
│   │   ├── productRoutes.js   # Product listing API
│   │   ├── authRoutes.js      # OAuth & external API routes
│   │   ├── webhookRoutes.js   # Webhook handling
│   │   └── metricsRoutes.js   # Metrics endpoint
│   ├── services/
│   │   ├── productService.js  # Product CRUD with caching
│   │   ├── authService.js     # OAuth2 token management
│   │   ├── externalApiService.js # External API with retries
│   │   └── webhookService.js  # Webhook with idempotency
│   ├── utils/
│   │   └── logger.js          # Winston logger
│   └── scripts/
│       └── seedProducts.js    # Database seeder (100k products)
├── .env                       # Environment variables
└── package.json
```

## Application Flow

### 1. Authentication Flow (OAuth2 Client Credentials)

```
Client Request → GET /api/auth/token
        ↓
Check Redis Cache for token
        ↓
   [Token found?]
    ↓ YES        ↓ NO
Return cached    Acquire lock (prevent concurrent fetches)
token                    ↓
                 Fetch from OAuth provider
                         ↓
                 Cache in Redis (TTL: expires_in - 300s)
                         ↓
                 Release lock & return token
```

**Key Features:**
- Token cached in Redis to avoid repeated API calls
- Lock mechanism prevents concurrent token fetches
- Automatic refresh 5 minutes before expiry

### 2. Product Listing Flow (GET /api/products)

```
Request → Rate Limiter → Product Controller
                              ↓
                    Generate cache key from params
                              ↓
                    Check Redis Cache
                              ↓
              [Cache Hit?]
               ↓ YES            ↓ NO
         Return cached       Build SQL query with:
         response            - Cursor pagination
                            - Sorting (price/name/created_at)
                            - Search (name/description)
                            - Filters (category, price range)
                                     ↓
                            Execute query (uses indexes)
                                     ↓
                            Cache result (TTL: 5 min)
                                     ↓
                            Return response
```

**Query Parameters:**
| Parameter | Description | Example |
|-----------|-------------|---------|
| cursor | Pagination cursor | base64 encoded |
| limit | Items per page (default: 20) | 20 |
| sortBy | Sort field | price, name, created_at |
| sortOrder | Sort direction | ASC, DESC |
| search | Search term | "Milk" |
| category | Category filter | "Dairy" |
| minPrice | Minimum price | 50 |
| maxPrice | Maximum price | 200 |

### 3. External API Integration Flow (API A - Synchronous)

```
Request → GET /api/auth/external/orders
                   ↓
          Call external API
                   ↓
          [Success?]
           ↓ YES          ↓ NO
    Return data    Retry with exponential backoff
                   (1s → 2s → 4s, max 3 retries)
                              ↓
                   [Max retries?]
                    ↓ YES        ↓ NO
              Return error    Retry again
```

### 4. Webhook Flow (API B - Callback Based)

```
External System → POST /api/webhooks/receive
                           ↓
              Extract event_id, event_type, data
                           ↓
              Check if event_id exists in DB
                           ↓
              [Already processed?]
               ↓ YES            ↓ NO
       Return duplicate     Process event based on type
       response                      ↓
                            Store in webhook_events table
                                     ↓
                            Return success
```

**Supported Event Types:**
- `order.created` - New order placed
- `order.updated` - Order status changed
- `product.stock_updated` - Inventory change

## API Endpoints

### Health & Metrics
- `GET /api/health` - Health check
- `GET /api/metrics` - System metrics (uptime, memory, DB stats)

### Products
- `GET /api/products` - List products with pagination/filters
- `GET /api/products/:id` - Get single product
- `POST /api/products` - Create product

### Authentication
- `GET /api/auth/token` - Get OAuth access token
- `POST /api/auth/refresh` - Refresh token
- `GET /api/auth/external/orders` - Fetch from external API

### Webhooks
- `POST /api/webhooks/receive` - Receive webhook events
- `POST /api/webhooks/register` - Register callback URL

## Performance Optimizations

### 1. Redis Caching
- Product listings cached with 5-minute TTL
- OAuth tokens cached until near expiry
- Cache key includes all query parameters

### 2. MySQL Indexes
```sql
INDEX idx_price (price)
INDEX idx_category (category)
INDEX idx_created_at (created_at)
INDEX idx_name (name)
FULLTEXT INDEX idx_search (name, description)
```

### 3. Connection Pooling
- MySQL pool: 20 connections
- Keep-alive enabled

### 4. Rate Limiting
- 100 requests per minute per IP

## Cache Invalidation Strategy

- **On Create/Update/Delete:** Clear all `products:*` cache keys
- **TTL-based expiry:** 5 minutes for product lists
- **Pattern-based:** Each unique query params combination has own cache key

## Setup Instructions

### 1. Prerequisites
- Node.js 18+
- MySQL/MariaDB
- Redis

### 2. Install Dependencies
```bash
cd /app/backend
npm install
```

### 3. Environment Variables (.env)
```
PORT=8001
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=farmlokal
DB_PORT=3306
REDIS_HOST=localhost
REDIS_PORT=6379
```

### 4. Start Services
```bash
# Start MySQL
mysqld_safe &

# Start Redis
redis-server --daemonize yes

# Seed database (100k products)
npm run seed

# Start server
npm start
```

## Trade-offs Made

1. **100k vs 1M products:** Seeded 100k products for faster setup while still demonstrating performance optimizations.

2. **Mock OAuth provider:** Used mock implementation instead of external OAuth provider for simplicity.

3. **JSONPlaceholder for External API:** Used public mock API to demonstrate retry mechanism without external dependencies.

4. **Simple cache invalidation:** Clears all product cache on any write operation (acceptable for read-heavy workload).

## Testing Examples

```bash
# Get products with pagination
curl "http://localhost:8001/api/products?limit=5"

# Search products
curl "http://localhost:8001/api/products?search=Milk"

# Filter by category and price
curl "http://localhost:8001/api/products?category=Dairy&minPrice=100&maxPrice=300"

# Get OAuth token
curl "http://localhost:8001/api/auth/token"

# Send webhook event
curl -X POST "http://localhost:8001/api/webhooks/receive" \
  -H "Content-Type: application/json" \
  -d '{"event_id": "evt-001", "event_type": "order.created", "data": {"order_id": "123"}}'

# Check metrics
curl "http://localhost:8001/api/metrics"
```
