import mongoose from 'mongoose';
import { ISSUE_CATEGORIES, ISSUE_STATUSES, SEVERITIES } from '../constants.js';
// Registered so populate('department') and populate('reporter') work wherever Issue is used.
import './Department.js';
import './User.js';

const { ObjectId } = mongoose.Schema.Types;

// GeoJSON point. MongoDB stores coordinates as [longitude, latitude]: longitude first.
const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point', required: true },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (c) =>
          c.length === 2 && c[0] >= -180 && c[0] <= 180 && c[1] >= -90 && c[1] <= 90,
        message: 'Location must be [longitude, latitude]',
      },
    },
  },
  { _id: false },
);

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    path: { type: String, required: true }, // where the storage driver keeps it (for deleting)
    thumbUrl: { type: String, required: true },
    thumbPath: { type: String, required: true },
    width: Number,
    height: Number,
  },
  { _id: false },
);

// One entry per status change. The citizen's timeline is built from this list.
const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ISSUE_STATUSES, required: true },
    note: { type: String, trim: true, maxlength: 500, default: '' }, // what happened, e.g. "Work started"
    comment: { type: String, trim: true, maxlength: 1000, default: '' }, // what the officer wrote
    by: { type: ObjectId, ref: 'User', default: null }, // null = done automatically by the system
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

// How it was fixed: the officer's note and, if they took one, a photo after the fix.
const resolutionSchema = new mongoose.Schema(
  {
    note: { type: String, trim: true, maxlength: 1000, required: true },
    photo: { type: photoSchema, default: null },
    by: { type: ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const aiSchema = new mongoose.Schema(
  {
    isCivicIssue: Boolean,
    category: { type: String, enum: ISSUE_CATEGORIES },
    severity: { type: String, enum: SEVERITIES },
    title: String,
    confidence: Number,
    model: String,
    analyzedAt: Date,
  },
  { _id: false },
);

const issueSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    category: { type: String, enum: ISSUE_CATEGORIES, required: true },
    severity: { type: String, enum: SEVERITIES, default: 'medium' },
    status: { type: String, enum: ISSUE_STATUSES, default: 'submitted' },
    location: { type: pointSchema, required: true },
    address: { type: String, trim: true, maxlength: 300, default: '' },
    photo: { type: photoSchema, required: true },
    department: { type: ObjectId, ref: 'Department', default: null }, // null = waiting for admin triage
    reporter: { type: ObjectId, ref: 'User', required: true },
    statusHistory: { type: [historySchema], default: [] },

    // What the AI suggested from the photo, kept to compare with what the citizen chose.
    ai: { type: aiSchema, default: undefined },
    // Why it is waiting for an admin instead of going to a department (empty if it isn't).
    triageReason: { type: String, default: '' },

    // Other citizens saying "this affects me too". The count is stored for fast sorting.
    upvotes: { type: [{ type: ObjectId, ref: 'User' }], default: [] },
    upvoteCount: { type: Number, default: 0 },

    resolution: { type: resolutionSchema, default: undefined },
  },
  { timestamps: true },
);

// "Which issues are inside this map area / near this point?"
issueSchema.index({ location: '2dsphere' });
// "My reports", newest first
issueSchema.index({ reporter: 1, createdAt: -1 });
// Department queues and status filters
issueSchema.index({ department: 1, status: 1, createdAt: -1 });
issueSchema.index({ status: 1, createdAt: -1 });

export const Issue = mongoose.model('Issue', issueSchema);
