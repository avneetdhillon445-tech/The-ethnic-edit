// All the /api/... addresses the website talks to.

import express from "express";
import { pool, withTransaction } from "./db.js";
import crypto from "node:crypto";
import { hashPassword, verifyPassword, startSession, endSession, loadUser, requireUser, sha256 } from "./auth.js";
import { sendVerificationEmail, sendPasswordResetEmail, sendOrderConfirmationEmail } from "./mailer.js";

export const api = express.Router();
api.use(express.json({ limit: "100kb" }));
api.use(loadUser);

// Same rules the shop shows on the cart page.
const FREE_SHIPPING_THRESHOLD = 4999;
const STANDARD_DELIVERY_FEE = 199;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

class BadRequest extends Error {}
const bad = (message) => new BadRequest(message);

// ---------- Catalog ----------
// Columns renamed to the camelCase names the front-end JavaScript uses.
const PRODUCT_COLUMNS = `
  p.id, c.name AS category, p.category_id AS "categorySlug", p.name, p.price,
  p.original_price AS "originalPrice", p.discount_percent AS "discountPercent", p.badge,
  p.is_new_arrival AS "isNewArrival", p.is_best_seller AS "isBestSeller", p.featured,
  p.rating::float8 AS rating, p.reviews_count AS "reviewsCount", p.fabric, p.craft,
  p.sizes, p.colors, p.images, p.description, p.care, p.sku, p.stock`;

// The catalog is kept in memory, so pages don't wait for the database each
// time. It is refreshed whenever stock or prices change (orders, admin edits).
let catalogCache = null;
export function invalidateCatalog() {
  catalogCache = null;
}

export async function getCatalog() {
  if (!catalogCache) {
    catalogCache = loadCatalog().catch((err) => {
      catalogCache = null; // don't keep a failed load
      throw err;
    });
  }
  return catalogCache;
}

async function loadCatalog() {
  const [categories, products] = await Promise.all([
    pool.query(`SELECT id, name, tagline, description, image, highlights
                  FROM categories ORDER BY sort_order`),
    pool.query(`SELECT ${PRODUCT_COLUMNS}
                  FROM products p JOIN categories c ON c.id = p.category_id
                 ORDER BY c.sort_order, p.sort_order`)
  ]);
  return { categories: categories.rows, products: products.rows };
}

// Loaded by every page with <script src="/api/catalog.js">, before JS/products.js.
api.get("/catalog.js", async (_req, res) => {
  const catalog = await getCatalog();
  const json = JSON.stringify(catalog).replace(/</g, "\\u003c");
  res.set("Cache-Control", "no-store");
  res.type("application/javascript").send(`window.EthnicEditCatalog = ${json};\n`);
});

api.get("/products", async (_req, res) => {
  res.json((await getCatalog()).products);
});

api.get("/products/:id", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${PRODUCT_COLUMNS} FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: "Product not found." });
  res.json(rows[0]);
});

// ---------- Accounts ----------
async function savedItems(userId) {
  const [cart, wishlist] = await Promise.all([
    pool.query(
      `SELECT product_id AS id, size, color, qty FROM cart_items
        WHERE user_id = $1 ORDER BY position`, [userId]),
    pool.query(
      `SELECT product_id FROM wishlist_items WHERE user_id = $1 ORDER BY position`, [userId])
  ]);
  return { cart: cart.rows, wishlist: wishlist.rows.map((r) => r.product_id) };
}

api.get("/me", async (req, res) => {
  if (!req.user) return res.json({ user: null });
  res.json({ user: { name: req.user.name, email: req.user.email }, ...(await savedItems(req.user.id)) });
});

// ---------- One-time email links ----------
// Makes a new link (replacing older ones of the same kind) unless one was
// sent less than a minute ago. Returns the token, or null if too soon.
async function newEmailToken(userId, purpose, minutes) {
  const { rows: [recent] } = await pool.query(
    `SELECT 1 FROM email_tokens WHERE user_id = $1 AND purpose = $2 AND created_at > now() - interval '60 seconds'`,
    [userId, purpose]
  );
  if (recent) return null;
  const token = crypto.randomBytes(32).toString("base64url");
  await pool.query("DELETE FROM email_tokens WHERE user_id = $1 AND purpose = $2", [userId, purpose]);
  await pool.query(
    `INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(mins => $4))`,
    [sha256(token), userId, purpose, minutes]
  );
  return token;
}

// Uses up a link. Returns the user id, or null if the link is wrong/expired/used.
async function useEmailToken(token, purpose) {
  if (typeof token !== "string" || token.length > 100) return null;
  const { rows } = await pool.query(
    `DELETE FROM email_tokens WHERE token_hash = $1 AND purpose = $2 RETURNING user_id, expires_at > now() AS valid`,
    [sha256(token), purpose]
  );
  return rows[0]?.valid ? rows[0].user_id : null;
}

