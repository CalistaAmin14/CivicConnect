import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../constants.js';
// Users reference departments, so the Department model must be registered
// wherever User is used (populate('department') fails otherwise).
import './Department.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select: false → never loaded unless a query explicitly asks for it with .select('+password')
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'citizen' },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },

    // "Forgot password" and officer invites: only a hash of the emailed token is stored,
    // so someone who reads the database still can't use a link.
    passwordResetHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    // Sessions (JWTs) issued before this moment stop working: a reset logs out other devices.
    passwordChangedAt: { type: Date },

    lastLoginAt: { type: Date, default: null }, // shown to admins on the officers list
    // Set when an admin removes an officer's access: they can't log in until it's restored.
    deactivatedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// An officer without a department would have an empty queue forever.
userSchema.pre('validate', function () {
  if (this.role === 'officer' && !this.department) {
    this.invalidate('department', 'Officers must belong to a department');
  }
});

// Hash the password whenever it is set or changed.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
  // Not on sign-up: only a change of password ends existing sessions.
  // One second back, because a JWT's "issued at" time is rounded down to the second.
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

// True if this session (JWT) was issued before the password last changed.
userSchema.methods.sessionIsStale = function (issuedAtSeconds) {
  return Boolean(this.passwordChangedAt) && issuedAtSeconds * 1000 < this.passwordChangedAt.getTime();
};

// Never send the password hash or internal fields to the client.
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.password;
    delete ret.passwordResetHash;
    delete ret.passwordResetExpires;
    delete ret.passwordChangedAt;
    delete ret.deactivatedAt;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
