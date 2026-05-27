const express = require('express');
const router = express.Router();
const db = require('../db');

// GET cart
router.get('/', async (req, res) => {
  const cart = req.session.cart || {};
  if (Object.keys(cart).length === 0) return res.json({ success: true, items: [], subtotal: 0 });

  try {
    const ids = Object.keys(cart).map(Number);
    const placeholders = ids.map(() => '?').join(',');
    const [rows] = await db.query(
      `SELECT id, name, total, price, image, discount, category FROM products WHERE id IN (${placeholders})`,
      ids
    );

    const [credRows] = await db.query('SELECT site FROM credentials LIMIT 1');
    const siteUrl = credRows[0]?.site || '';

    const items = rows.map(p => ({
      ...p,
      quantity: cart[p.id] || 1,
      imageUrl: siteUrl + 'assets/uploads/' + p.image
    }));

    const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.total) * item.quantity), 0);
    res.json({ success: true, items, subtotal: subtotal.toFixed(2), count: Object.values(cart).reduce((a, b) => a + b, 0) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Database error' });
  }
});

// POST add to cart
router.post('/add', (req, res) => {
  const pid = parseInt(req.body.pid);
  if (!pid) return res.status(400).json({ success: false, message: 'Invalid product ID' });

  if (!req.session.cart) req.session.cart = {};
  req.session.cart[pid] = (req.session.cart[pid] || 0) + 1;

  res.json({ success: true, cart: req.session.cart, count: Object.values(req.session.cart).reduce((a, b) => a + b, 0) });
});

// POST remove from cart
router.post('/remove', (req, res) => {
  const pid = parseInt(req.body.pid);
  if (req.session.cart && req.session.cart[pid]) {
    delete req.session.cart[pid];
  }
  res.json({ success: true, cart: req.session.cart || {} });
});

// POST update quantity
router.post('/update', (req, res) => {
  const pid = parseInt(req.body.pid);
  const qty = parseInt(req.body.qty);
  const action = req.body.action;

  if (!req.session.cart) req.session.cart = {};

  if (action === 'increase') {
    req.session.cart[pid] = (req.session.cart[pid] || 0) + 1;
  } else if (action === 'decrease') {
    req.session.cart[pid] = (req.session.cart[pid] || 1) - 1;
    if (req.session.cart[pid] <= 0) delete req.session.cart[pid];
  } else if (qty !== undefined) {
    if (qty <= 0) delete req.session.cart[pid];
    else req.session.cart[pid] = qty;
  }

  res.json({ success: true, cart: req.session.cart });
});

// GET cart count only
router.get('/count', (req, res) => {
  const cart = req.session.cart || {};
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  res.json({ success: true, count });
});

module.exports = router;