async function sendVerification(user) {
  const token = await newEmailToken(user.id, "verify", 24 * 60);
  if (token) await sendVerificationEmail(user.email, user.name, token);
}

// ---------- Sign up / sign in ----------
api.post("/signup", async (req, res) => {
  const name = str(req.body?.name, 100);
  const email = str(req.body?.email, 200).toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (name.length < 2) throw bad("Please enter your full name.");
  if (!EMAIL_RE.test(email)) throw bad("Please enter a valid email address.");
  if (password.length < 8 || password.length > 200) throw bad("Choose a password of at least 8 characters.");

  const passwordHash = await hashPassword(password);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [name, email, passwordHash]
  );
  if (!rows[0]) return res.status(409).json({ error: "An account with this email already exists." });

  try {
    await sendVerification({ id: rows[0].id, name, email });
  } catch (err) {
    console.error("Verification email failed:", err.message);
    return res.status(201).json({
      needsVerification: true, email,
      warning: "Your account was created, but we couldn't send the email. Use \"Resend link\" in a minute."
    });
  }
  // Not signed in yet: they must click the link in the email first.
  res.status(201).json({ needsVerification: true, email });
});

api.post("/login", async (req, res) => {
  const email = str(req.body?.email, 200).toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  const { rows } = await pool.query(
    "SELECT id, name, email, password_hash, email_verified_at FROM users WHERE email = $1", [email]);
  const user = rows[0];
  // Same message either way, so nobody can test which emails have accounts.
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return res.status(401).json({ error: "Incorrect email or password." });
  }
  if (!user.email_verified_at) {
    await sendVerification(user).catch((err) => console.error("Verification email failed:", err.message));
    return res.status(403).json({
      needsVerification: true, email: user.email,
      error: "Please verify your email first. We've sent you a new link."
    });
  }

  await startSession(req, res, user.id);
  res.json({ user: { name: user.name, email: user.email }, ...(await savedItems(user.id)) });
});

// The link in the verification email lands here.
api.get("/verify-email", async (req, res) => {
  const userId = await useEmailToken(req.query.token, "verify");
  if (!userId) return res.redirect("/login.html?verify=invalid");
  await pool.query("UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1", [userId]);
  await startSession(req, res, userId);
  res.redirect("/my-orders.html?verified=1");
});

// Always answers "ok", so this can't be used to find out who has an account.
api.post("/resend-verification", async (req, res) => {
  const email = str(req.body?.email, 200).toLowerCase();
  const { rows: [user] } = await pool.query(
    "SELECT id, name, email FROM users WHERE email = $1 AND email_verified_at IS NULL", [email]);
  if (user) await sendVerification(user).catch((err) => console.error("Verification email failed:", err.message));
  res.json({ ok: true });
});

// ---------- Forgot / reset password ----------
api.post("/forgot-password", async (req, res) => {
  const email = str(req.body?.email, 200).toLowerCase();
  if (!EMAIL_RE.test(email)) throw bad("Please enter a valid email address.");
  const { rows: [user] } = await pool.query("SELECT id, name, email FROM users WHERE email = $1", [email]);
  if (user) {
    const token = await newEmailToken(user.id, "reset", 60);
    if (token) await sendPasswordResetEmail(user.email, user.name, token).catch((err) => console.error("Reset email failed:", err.message));
  }
  res.json({ ok: true });
});

api.post("/reset-password", async (req, res) => {
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (password.length < 8 || password.length > 200) throw bad("Choose a password of at least 8 characters.");
  const userId = await useEmailToken(req.body?.token, "reset");
  if (!userId) throw bad("This reset link is invalid or has expired. Please request a new one.");

  // New password; sign out every other browser; the email is now proven too.
  await pool.query(
    "UPDATE users SET password_hash = $2, email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1",
    [userId, await hashPassword(password)]
  );
  await pool.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
  await startSession(req, res, userId);
  const { rows: [user] } = await pool.query("SELECT name, email FROM users WHERE id = $1", [userId]);
  res.json({ user, ...(await savedItems(userId)) });
});

api.post("/logout", async (req, res) => {
  await endSession(req, res);
  res.json({ ok: true });
});

// ---------- Cart & wishlist (for signed-in customers) ----------
// The browser sends the whole list each time; we replace what was saved.
async function productMap(ids) {
  if (!ids.length) return new Map();
  const { rows } = await pool.query(
    "SELECT id, name, price, sizes, colors, stock FROM products WHERE id = ANY($1)", [ids]);
  return new Map(rows.map((r) => [r.id, r]));
}

