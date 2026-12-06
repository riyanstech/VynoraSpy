import crypto from 'crypto';

const SECRET = process.env.TOKEN_SECRET;

export function signToken(chatId) {
  const ts = Date.now();
  const payload = `${chatId}.${ts}`;
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token, maxAgeMs = 7 * 24 * 60 * 60 * 1000) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [chatId, tsStr, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SECRET)
    .update(`${chatId}.${tsStr}`)
    .digest('base64url');
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length) return null;
  if (!crypto.timingSafeEqual(a, b)) return null;
  const ts = parseInt(tsStr, 10);
  if (!ts || Date.now() - ts > maxAgeMs) return null;
  return { chatId, ts };
}
