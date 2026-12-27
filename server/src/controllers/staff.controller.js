// Admins manage officer accounts: add one (they get an email to choose their password), send
// a new link, move them to another department, or switch their access off and on again.
// (An officer's own work queue is in officer.controller.js.)
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Department } from '../models/Department.js';
import { User } from '../models/User.js';
import { sendOfficerInvite } from '../services/passwordReset.js';
import { AppError } from '../utils/AppError.js';
import { createOfficerSchema, updateOfficerSchema } from '../validators/admin.schemas.js';

const fieldError = (status, field, message) => new AppError(status, message, [{ field, message }]);

const toOfficerDTO = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  department: user.department?.name
    ? { id: String(user.department._id), name: user.department.name, code: user.department.code }
    : null,
  active: !user.deactivatedAt,
  lastLoginAt: user.lastLoginAt ?? null,
  createdAt: user.createdAt,
});

async function findDepartment(id) {
  const department = await Department.findById(id);
  if (!department) throw fieldError(400, 'departmentId', 'Choose a department');
  return department;
}

async function findOfficer(id) {
  const user = mongoose.isObjectIdOrHexString(id) ? await User.findOne({ _id: id, role: 'officer' }) : null;
  if (!user) throw new AppError(404, 'Officer not found');
  return user;
}

// The account is saved either way; if the email fails, the admin can send a new link.
async function trySendInvite(user, departmentName) {
  try {
    await sendOfficerInvite(user, departmentName);
    return true;
  } catch (err) {
    console.error(`Invite email to ${user.email} failed:`, err.message);
    return false;
  }
}

// GET /api/admin/officers
export async function listOfficers(_req, res) {
  const officers = await User.find({ role: 'officer' }).sort('name').populate('department', 'name code');
  res.json({ officers: officers.map(toOfficerDTO) });
}

// POST /api/admin/officers  { name, email, departmentId }
export async function createOfficer(req, res) {
  const { name, email, departmentId } = createOfficerSchema.parse(req.body ?? {});
  const department = await findDepartment(departmentId);

  const existing = await User.findOne({ email });
  if (existing) {
    const message =
      existing.role === 'officer'
        ? 'This person is already an officer. Use "Send new link" on their row instead.'
        : `This email already has a ${existing.role} account. Use a different email.`;
    throw fieldError(409, 'email', message);
  }

  // A long random password nobody knows: the officer chooses their own through the link.
  const user = await User.create({
    name,
    email,
    password: crypto.randomBytes(32).toString('base64url'),
    role: 'officer',
    department: department._id,
  });
  const emailSent = await trySendInvite(user, department.name);

  await user.populate('department', 'name code');
  res.status(201).json({ officer: toOfficerDTO(user), emailSent });
}

// POST /api/admin/officers/:id/invite: a fresh link (the old one stops working)
export async function resendInvite(req, res) {
  const user = await findOfficer(req.params.id);
  if (user.deactivatedAt) throw new AppError(409, 'Restore their access before sending a link');
  await user.populate('department', 'name code');
  const emailSent = await trySendInvite(user, user.department?.name ?? 'CivicConnect');
  res.json({ emailSent });
}

// PATCH /api/admin/officers/:id  { departmentId?, active? }
export async function updateOfficer(req, res) {
  const { departmentId, active } = updateOfficerSchema.parse(req.body ?? {});
  const user = await findOfficer(req.params.id);

  if (departmentId) user.department = (await findDepartment(departmentId))._id;
  if (active === false && !user.deactivatedAt) {
    // Logged out at their next request (requireAuth checks this), and links stop working.
    user.deactivatedAt = new Date();
    user.passwordResetHash = undefined;
    user.passwordResetExpires = undefined;
  }
  if (active === true) user.deactivatedAt = null;
  await user.save();

  await user.populate('department', 'name code');
  res.json({ officer: toOfficerDTO(user) });
}
