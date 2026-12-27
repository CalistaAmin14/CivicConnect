import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { setAuthCookie, clearAuthCookie } from '../utils/authCookie.js';
import { RESET_MINUTES, hashToken, sendPasswordResetLink } from '../services/passwordReset.js';
import { ACCOUNT_OFF_MESSAGE } from '../middleware/auth.js';

// POST /api/auth/register  — always creates a citizen; roles are never taken from the request.
export async function register(req, res) {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) {
    throw new AppError(409, 'An account with this email already exists', [
      { field: 'email', message: 'An account with this email already exists' },
    ]);
  }

  const user = await User.create({ name, email, password, role: 'citizen', lastLoginAt: new Date() });
  setAuthCookie(res, user);
  res.status(201).json({ user });
}

// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email })
    .select('+password')
    .populate('department', 'name code');

  // Same message for "no such user" and "wrong password" so attackers can't probe emails.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError(401, 'Invalid email or password');
  }
  // Only said after the right password, so it doesn't reveal which emails have accounts.
  if (user.deactivatedAt) throw new AppError(403, ACCOUNT_OFF_MESSAGE);

  user.lastLoginAt = new Date();
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: user.lastLoginAt } });

  setAuthCookie(res, user);
  res.json({ user });
}

// POST /api/auth/logout
export function logout(_req, res) {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
}

// GET /api/auth/me  — who am I? (requireAuth already loaded req.user)
export function me(req, res) {
  res.json({ user: req.user });
}

// POST /api/auth/forgot-password  { email }
// Always gives the same answer, so it can't be used to find out who has an account.
// The answer goes out first and the email after, so the response time doesn't tell either.
export async function forgotPassword(req, res) {
  res.json({
    message: `If an account uses that email, we've sent it a link to choose a new password. The link works for ${RESET_MINUTES} minutes.`,
  });

  try {
    const user = await User.findOne({ email: req.body.email, deactivatedAt: null });
    if (user) await sendPasswordResetLink(user);
  } catch (err) {
    console.error('Password reset email failed:', err.message);
  }
}

// POST /api/auth/reset-password  { token, password }  (also used by officer invites)
export async function resetPassword(req, res) {
  const { token, password } = req.body;

  const user = await User.findOne({
    passwordResetHash: hashToken(token),
    passwordResetExpires: { $gt: new Date() },
    deactivatedAt: null,
  }).populate('department', 'name code');
  if (!user) {
    throw new AppError(400, 'This link has expired or was already used. Ask for a new one.');
  }

  user.password = password; // hashed by the model; also ends sessions on other devices
  user.passwordResetHash = undefined;
  user.passwordResetExpires = undefined;
  user.lastLoginAt = new Date();
  await user.save();

  setAuthCookie(res, user);
  res.json({ user });
}
