-- THE ETHNIC EDIT - database tables
-- Safe to run again: every statement only creates what is missing.
-- Run it with:  npm run db:setup

CREATE TABLE IF NOT EXISTS categories (
  id          text PRIMARY KEY,              -- e.g. 'designer-suits'
  name        text NOT NULL,
  tagline     text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  image       text NOT NULL DEFAULT '',
  highlights  jsonb NOT NULL DEFAULT '[]',
  sort_order  int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id               text PRIMARY KEY,         -- e.g. 'tee-suit-01'
  category_id      text NOT NULL REFERENCES categories(id),
  name             text NOT NULL,
  price            int NOT NULL CHECK (price >= 0),          -- in rupees
  original_price   int NOT NULL CHECK (original_price >= 0),
  discount_percent int NOT NULL DEFAULT 0,
  badge            text,
  is_new_arrival   boolean NOT NULL DEFAULT false,
  is_best_seller   boolean NOT NULL DEFAULT false,
  featured         boolean NOT NULL DEFAULT false,
  rating           numeric(2,1) NOT NULL DEFAULT 0,
  reviews_count    int NOT NULL DEFAULT 0,
  fabric           text NOT NULL DEFAULT '',
  craft            text NOT NULL DEFAULT '',
  sizes            jsonb NOT NULL DEFAULT '[]',   -- ["S","M",...]
  colors           jsonb NOT NULL DEFAULT '[]',   -- [{"name":..,"hex":..}]
  images           jsonb NOT NULL DEFAULT '[]',   -- ["IMAGES/..."]
  description      text NOT NULL DEFAULT '',
  care             text NOT NULL DEFAULT '',
  sku              text NOT NULL UNIQUE,
  stock            int NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sort_order       int NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS products_category_idx ON products (category_id);

CREATE TABLE IF NOT EXISTS users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          text NOT NULL,
  email         text NOT NULL UNIQUE,        -- always stored lower-case
  password_hash text NOT NULL,               -- never the real password
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- One row per signed-in browser. The browser keeps a random token in a
-- cookie; we only store a hash of it, so a database leak can't log anyone in.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products(id),
  size       text NOT NULL,
  color      text NOT NULL,
  qty        int NOT NULL CHECK (qty BETWEEN 1 AND 20),
  position   int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, product_id, size, color)
);

CREATE TABLE IF NOT EXISTS wishlist_items (
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products(id),
  position   int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        bigint REFERENCES users(id) ON DELETE SET NULL,  -- NULL = guest
  status         text NOT NULL DEFAULT 'Confirmed',
  payment_method text NOT NULL,
  full_name      text NOT NULL,
  email          text NOT NULL,
  phone          text NOT NULL,
  street         text NOT NULL,
  city           text NOT NULL,
  state          text NOT NULL,
  pincode        text NOT NULL,
  subtotal       int NOT NULL,
  delivery_fee   int NOT NULL,
  grand_total    int NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_user_idx ON orders (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  order_id   bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products(id),
  name       text NOT NULL,                  -- copied, in case the product changes later
  size       text NOT NULL,
  color      text NOT NULL,
  qty        int NOT NULL,
  unit_price int NOT NULL,
  line_total int NOT NULL
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  email      text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL,
  email      text NOT NULL,
  subject    text NOT NULL DEFAULT '',
  message    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- Admin panel ----------
-- Shop staff, separate from customers. Create/reset one with:
--   npm run admin:create -- <username>
CREATE TABLE IF NOT EXISTS admins (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username      text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash text PRIMARY KEY,
  admin_id   bigint NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

-- ---------- Email verification & password reset ----------
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;  -- NULL = not verified yet

-- One-time links sent by email. Only a hash of the token is stored.
CREATE TABLE IF NOT EXISTS email_tokens (
  token_hash text PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose    text NOT NULL CHECK (purpose IN ('verify', 'reset')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_tokens_user_idx ON email_tokens (user_id, purpose);

-- ---------- Shipping ----------
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking text;  -- courier + tracking number, set when shipped
