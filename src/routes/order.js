const express = require('express');
const router = express.Router();
const db = require('../db');

// POST save address
router.post('/address', (req, res) => {
  const { name, number, pin, state, city, flat, area, address_type } = req.body;

  if (!name || !number || !pin || !state || !city) {
    return res.status(400).json({ success: false, message: 'All required fields must be filled' });
  }

  req.session.address = { name, number, pincode: pin, state, city, flat, area, address_type: address_type || 'Home' };
  res.json({ success: true, message: 'Address saved' });
});

// GET saved address
router.get('/address', (req, res) => {
  res.json({ success: true, address: req.session.address || null });
});

// GET order summary
router.get('/summary', async (req, res) => {
  const cart = req.session.cart;
  const address = req.session.address;

  if (!cart || Object.keys(cart).length === 0 || !address) {
    return res.status(400).json({ success: false, message: 'Cart or address not set' });
  }

  try {
    const ids = Object.keys(cart).map(Number);
    const placeholders = ids.map(() => '?').join(',');
    const [products] = await db.query(`SELECT * FROM products WHERE id IN (${placeholders})`, ids);

    const [credRows] = await db.query('SELECT site FROM credentials LIMIT 1');
    const siteUrl = credRows[0]?.site || '';

    // Calculate totals with B2G1 offer
    let totalMrp = 0, totalQuantity = 0;
    const expandedCart = [];

    products.forEach(p => {
      const qty = cart[p.id] || 1;
      totalQuantity += qty;
      totalMrp += parseFloat(p.price) * qty;
      for (let i = 0; i < qty; i++) expandedCart.push({ ...p });
    });

    const freeItemsCount = totalQuantity >= 3 ? Math.floor(totalQuantity / 3) : 0;
    if (freeItemsCount > 0) {
      expandedCart.sort((a, b) => parseFloat(a.total) - parseFloat(b.total));
      for (let i = 0; i < freeItemsCount; i++) {
        if (expandedCart[i]) expandedCart[i].isFree = true;
      }
    }

    const processedCart = {};
    expandedCart.forEach(item => {
      if (!processedCart[item.id]) {
        processedCart[item.id] = { ...item, quantity: 0, freeQuantity: 0, imageUrl: siteUrl + 'assets/uploads/' + item.image };
      }
      processedCart[item.id].quantity++;
      if (item.isFree) processedCart[item.id].freeQuantity++;
    });

    let totalSellingPrice = 0, finalTotal = 0;
    Object.values(processedCart).forEach(p => {
      const payableQty = p.quantity - p.freeQuantity;
      totalSellingPrice += parseFloat(p.total) * p.quantity;
      finalTotal += parseFloat(p.total) * payableQty;
    });

    const totalItemDiscount = totalMrp - totalSellingPrice;
    const offerDiscount = totalSellingPrice - finalTotal;
    const couponDiscount = 20;
    const protectFee = 20;
    const finalAmount = finalTotal - couponDiscount + protectFee;
    const totalSavings = totalItemDiscount + offerDiscount + couponDiscount;

    req.session.finalAmount = finalAmount;

    res.json({
      success: true,
      address,
      items: Object.values(processedCart),
      pricing: {
        totalMrp: Math.round(totalMrp),
        totalItemDiscount: Math.round(totalItemDiscount),
        offerDiscount: Math.round(offerDiscount),
        couponDiscount,
        protectFee,
        finalAmount: Math.round(finalAmount),
        totalSavings: Math.round(totalSavings),
        totalQuantity,
        freeItemsCount
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Database error' });
  }
});

// GET payment info
router.get('/payment-info', (req, res) => {
  if (!req.session.finalAmount || !req.session.address) {
    return res.status(400).json({ success: false, message: 'Order not configured' });
  }

  const orderId = req.session.orderId || ('ORD' + Date.now() + Math.floor(Math.random() * 900 + 100));
  req.session.orderId = orderId;

  res.json({
    success: true,
    finalAmount: req.session.finalAmount,
    orderId,
    address: req.session.address
  });
});

module.exports = router;
