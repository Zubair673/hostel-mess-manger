const express = require('express');
const router = express.Router();
const MessState = require('../models/MessState');

const getUserId = (req) => {
  const raw = req.headers['x-user-id'] || req.query.userId || 'default';
  return String(raw).trim().toLowerCase() || 'default';
};

const getOrCreateState = async (userId) => {
  let doc = await MessState.findOne({ userId });
  if (!doc) {
    doc = await MessState.create({ userId, logs: {}, monthConfigs: {}, profile: {} });
  }
  return doc;
};

router.get('/sync', async (req, res) => {
  try {
    const userId = getUserId(req);
    const doc = await getOrCreateState(userId);
    res.json({
      userId: doc.userId,
      logs: doc.logs || {},
      monthConfigs: doc.monthConfigs || {},
      profile: doc.profile || { name: '', hostel: 'Hostel 1–6', room: '' },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/logs/:date', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { date } = req.params;
    const doc = await getOrCreateState(userId);
    doc.logs = { ...(doc.logs || {}), [date]: req.body };
    doc.markModified('logs');
    await doc.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/logs/:date', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { date } = req.params;
    const doc = await getOrCreateState(userId);
    const next = { ...(doc.logs || {}) };
    delete next[date];
    doc.logs = next;
    doc.markModified('logs');
    await doc.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/months/:monthKey', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { monthKey } = req.params;
    const doc = await getOrCreateState(userId);
    doc.monthConfigs = { ...(doc.monthConfigs || {}), [monthKey]: req.body };
    doc.markModified('monthConfigs');
    await doc.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/months/:monthKey', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { monthKey } = req.params;
    const doc = await getOrCreateState(userId);
    const next = { ...(doc.monthConfigs || {}) };
    delete next[monthKey];
    doc.monthConfigs = next;
    doc.markModified('monthConfigs');
    await doc.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/profile', async (req, res) => {
  try {
    const userId = getUserId(req);
    const doc = await getOrCreateState(userId);
    doc.profile = req.body;
    doc.markModified('profile');
    await doc.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/import', async (req, res) => {
  try {
    const userId = getUserId(req);
    const doc = await getOrCreateState(userId);
    if (req.body.logs) doc.logs = req.body.logs;
    if (req.body.monthConfigs) doc.monthConfigs = req.body.monthConfigs;
    if (req.body.profile) doc.profile = req.body.profile;
    doc.markModified('logs');
    doc.markModified('monthConfigs');
    doc.markModified('profile');
    await doc.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
