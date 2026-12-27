import mongoose from 'mongoose';
import { ISSUE_CATEGORIES } from '../constants.js';

const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    // Which issue categories this department is responsible for (used for auto-routing).
    categories: [{ type: String, enum: ISSUE_CATEGORIES }],
    email: { type: String, lowercase: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

departmentSchema.index({ categories: 1 });

departmentSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

export const Department = mongoose.model('Department', departmentSchema);
