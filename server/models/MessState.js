const mongoose = require('mongoose');

const messStateSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, trim: true, lowercase: true },
    logs: { type: Object, default: {} },
    monthConfigs: { type: Object, default: {} },
    profile: {
      type: Object,
      default: { name: '', hostel: 'Hostel 1–6', room: '' },
    },
  },
  { timestamps: true, minimize: false }
);

module.exports = mongoose.model('MessState', messStateSchema);
