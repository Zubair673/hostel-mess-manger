import mongoose from 'mongoose';

const dayLogSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    date: { type: String, required: true },
    breakfast: { type: Object, default: {} },
    lunch: { type: Object, default: {} },
    dinner: { type: Object, default: {} },
    extras: { type: Object, default: {} },
    note: { type: String, default: '' },
    includeSecondMember: { type: Boolean, default: false },
    member2: { type: Object, default: null },
  },
  { timestamps: true, minimize: false }
);

dayLogSchema.index({ userId: 1, date: 1 }, { unique: true });

const monthConfigSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    monthKey: { type: String, required: true },
    rate: { type: Number, default: 0 },
    fixedCharges: { type: Number, default: 0 },
    manualUnits: { type: mongoose.Schema.Types.Mixed, default: '' },
    isPaid: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false }
);

monthConfigSchema.index({ userId: 1, monthKey: 1 }, { unique: true });

const profileSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: '' },
    hostel: { type: String, default: '' },
    room: { type: String, default: '' },
    member2Name: { type: String, default: '' },
    member2Hostel: { type: String, default: '' },
    member2Room: { type: String, default: '' },
  },
  { timestamps: true, minimize: false }
);

export const DayLog = mongoose.model('DayLog', dayLogSchema);
export const MonthConfig = mongoose.model('MonthConfig', monthConfigSchema);
export const Profile = mongoose.model('Profile', profileSchema);
