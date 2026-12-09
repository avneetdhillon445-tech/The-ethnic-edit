// Creates the tables (server/schema.sql) and loads the product catalog
// from public/JS/products.js into the database.
// Run with:  npm run db:setup     (safe to run again)

import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import pg from "pg";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

if (existsSync(here("../.env.local"))) process.loadEnvFile(here("../.env.local"));

// Schema changes use the *direct* (unpooled) connection, as Neon recommends.
const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error("No database URL found. Run `neon env pull` in this folder first.");
  process.exit(1);
}

// Read the catalog that is written in public/JS/products.js.
function loadSeedCatalog() {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(here("../public/JS/products.js"), "utf8"), sandbox);
  const { CATEGORIES, PRODUCTS } = sandbox.window.EthnicEditData;
  return { categories: CATEGORIES, products: PRODUCTS };
}

const client = new pg.Client({ connectionString: connectionString.replace("sslmode=require", "sslmode=verify-full") });
await client.connect();

try {
  await client.query("BEGIN");

  console.log("Creating tables...");
  await client.query(readFileSync(here("schema.sql"), "utf8"));

  const { categories, products } = loadSeedCatalog();

  console.log(`Loading ${categories.length} categories...`);
  for (const [i, c] of categories.entries()) {
    await client.query(
      `INSERT INTO categories (id, name, tagline, description, image, highlights, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name, tagline = EXCLUDED.tagline, description = EXCLUDED.description,
         image = EXCLUDED.image, highlights = EXCLUDED.highlights, sort_order = EXCLUDED.sort_order`,
      [c.id, c.name, c.tagline, c.description, c.image, JSON.stringify(c.highlights), i]
    );
  }

  console.log(`Loading ${products.length} products...`);
  for (const [i, p] of products.entries()) {
    // Stock is only set the first time, so re-running this never undoes sales.
    await client.query(
      `INSERT INTO products (id, category_id, name, price, original_price, discount_percent, badge,
         is_new_arrival, is_best_seller, featured, rating, reviews_count, fabric, craft,
         sizes, colors, images, description, care, sku, stock, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
       ON CONFLICT (id) DO UPDATE SET
         category_id = EXCLUDED.category_id, name = EXCLUDED.name, price = EXCLUDED.price,
         original_price = EXCLUDED.original_price, discount_percent = EXCLUDED.discount_percent,
         badge = EXCLUDED.badge, is_new_arrival = EXCLUDED.is_new_arrival,
         is_best_seller = EXCLUDED.is_best_seller, featured = EXCLUDED.featured,
         rating = EXCLUDED.rating, reviews_count = EXCLUDED.reviews_count,
         fabric = EXCLUDED.fabric, craft = EXCLUDED.craft, sizes = EXCLUDED.sizes,
         colors = EXCLUDED.colors, images = EXCLUDED.images, description = EXCLUDED.description,
         care = EXCLUDED.care, sku = EXCLUDED.sku, sort_order = EXCLUDED.sort_order`,
      [
        p.id, p.categorySlug, p.name, p.price, p.originalPrice, p.discountPercent || 0, p.badge || null,
        !!p.isNewArrival, !!p.isBestSeller, !!p.featured, p.rating || 0, p.reviewsCount || 0,
        p.fabric || "", p.craft || "", JSON.stringify(p.sizes), JSON.stringify(p.colors),
        JSON.stringify(p.images), p.description || "", p.care || "", p.sku, p.stock || 0, i
      ]
    );
  }

  // Remove products and categories that are no longer in the catalog.
  // Products that appear in past orders are kept (with 0 stock) so order history stays intact.
  const keepProducts = products.map((p) => p.id);
  const keepCategories = categories.map((c) => c.id);
  await client.query("DELETE FROM cart_items WHERE NOT (product_id = ANY($1))", [keepProducts]);
  await client.query("DELETE FROM wishlist_items WHERE NOT (product_id = ANY($1))", [keepProducts]);
  const removed = await client.query(
    `DELETE FROM products p WHERE NOT (p.id = ANY($1))
       AND NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = p.id)`,
    [keepProducts]
  );
  const retired = await client.query(
    "UPDATE products SET stock = 0 WHERE NOT (id = ANY($1)) AND stock <> 0",
    [keepProducts]
  );
  await client.query(
    `DELETE FROM categories c WHERE NOT (c.id = ANY($1))
       AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id)`,
    [keepCategories]
  );
  if (removed.rowCount) console.log(`Removed ${removed.rowCount} old products.`);
  if (retired.rowCount) console.log(`${retired.rowCount} old products kept for order history (out of stock).`);

  await client.query("COMMIT");
  console.log("Database is ready.");
} catch (err) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("Setup failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
