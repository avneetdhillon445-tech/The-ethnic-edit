// Admin panel API: everything under /api/admin/...
// Only signed-in admins (table `admins`) can use it, apart from /login.

import crypto from "node:crypto";
import express from "express";
import { pool, withTransaction } from "./db.js";
import { verifyPassword, readCookie, sha256 } from "./auth.js";
import { formatOrder, invalidateCatalog } from "./routes.js";
import { sendOrderStatusEmail } from "./mailer.js";

export const adminApi = express.Router();
adminApi.use(express.json({ limit: "100kb" }));

const COOKIE = "tee_admin";
const SESSION_HOURS = 12;
const ORDER_STATUSES = ["Confirmed", "Packed", "Shipped", "Delivered", "Cancelled"];

function setCookie(req, res, value, maxAgeSeconds) {
  const parts = [`${COOKIE}=${value}`, "Path=/api/admin", "HttpOnly", "SameSite=Strict", `Max-Age=${maxAgeSeconds}`];
  if (req.secure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

// ---------- Slow down password guessing ----------
// After 5 wrong tries from one address, wait 15 minutes.
const failures = new Map();
function lockedOut(ip) {
  const f = failures.get(ip);
  return f && f.count >= 5 && Date.now() < f.until;
}
function recordFailure(ip) {
  const f = failures.get(ip);
  const count = f && Date.now() < f.until ? f.count + 1 : 1;
  failures.set(ip, { count, until: Date.now() + 15 * 60 * 1000 });
}

// ---------- Sign in / out ----------
adminApi.post("/login", async (req, res) => {
  const ip = req.ip;
  if (lockedOut(ip)) {
    return res.status(429).json({ error: "Too many wrong attempts. Try again in 15 minutes." });
  }
  const username = String(req.body?.username || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  const { rows } = await pool.query("SELECT id, username, password_hash FROM admins WHERE username = $1", [username]);
  const admin = rows[0];
  if (!admin || !(await verifyPassword(password, admin.password_hash))) {
    recordFailure(ip);
    return res.status(401).json({ error: "Incorrect username or password." });
  }
  failures.delete(ip);

  const token = crypto.randomBytes(32).toString("base64url");
  await pool.query(
    `INSERT INTO admin_sessions (token_hash, admin_id, expires_at)
     VALUES ($1, $2, now() + make_interval(hours => $3))`,
    [sha256(token), admin.id, SESSION_HOURS]
  );
  await pool.query("DELETE FROM admin_sessions WHERE expires_at < now()");
  setCookie(req, res, token, SESSION_HOURS * 3600);
  res.json({ admin: { username: admin.username } });
});

adminApi.post("/logout", async (req, res) => {
  const token = readCookie(req, COOKIE);
  if (token) await pool.query("DELETE FROM admin_sessions WHERE token_hash = $1", [sha256(token)]);
  setCookie(req, res, "", 0);
  res.json({ ok: true });
});

// Every route below this line needs a signed-in admin.
adminApi.use(async (req, res, next) => {
  const token = readCookie(req, COOKIE);
  if (token) {
    const { rows } = await pool.query(
      `SELECT a.id, a.username FROM admin_sessions s JOIN admins a ON a.id = s.admin_id
        WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha256(token)]
    );
    req.admin = rows[0];
  }
  if (!req.admin) return res.status(401).json({ error: "Please sign in as an admin." });
  next();
});

adminApi.get("/me", (req, res) => res.json({ admin: { username: req.admin.username } }));

// ---------- Dashboard numbers ----------
adminApi.get("/stats", async (_req, res) => {
  const { rows: [s] } = await pool.query(`
    SELECT
      (SELECT count(*) FROM orders WHERE status <> 'Cancelled')::int                AS orders,
      (SELECT coalesce(sum(grand_total), 0) FROM orders WHERE status <> 'Cancelled')::int AS revenue,
      (SELECT count(*) FROM orders WHERE status IN ('Confirmed', 'Packed'))::int      AS "toShip",
      (SELECT count(*) FROM users)::int                                               AS customers,
      (SELECT count(*) FROM products WHERE stock <= 3)::int                           AS "lowStock",
      (SELECT count(*) FROM contact_messages)::int                                    AS messages,
      (SELECT count(*) FROM newsletter_subscribers)::int                              AS subscribers`);
  res.json(s);
});

// ---------- Orders ----------
adminApi.get("/orders", async (req, res) => {
  const status = ORDER_STATUSES.includes(req.query.status) ? req.query.status : null;
  const { rows } = await pool.query(
    `SELECT o.id, 'TEE-' || (100000 + o.id) AS "orderNumber", o.status, o.payment_method AS "paymentMethod",
            o.full_name AS "fullName", o.email, o.phone, o.street, o.city, o.state, o.pincode,
            o.subtotal, o.delivery_fee AS "deliveryFee", o.grand_total AS "grandTotal",
            o.created_at AS "createdAt", (o.user_id IS NULL) AS guest, o.tracking,
            coalesce(json_agg(json_build_object('name', i.name, 'size', i.size, 'color', i.color,
                     'qty', i.qty, 'lineTotal', i.line_total)) FILTER (WHERE i.order_id IS NOT NULL), '[]') AS items
       FROM orders o LEFT JOIN order_items i ON i.order_id = o.id
      WHERE ($1::text IS NULL OR o.status = $1)
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT 200`,
    [status]
  );
  res.json(rows);
});

adminApi.patch("/orders/:id", async (req, res) => {
  const status = req.body?.status;
  if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: "Unknown status." });
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Unknown order." });
  const tracking = typeof req.body?.tracking === "string" ? req.body.tracking.trim().slice(0, 120) : null;

  const result = await withTransaction(async (db) => {
    const { rows: [order] } = await db.query("SELECT status FROM orders WHERE id = $1 FOR UPDATE", [id]);
    if (!order) return null;
    if (order.status === "Cancelled" && status !== "Cancelled") {
      throw Object.assign(new Error("A cancelled order can't be reopened."), { status: 400 });
    }
    // Cancelling puts the pieces back in stock (only once).
    if (status === "Cancelled" && order.status !== "Cancelled") {
      await db.query(
        `UPDATE products p SET stock = p.stock + i.qty
           FROM (SELECT product_id, sum(qty) AS qty FROM order_items WHERE order_id = $1 GROUP BY product_id) i
          WHERE p.id = i.product_id`,
        [id]
      );
    }
    await db.query(
      "UPDATE orders SET status = $2, tracking = coalesce(nullif($3, ''), tracking) WHERE id = $1",
      [id, status, tracking]
    );
    return { changed: order.status !== status };
  });
  if (!result) return res.status(404).json({ error: "Order not found." });
  if (status === "Cancelled") invalidateCatalog(); // stock went back up

  // Email the customer when the order ships or arrives (once per change).
  let emailed = false;
  if (result.changed && (status === "Shipped" || status === "Delivered")) {
    const { rows: [row] } = await pool.query(
      `SELECT o.*, coalesce(json_agg(json_build_object(
                'id', i.product_id, 'name', i.name, 'size', i.size, 'color', i.color,
                'qty', i.qty, 'lineTotal', i.line_total)) FILTER (WHERE i.order_id IS NOT NULL), '[]') AS items
         FROM orders o LEFT JOIN order_items i ON i.order_id = o.id
        WHERE o.id = $1 GROUP BY o.id`,
      [id]
    );
    try {
      await sendOrderStatusEmail(formatOrder(row));
      emailed = true;
    } catch (err) {
      console.error(`${status} email for order ${id} failed:`, err.message);
    }
  }
  res.json({ ok: true, emailed });
});

// ---------- Products (price & stock) ----------
adminApi.get("/products", async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT p.id, p.name, c.name AS category, p.sku, p.price, p.original_price AS "originalPrice",
            p.discount_percent AS "discountPercent", p.stock, p.images->>0 AS image
       FROM products p JOIN categories c ON c.id = p.category_id
      ORDER BY c.sort_order, p.sort_order`
  );
  res.json(rows);
});

adminApi.patch("/products/:id", async (req, res) => {
  const price = Number(req.body?.price);
  const originalPrice = Number(req.body?.originalPrice);
  const stock = Number(req.body?.stock);
  const whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  if (!whole(price, 10_000_000) || price < 1) return res.status(400).json({ error: "Price must be a whole number of rupees." });
  if (!whole(originalPrice, 10_000_000) || originalPrice < price) {
    return res.status(400).json({ error: "Original price must be at least the selling price." });
  }
  if (!whole(stock, 100_000)) return res.status(400).json({ error: "Stock must be a whole number, 0 or more." });

  const discount = originalPrice > 0 ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;
  const { rowCount } = await pool.query(
    `UPDATE products SET price = $2, original_price = $3, discount_percent = $4, stock = $5 WHERE id = $1`,
    [req.params.id, price, originalPrice, discount, stock]
  );
  if (!rowCount) return res.status(404).json({ error: "Product not found." });
  invalidateCatalog(); // price or stock changed
  res.json({ ok: true, discountPercent: discount });
});

// ---------- Customers, messages, newsletter ----------
adminApi.get("/customers", async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT u.name, u.email, u.created_at AS "createdAt", (u.email_verified_at IS NOT NULL) AS verified,
            count(o.id)::int AS orders, coalesce(sum(o.grand_total) FILTER (WHERE o.status <> 'Cancelled'), 0)::int AS spent
       FROM users u LEFT JOIN orders o ON o.user_id = u.id
      GROUP BY u.id ORDER BY u.created_at DESC LIMIT 500`
  );
  res.json(rows);
});

adminApi.get("/messages", async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT id, name, email, subject, message, created_at AS "createdAt"
       FROM contact_messages ORDER BY created_at DESC LIMIT 200`
  );
  res.json(rows);
});

adminApi.get("/subscribers", async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT email, created_at AS "createdAt" FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 1000`
  );
  res.json(rows);
});

// ---------- Errors ----------
adminApi.use((_req, res) => res.status(404).json({ error: "Not found." }));

// eslint-disable-next-line no-unused-vars
adminApi.use((err, _req, res, _next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid request." });
  if (err.status === 400) return res.status(400).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side." });
});
