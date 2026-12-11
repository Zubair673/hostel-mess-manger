import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import { DayLog, MonthConfig, Profile } from './models/MessData.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const USER_ID = 'zubair_default';

// 1. Get all data (Logs, MonthConfigs, Profile)
app.get('/api/sync', async (req, res) => {
  try {
    const [dayDocs, monthDocs, profileDoc] = await Promise.all([
      DayLog.find({ userId: USER_ID }).lean(),
      MonthConfig.find({ userId: USER_ID }).lean(),
      Profile.findOne({ userId: USER_ID }).lean(),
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
        isPaid: doc.isPaid,
      };
    });

    res.json({
      logs,
      monthConfigs,
      profile: profileDoc
        ? { name: profileDoc.name, hostel: profileDoc.hostel, room: profileDoc.room }
        : { name: 'Zubair', hostel: 'Hostel 1–6', room: '' },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Save/Update a single day log
app.put('/api/logs/:date', async (req, res) => {
  try {
    const { date } = req.params;
    const { breakfast, lunch, dinner, extras, note } = req.body;

    await DayLog.findOneAndUpdate(
      { userId: USER_ID, date },
      { userId: USER_ID, date, breakfast, lunch, dinner, extras, note },
      { upsert: true, new: true }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Save/Update month bill config
app.put('/api/months/:monthKey', async (req, res) => {
  try {
    const { monthKey } = req.params;
    const { rate, fixedCharges, isPaid } = req.body;

    await MonthConfig.findOneAndUpdate(
      { userId: USER_ID, monthKey },
      {
        userId: USER_ID,
        monthKey,
        rate: Number(rate || 0),
        fixedCharges: Number(fixedCharges || 0),
        isPaid: Boolean(isPaid),
      },
      { upsert: true, new: true }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Save/Update profile
app.put('/api/profile', async (req, res) => {
  try {
    const { name, hostel, room } = req.body;
    await Profile.findOneAndUpdate(
      { userId: USER_ID },
      { userId: USER_ID, name, hostel, room },
      { upsert: true, new: true }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// 5. Bulk Import (Restore JSON backup to MongoDB)
app.post('/api/import', async (req, res) => {
  try {
    const { logs = {}, monthConfigs = {}, profile } = req.body;

    const logOps = Object.entries(logs).map(([date, entry]) => ({
      updateOne: {
        filter: { userId: USER_ID, date },
        update: { $set: { userId: USER_ID, date, ...entry } },
        upsert: true,
      },
    }));

    // 6. How to delete a month config from MongoDB
    app.delete('/api/months/:monthKey', async (req, res) => {
  try {
    const { monthKey } = req.params;
    await MonthConfig.deleteOne({ userId: USER_ID, monthKey });
    res.json({ ok: true, monthKey });
  } catch (err) {
    console.error('DELETE /api/months/:monthKey error:', err);
    res.status(500).json({ error: 'Failed to delete month config' });
  }
});


    const monthOps = Object.entries(monthConfigs).map(([monthKey, cfg]) => ({
      updateOne: {
        filter: { userId: USER_ID, monthKey },
        update: {
          $set: {
            userId: USER_ID,
            monthKey,
            rate: Number(cfg.rate || 0),
            fixedCharges: Number(cfg.fixedCharges || 0),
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
        { userId: USER_ID },
        { userId: USER_ID, ...profile },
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
