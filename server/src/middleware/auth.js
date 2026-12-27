import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { verifyAuthToken } from '../utils/authCookie.js';
import { AUTH_COOKIE } from '../constants.js';

export const ACCOUNT_OFF_MESSAGE = 'This account has been switched off. Ask your admin if you need access again.';

// Reads the JWT from the httpOnly cookie, verifies it and loads the user onto req.user.
export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) throw new AppError(401, 'Please log in to continue');

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    throw new AppError(401, 'Your session has expired, please log in again');
  }

  // Load the user fresh from the DB so a deleted user or a changed role takes effect immediately.
  const user = await User.findById(payload.sub).populate('department', 'name code');
  if (!user) throw new AppError(401, 'This account no longer exists');
  if (user.deactivatedAt) throw new AppError(401, ACCOUNT_OFF_MESSAGE);
  if (user.sessionIsStale(payload.iat)) {
    throw new AppError(401, 'Your password was changed, please log in again');
  }

  req.user = user;
  next();
}

// For pages anyone can see, but that show a little more to a logged-in user
// (e.g. "You reported this"). A visitor or an expired session simply gets no req.user.
export async function optionalAuth(req, _res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return next();

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    return next();
  }

  const user = await User.findById(payload.sub);
  req.user = user && !user.deactivatedAt && !user.sessionIsStale(payload.iat) ? user : undefined;
  next();
}

// Use after requireAuth: requireRole('admin') or requireRole('officer', 'admin')
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user?.role)) {
      throw new AppError(403, 'You do not have permission to do this');
    }
    next();
  };
}
