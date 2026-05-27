const express = require('express');
const router = express.Router();
const db = require('../db');

// GET all products with pagination
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const [rows] = await db.query(
      'SELECT * FROM products LIMIT ? OFFSET ?',
      [limit, offset]
    );
    res.json({ success: true, data: rows, page });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Database error' });
  }
});

// GET single product by ID
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Product not found' });

    const product = rows[0];

    // Related products
    const [related] = await db.query(
      'SELECT id, name, total, price, image FROM products WHERE category = ? AND id != ? ORDER BY RAND() LIMIT 6',
      [product.category, product.id]
    );

    res.json({ success: true, data: product, related });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Database error' });
  }
});

// GET products by category
router.get('/category/:name', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM products WHERE category = ?',
      [req.params.name]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Database error' });
  }
});

// GET all categories
router.get('/meta/categories', async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT DISTINCT category FROM products WHERE category IS NOT NULL AND category != '' ORDER BY category ASC"
    );
    res.json({ success: true, data: rows.map(r => r.category) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Database error' });
  }
});

// GET search products
router.get('/search/query', async (req, res) => {
  try {
    const q = `%${req.query.q || ''}%`;
    const [rows] = await db.query(
      'SELECT * FROM products WHERE name LIKE ? LIMIT 20',
      [q]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Database error' });
  }
});

module.exports = router;
