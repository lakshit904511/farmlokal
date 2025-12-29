const { getPool } = require('../config/database');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const categories = ['Milk', 'Dairy', 'Vegetables', 'Fruits', 'Groceries', 'Organic'];

const productNames = {
  Milk: ['Fresh Cow Milk', 'Buffalo Milk', 'Organic Milk', 'Toned Milk', 'Full Cream Milk', 'Skimmed Milk'],
  Dairy: ['Paneer', 'Curd', 'Butter', 'Ghee', 'Cheese', 'Cream', 'Buttermilk'],
  Vegetables: ['Tomatoes', 'Potatoes', 'Onions', 'Spinach', 'Carrots', 'Cabbage', 'Cauliflower', 'Brinjal', 'Beans', 'Peas'],
  Fruits: ['Apples', 'Bananas', 'Oranges', 'Mangoes', 'Grapes', 'Watermelon', 'Papaya', 'Guava'],
  Groceries: ['Rice', 'Wheat', 'Dal', 'Sugar', 'Salt', 'Oil', 'Flour', 'Spices'],
  Organic: ['Organic Honey', 'Organic Eggs', 'Organic Vegetables', 'Organic Fruits', 'Organic Milk']
};

function getRandomPrice(category) {
  const priceRanges = {
    Milk: [30, 80],
    Dairy: [50, 500],
    Vegetables: [20, 150],
    Fruits: [50, 300],
    Groceries: [30, 200],
    Organic: [100, 600]
  };
  const [min, max] = priceRanges[category];
  return (Math.random() * (max - min) + min).toFixed(2);
}

function generateProduct(index) {
  const category = categories[Math.floor(Math.random() * categories.length)];
  const names = productNames[category];
  const baseName = names[Math.floor(Math.random() * names.length)];
  const variant = index % 100;
  
  return {
    id: uuidv4(),
    name: `${baseName} - Variant ${variant}`,
    description: `Fresh ${baseName.toLowerCase()} directly from local farms. High quality product from verified farmers.`,
    price: getRandomPrice(category),
    category
  };
}

async function seedProducts() {
  const mysql = require('mysql2/promise');
  
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'farmlokal',
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10
  });

  // Create table if not exists
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS products (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      price DECIMAL(10, 2) NOT NULL,
      category VARCHAR(100) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_price (price),
      INDEX idx_category (category),
      INDEX idx_created_at (created_at),
      INDEX idx_name (name),
      FULLTEXT INDEX idx_search (name, description)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Check existing count
  const [countResult] = await pool.execute('SELECT COUNT(*) as count FROM products');
  const existingCount = countResult[0].count;
  console.log(`Existing products: ${existingCount}`);

  if (existingCount >= 100000) {
    console.log('Already have enough products. Skipping seed.');
    await pool.end();
    return;
  }

  const TOTAL_PRODUCTS = 100000; // 100k products for demo (1M takes too long)
  const BATCH_SIZE = 1000;
  const batches = Math.ceil(TOTAL_PRODUCTS / BATCH_SIZE);

  console.log(`Seeding ${TOTAL_PRODUCTS} products in ${batches} batches...`);

  for (let batch = 0; batch < batches; batch++) {
    const products = [];
    for (let i = 0; i < BATCH_SIZE; i++) {
      products.push(generateProduct(batch * BATCH_SIZE + i));
    }

    const values = products.map(p => 
      `('${p.id}', '${p.name.replace(/'/g, "''")}', '${p.description.replace(/'/g, "''")}', ${p.price}, '${p.category}')`
    ).join(',\n');

    await pool.execute(`
      INSERT INTO products (id, name, description, price, category)
      VALUES ${values}
    `);

    console.log(`Batch ${batch + 1}/${batches} completed`);
  }

  console.log('Seeding completed!');
  await pool.end();
}

seedProducts().catch(console.error);
