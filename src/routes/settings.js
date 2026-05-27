const express = require('express');
const router = express.Router();
const db = require('../db');

// GET all settings
router.get('/', async (req, res) => {
  try {
    const [settings] = await db.query('SELECT setting_key, setting_value FROM settings');
    const [creds] = await db.query('SELECT site, access_key FROM credentials LIMIT 1');

    const result = {};
    settings.forEach(s => { result[s.setting_key] = s.setting_value; });

    res.json({
      success: true,
      settings: result,
      siteUrl: creds[0]?.site || '',
      upiId: creds[0]?.access_key || ''
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Database error' });
  }
});

module.exports = router;