function cleanCartItems(raw, products) {
  if (!Array.isArray(raw) || raw.length > 50) throw bad("Your bag can hold up to 50 different items.");
  return raw.map((item) => {
    const product = products.get(item?.id);
    if (!product) throw bad("One of the items in your bag is no longer available.");
    const size = str(item.size, 60);
    const color = str(item.color, 60);
    const qty = Number(item.qty);
    if (!product.sizes.includes(size)) throw bad(`"${product.name}" isn't available in size ${size}.`);
    if (!product.colors.some((c) => c.name === color)) throw bad(`"${product.name}" isn't available in ${color}.`);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) throw bad("Quantity must be between 1 and 20.");
    return { product, size, color, qty };
  });
}

api.put("/cart", requireUser, async (req, res) => {
  const raw = req.body?.items;
  const items = cleanCartItems(raw, await productMap(Array.isArray(raw) ? raw.map((i) => i?.id) : []));
  await withTransaction(async (db) => {
    await db.query("DELETE FROM cart_items WHERE user_id = $1", [req.user.id]);
    for (const [position, it] of items.entries()) {
      await db.query(
        `INSERT INTO cart_items (user_id, product_id, size, color, qty, position)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id, product_id, size, color)
         DO UPDATE SET qty = LEAST(cart_items.qty + EXCLUDED.qty, 20)`,
        [req.user.id, it.product.id, it.size, it.color, it.qty, position]
      );
    }
  });
  res.json({ ok: true });
});

api.put("/wishlist", requireUser, async (req, res) => {
  const ids = req.body?.items;
  if (!Array.isArray(ids) || ids.length > 100) throw bad("Invalid wishlist.");
  const unique = [...new Set(ids.filter((id) => typeof id === "string"))];
  const known = await productMap(unique);
  await withTransaction(async (db) => {
    await db.query("DELETE FROM wishlist_items WHERE user_id = $1", [req.user.id]);
    for (const [position, id] of unique.filter((id) => known.has(id)).entries()) {
      await db.query(
        "INSERT INTO wishlist_items (user_id, product_id, position) VALUES ($1, $2, $3)",
        [req.user.id, id, position]
      );
    }
  });
  res.json({ ok: true });
});

// ---------- Orders ----------
const PAYMENT_METHODS = [
  "UPI / QR (Simulated)",
  "Credit / Debit Card (Simulated)",
  "Cash on Delivery (Simulated)"
];

const orderNumber = (id) => `TEE-${100000 + Number(id)}`;

