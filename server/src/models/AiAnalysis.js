import mongoose from 'mongoose';
import { ISSUE_CATEGORIES, SEVERITIES } from '../constants.js';

// The AI's suggestion for a photo, kept for an hour between "analyze" and "submit".
// The form sends back only this document's id, so the suggestion stored on the issue
// is the one the AI really made, not whatever the browser claims it said.
const aiAnalysisSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  model: { type: String, required: true },
  result: {
    isCivicIssue: Boolean,
    category: { type: String, enum: ISSUE_CATEGORIES },
    severity: { type: String, enum: SEVERITIES },
    title: String,
    description: String,
    confidence: Number,
  },
  // MongoDB deletes the document automatically one hour after this time (a TTL index).
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 },
});

export const AiAnalysis = mongoose.model('AiAnalysis', aiAnalysisSchema);
