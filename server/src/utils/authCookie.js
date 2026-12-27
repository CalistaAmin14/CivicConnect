import jwt from 'jsonwebtoken';
import { env, isProduction } from '../config/env.js';
import { AUTH_COOKIE, TOKEN_TTL_DAYS } from '../constants.js';

// httpOnly: JavaScript in the browser cannot read the token (protects against XSS theft).
// sameSite 'lax': the cookie is not sent on cross-site POSTs (protects against CSRF).
// secure: HTTPS only in production.
function baseCookieOptions() {
  return { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/' };
}

export function setAuthCookie(res, user) {
  const token = jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: `${TOKEN_TTL_DAYS}d`,
  });
  res.cookie(AUTH_COOKIE, token, {
    ...baseCookieOptions(),
    maxAge: TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, baseCookieOptions());
}

export function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}
