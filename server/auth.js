// Passwords and sign-in sessions.

import crypto from "node:crypto";
import { promisify } from "node:util";
import { pool } from "./db.js";

const scrypt = promisify(crypto.scrypt);
const COOKIE_NAME = "tee_session";
const SESSION_DAYS = 30;

// ---------- Passwords ----------
// We store "scrypt$<salt>$<hash>", never the password itself.
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, saltHex, keyHex] = String(stored).split("$");
  if (scheme !== "scrypt" || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

// ---------- Sessions ----------
export const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

export function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

function cookieHeader(value, maxAgeSeconds, req) {
  const parts = [
    `${COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",          // page JavaScript can't read it
    "SameSite=Lax",      // other websites can't use it to post on your behalf
    `Max-Age=${maxAgeSeconds}`
  ];
  if (req.secure) parts.push("Secure"); // HTTPS only, once deployed
  return parts.join("; ");
}

export async function startSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [sha256(token), userId, SESSION_DAYS]
  );
  res.setHeader("Set-Cookie", cookieHeader(token, SESSION_DAYS * 86400, req));
}

export async function endSession(req, res) {
  const token = readCookie(req, COOKIE_NAME);
  if (token) await pool.query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
  res.setHeader("Set-Cookie", cookieHeader("", 0, req));
}

// Middleware: sets req.user = { id, name, email } when signed in.
export async function loadUser(req, _res, next) {
  req.user = null;
  const token = readCookie(req, COOKIE_NAME);
  if (token) {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.email
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha256(token)]
    );
    req.user = rows[0] || null;
  }
  next();
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Please sign in first." });
  next();
}
