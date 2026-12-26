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

const emptyProfile = {
  name: '',
  hostel: '',
  room: '',
  member2Name: '',
  member2Hostel: '',
  member2Room: '',
};

app.get('/api/sync', async (req, res) => {
  try {
    const userId = getUserId(req);
    const rawHeader = String(req.headers['x-user-id'] || req.query.userId || '').trim();
    const idCandidates = Array.from(new Set([userId, rawHeader].filter(Boolean)));

    const [dayDocs, monthDocs, profileDoc] = await Promise.all([
      DayLog.find({ userId: { $in: idCandidates } }).lean(),
      MonthConfig.find({ userId: { $in: idCandidates } }).lean(),
      Profile.findOne({ userId: { $in: idCandidates } }).lean(),
    ]);

    const logs = {};
    dayDocs.forEach((doc) => {
      if (!doc?.date) return;
      logs[doc.date] = {
        breakfast: doc.breakfast || {},
        lunch: doc.lunch || {},
        dinner: doc.dinner || {},
        extras: doc.extras || {},
        note: doc.note || '',
        includeSecondMember: Boolean(doc.includeSecondMember),
        ...(doc.member2 ? { member2: doc.member2 } : {}),
      };
    });

    const monthConfigs = {};
    monthDocs.forEach((doc) => {
      if (!doc?.monthKey) return;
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
      profile: profileDoc ? { ...emptyProfile, ...profileDoc, userId } : emptyProfile,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/logs/:date', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { date } = req.params;
    const { breakfast, lunch, dinner, extras, note, member2, includeSecondMember } = req.body;
    const updateDoc = {
      userId,
      date,
      breakfast,
      lunch,
      dinner,
      extras,
      note,
      ...(includeSecondMember !== undefined ? { includeSecondMember: Boolean(includeSecondMember) } : {}),
      ...(member2 !== undefined ? { member2 } : {}),
    };
    await DayLog.findOneAndUpdate({ userId, date }, updateDoc, { upsert: true, new: true });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/logs/:date', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { date } = req.params;
    await DayLog.deleteOne({ userId, date });
    console.log(`[DELETE /api/logs] userId=${userId} date=${date}`);
    res.json({ ok: true, date });
  } catch (err) {
    console.error('DELETE /api/logs/:date error:', err);
    res.status(500).json({ error: 'Failed to delete day log' });
  }
});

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

app.delete('/api/months/:monthKey', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { monthKey } = req.params;
    await MonthConfig.deleteOne({ userId, monthKey });
    console.log(`[DELETE /api/months] userId=${userId} monthKey=${monthKey}`);
    res.json({ ok: true, monthKey });
  } catch (err) {
    console.error('DELETE /api/months/:monthKey error:', err);
    res.status(500).json({ error: 'Failed to delete month config' });
  }
});

app.put('/api/profile', async (req, res) => {
  try {
    const userId = getUserId(req);
    const payload = {
      userId,
      name: req.body.name ?? '',
      hostel: req.body.hostel ?? '',
      room: req.body.room ?? '',
      member2Name: req.body.member2Name ?? '',
      member2Hostel: req.body.member2Hostel ?? '',
      member2Room: req.body.member2Room ?? '',
    };
    await Profile.findOneAndUpdate({ userId }, payload, { upsert: true, new: true });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/import', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { logs = {}, monthConfigs = {}, profile } = req.body;
    const logOps = Object.entries(logs).map(([date, entry]) => ({
      updateOne: {
        filter: { userId, date },
        update: {
          $set: {
            userId,
            date,
            ...entry,
            ...(entry?.includeSecondMember !== undefined
              ? { includeSecondMember: Boolean(entry.includeSecondMember) }
              : {}),
          },
        },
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
            manualUnits: cfg.manualUnits === '' || cfg.manualUnits == null ? '' : Number(cfg.manualUnits),
            isPaid: Boolean(cfg.isPaid),
          },
        },
        upsert: true,
      },
    }));
    if (logOps.length) await DayLog.bulkWrite(logOps);
    if (monthOps.length) await MonthConfig.bulkWrite(monthOps);
    if (profile) {
      await Profile.findOneAndUpdate({ userId }, { userId, ...emptyProfile, ...profile }, { upsert: true });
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
