import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import { DayLog, MonthConfig, Profile } from './models/MessData.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const getUserId = (req) => {
  const raw = req.headers['x-user-id'] || req.query.userId || 'default';
  return String(raw).trim().toLowerCase().replace(/\s+/g, '-') || 'default';
};

// 1. Get all data (Logs, MonthConfigs, Profile) for the given x-user-id
app.get('/api/sync', async (req, res) => {
  try {
    const userId = getUserId(req);

    const [dayDocs, monthDocs, profileDoc] = await Promise.all([
      DayLog.find({ userId }).lean(),
      MonthConfig.find({ userId }).lean(),
      Profile.findOne({ userId }).lean(),
    ]);

    const logs = {};
    dayDocs.forEach((doc) => {
      logs[doc.date] = {
        breakfast: doc.breakfast,
        lunch: doc.lunch,
        dinner: doc.dinner,
        extras: doc.extras || {},
        note: doc.note || '',
      };
    });

    const monthConfigs = {};
    monthDocs.forEach((doc) => {
      monthConfigs[doc.monthKey] = {
        rate: doc.rate,
        fixedCharges: doc.fixedCharges,
        manualUnits: doc.manualUnits ?? '',
        isPaid: doc.isPaid,
      };
    });

    res.json({
      userId,
      logs,
      monthConfigs,
      profile: profileDoc
        ? {
            name: profileDoc.name || '',
            hostel: profileDoc.hostel || '',
            room: profileDoc.room || '',
          }
        : { name: '', hostel: '', room: '' },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Save/Update a single day log
app.put('/api/logs/:date', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { date } = req.params;
    const { breakfast, lunch, dinner, extras, note } = req.body;

    await DayLog.findOneAndUpdate(
      { userId, date },
      { userId, date, breakfast, lunch, dinner, extras, note },
      { upsert: true, new: true }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2b. Delete a single day log from MongoDB
app.delete('/api/logs/:date', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { date } = req.params;
    await DayLog.deleteOne({ userId, date });
    res.json({ ok: true, date });
  } catch (err) {
    console.error('DELETE /api/logs/:date error:', err);
    res.status(500).json({ error: 'Failed to delete day log' });
  }
});

// 3. Save/Update month bill config
app.put('/api/months/:monthKey', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { monthKey } = req.params;
    const { rate, fixedCharges, manualUnits, isPaid } = req.body;

    await MonthConfig.findOneAndUpdate(
      { userId, monthKey },
      {
        userId,
        monthKey,
        rate: Number(rate || 0),
        fixedCharges: Number(fixedCharges || 0),
        manualUnits: manualUnits === '' || manualUnits == null ? '' : Number(manualUnits),
        isPaid: Boolean(isPaid),
      },
      { upsert: true, new: true }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Delete a month config from MongoDB
app.delete('/api/months/:monthKey', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { monthKey } = req.params;
    await MonthConfig.deleteOne({ userId, monthKey });
    res.json({ ok: true, monthKey });
  } catch (err) {
    console.error('DELETE /api/months/:monthKey error:', err);
    res.status(500).json({ error: 'Failed to delete month config' });
  }
});

// 5. Save/Update profile
app.put('/api/profile', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { name, hostel, room } = req.body;
    await Profile.findOneAndUpdate(
      { userId },
      { userId, name, hostel, room },
      { upsert: true, new: true }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Bulk Import (Restore JSON backup to MongoDB)
app.post('/api/import', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { logs = {}, monthConfigs = {}, profile } = req.body;

    const logOps = Object.entries(logs).map(([date, entry]) => ({
      updateOne: {
        filter: { userId, date },
        update: { $set: { userId, date, ...entry } },
        upsert: true,
      },
    }));

    const monthOps = Object.entries(monthConfigs).map(([monthKey, cfg]) => ({
      updateOne: {
        filter: { userId, monthKey },
        update: {
          $set: {
            userId,
            monthKey,
            rate: Number(cfg.rate || 0),
            fixedCharges: Number(cfg.fixedCharges || 0),
            manualUnits:
              cfg.manualUnits === '' || cfg.manualUnits == null ? '' : Number(cfg.manualUnits),
            isPaid: Boolean(cfg.isPaid),
          },
        },
        upsert: true,
      },
    }));

    if (logOps.length) await DayLog.bulkWrite(logOps);
    if (monthOps.length) await MonthConfig.bulkWrite(monthOps);
    if (profile) {
      await Profile.findOneAndUpdate(
        { userId },
        { userId, ...profile },
        { upsert: true }
      );
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB Connected Successfully');
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch((err) => console.error('MongoDB Connection Error:', err));
