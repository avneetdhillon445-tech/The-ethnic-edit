// Creates an admin account, or gives an existing one a new password.
//   npm run admin:create                -> username "admin"
//   npm run admin:create -- priya       -> username "priya"
// A strong random password is printed ONCE. Save it in a password manager.

import crypto from "node:crypto";
import { pool } from "./db.js";
import { hashPassword } from "./auth.js";

const username = (process.argv[2] || "admin").trim().toLowerCase();
if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
  console.error("Username: 3-40 characters, letters, numbers, dot, dash or underscore.");
  process.exit(1);
}

// 18 random bytes -> 24 characters, e.g. "q3Vt-x9Lr0pZ...".
const password = crypto.randomBytes(18).toString("base64url");

const { rows } = await pool.query(
  `INSERT INTO admins (username, password_hash) VALUES ($1, $2)
   ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash
   RETURNING id, (xmax <> 0) AS existed`,
  [username, await hashPassword(password)]
);
// A new password signs out every browser that used the old one.
await pool.query("DELETE FROM admin_sessions WHERE admin_id = $1", [rows[0].id]);
await pool.end();

console.log(rows[0].existed ? "Password reset for admin:" : "Admin account created:");
console.log(`  Username: ${username}`);
console.log(`  Password: ${password}`);
console.log("Sign in at http://localhost:8080/admin.html");
