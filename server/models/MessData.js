import mongoose from 'mongoose';

const mealSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    units: { type: Number, default: 0 },
    hazri: { type: Number, default: 1 },
    variant: { type: String, default: '' },
  },
  { _id: false }
);

const dayLogSchema = new mongoose.Schema(
  {
    userId: { type: String, default: 'zubair_default', index: true },
    date: { type: String, required: true },
    breakfast: { type: mealSchema, default: () => ({}) },
    lunch: { type: mealSchema, default: () => ({}) },
    dinner: { type: mealSchema, default: () => ({}) },
    extras: { type: Map, of: Number, default: {} },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

dayLogSchema.index({ userId: 1, date: 1 }, { unique: true });

const monthConfigSchema = new mongoose.Schema(
  {
    userId: { type: String, default: 'zubair_default', index: true },
    monthKey: { type: String, required: true },
    rate: { type: Number, default: 0 },
    fixedCharges: { type: Number, default: 0 },
    isPaid: { type: Boolean, default: false },
  },
  { timestamps: true }
);

monthConfigSchema.index({ userId: 1, monthKey: 1 }, { unique: true });

const profileSchema = new mongoose.Schema(
  {
    userId: { type: String, default: 'zubair_default', unique: true },
    name: { type: String, default: 'Zubair' },
    hostel: { type: String, default: 'Hostel 1–6' },
    room: { type: String, default: '' },
  },
  { timestamps: true }
);

export const DayLog = mongoose.model('DayLog', dayLogSchema);
export const MonthConfig = mongoose.model('MonthConfig', monthConfigSchema);
export const Profile = mongoose.model('Profile', profileSchema);