api.post("/orders", async (req, res) => {
  const b = req.body || {};
  const f = {
    name: str(b.name, 100),
    email: str(b.email, 200).toLowerCase(),
    phone: str(b.phone, 20).replace(/\D/g, ""),
    pincode: str(b.pincode, 6),
    street: str(b.street, 300),
    city: str(b.city, 100),
    state: str(b.state, 100)
  };
  if (f.name.length < 2) throw bad("Enter the recipient's full name.");
  if (!EMAIL_RE.test(f.email)) throw bad("Enter a valid email.");
  if (f.phone.length !== 10) throw bad("Enter a valid 10-digit mobile number.");
  if (!/^\d{6}$/.test(f.pincode)) throw bad("Enter a valid 6-digit PIN code.");
  if (f.street.length < 5) throw bad("Enter the complete street address.");
  if (f.city.length < 2) throw bad("Enter the city name.");
  if (f.state.length < 2) throw bad("Enter the state name.");
  const paymentMethod = PAYMENT_METHODS.includes(b.paymentMethod) ? b.paymentMethod : PAYMENT_METHODS[2];

  const rawItems = b.items;
  if (!Array.isArray(rawItems) || !rawItems.length) throw bad("Your bag is empty.");

  const order = await withTransaction(async (db) => {
    // Lock the product rows so two shoppers can't buy the last piece at once.
    const ids = [...new Set(rawItems.map((i) => i?.id))];
    const { rows } = await db.query(
      "SELECT id, name, price, sizes, colors, stock FROM products WHERE id = ANY($1) FOR UPDATE",
      [ids]
    );
    const items = cleanCartItems(rawItems, new Map(rows.map((r) => [r.id, r])));

    // Prices always come from the database, never from the browser.
    const needed = new Map();
    for (const it of items) needed.set(it.product.id, (needed.get(it.product.id) || 0) + it.qty);
    for (const [id, qty] of needed) {
      const p = rows.find((r) => r.id === id);
      if (p.stock < qty) {
        throw bad(p.stock === 0
          ? `Sorry, "${p.name}" is sold out.`
          : `Only ${p.stock} of "${p.name}" left in stock.`);
      }
    }

    const subtotal = items.reduce((sum, it) => sum + it.product.price * it.qty, 0);
    const deliveryFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
    const grandTotal = subtotal + deliveryFee;

    const { rows: [saved] } = await db.query(
      `INSERT INTO orders (user_id, payment_method, full_name, email, phone, street, city, state,
                           pincode, subtotal, delivery_fee, grand_total)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, created_at`,
      [req.user?.id ?? null, paymentMethod, f.name, f.email, f.phone, f.street, f.city, f.state,
       f.pincode, subtotal, deliveryFee, grandTotal]
    );

    for (const it of items) {
      await db.query(
        `INSERT INTO order_items (order_id, product_id, name, size, color, qty, unit_price, line_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [saved.id, it.product.id, it.product.name, it.size, it.color, it.qty,
         it.product.price, it.product.price * it.qty]
      );
    }
    for (const [id, qty] of needed) {
      await db.query("UPDATE products SET stock = stock - $2 WHERE id = $1", [id, qty]);
    }
    if (req.user) await db.query("DELETE FROM cart_items WHERE user_id = $1", [req.user.id]);

    return { saved, items, subtotal, deliveryFee, grandTotal };
  });

  const confirmed = formatOrder({
    id: order.saved.id,
    created_at: order.saved.created_at,
    status: "Confirmed",
    payment_method: paymentMethod,
    full_name: f.name, email: f.email, phone: f.phone,
    street: f.street, city: f.city, state: f.state, pincode: f.pincode,
    subtotal: order.subtotal, delivery_fee: order.deliveryFee, grand_total: order.grandTotal,
    items: order.items.map((it) => ({
      id: it.product.id, name: it.product.name, size: it.size, color: it.color,
      qty: it.qty, lineTotal: it.product.price * it.qty
    }))
  });
  invalidateCatalog(); // stock changed
  res.status(201).json(confirmed);

  // Send the confirmation email after answering, so a slow or failed email
  // never stops the order from going through.
  sendOrderConfirmationEmail(confirmed).catch((err) =>
    console.error(`Order email for ${confirmed.orderId} failed:`, err.message));
});

// Same shape the My Orders page already knows how to show.
export function formatOrder(o) {
  return {
    orderId: orderNumber(o.id),
    createdAt: o.created_at,
    dateLabel: new Date(o.created_at).toLocaleDateString("en-IN", {
      day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata"
    }),
    status: o.status,
    tracking: o.tracking || null,
    paymentMethod: o.payment_method,
    customer: { fullName: o.full_name, email: o.email, phone: o.phone },
    address: { street: o.street, city: o.city, state: o.state, pincode: o.pincode },
    items: o.items,
    subtotal: o.subtotal,
    deliveryFee: o.delivery_fee,
    grandTotal: o.grand_total
  };
}

api.get("/orders", requireUser, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT o.*, COALESCE(json_agg(json_build_object(
              'id', i.product_id, 'name', i.name, 'size', i.size, 'color', i.color,
              'qty', i.qty, 'lineTotal', i.line_total)) FILTER (WHERE i.order_id IS NOT NULL), '[]') AS items
       FROM orders o LEFT JOIN order_items i ON i.order_id = o.id
      WHERE o.user_id = $1
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT 50`,
    [req.user.id]
  );
  res.json(rows.map(formatOrder));
});

// ---------- Newsletter & contact form ----------
api.post("/newsletter", async (req, res) => {
  const email = str(req.body?.email, 200).toLowerCase();
  if (!EMAIL_RE.test(email)) throw bad("Please enter a valid email address.");
  await pool.query(
    "INSERT INTO newsletter_subscribers (email) VALUES ($1) ON CONFLICT DO NOTHING", [email]);
  res.json({ ok: true });
});

api.post("/contact", async (req, res) => {
  const name = str(req.body?.name, 100);
  const email = str(req.body?.email, 200);
  const subject = str(req.body?.subject, 200);
  const message = str(req.body?.message, 5000);
  if (name.length < 2 || !EMAIL_RE.test(email) || message.length < 8) {
    throw bad("Please complete your name, a valid email, and your inquiry.");
  }
  await pool.query(
    "INSERT INTO contact_messages (name, email, subject, message) VALUES ($1, $2, $3, $4)",
    [name, email, subject, message]
  );
  res.status(201).json({ ok: true });
});

// ---------- Errors ----------
api.use((_req, res) => res.status(404).json({ error: "Not found." }));

// eslint-disable-next-line no-unused-vars
api.use((err, _req, res, _next) => {
  if (err instanceof BadRequest) return res.status(400).json({ error: err.message });
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid request." });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side. Please try again." });
});
