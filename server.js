// THE ETHNIC EDIT - web server
// Start it with:  npm start      then open http://localhost:8080

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import compression from "compression";
import { api, getCatalog } from "./server/routes.js";
import { adminApi } from "./server/admin.js";

// All website files (pages, CSS, JS, IMAGES) live in public/.
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const PORT = Number(process.env.PORT) || 8080;

const app = express();
app.disable("x-powered-by");
app.use(compression()); // smaller downloads for pages, CSS and JS
// 1. The API (talks to the database). Admin routes first.
app.use("/api/admin", adminApi);
app.use("/api", api);

// 2. The website. Only these folders and the .html pages are public, so
//    .env.local, server/, node_modules/ etc. can never be downloaded.
// Images rarely change, so browsers may reuse them for a day instead of
// downloading them on every page. CSS and JS are re-checked each time, so
// your edits show up after a normal refresh.
for (const dir of ["CSS", "IMAGES", "JS"]) {
  app.use(`/${dir}`, express.static(path.join(root, dir), {
    dotfiles: "deny",
    index: false,
    maxAge: dir === "IMAGES" ? "1d" : 0
  }));
}

app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  const page = req.path === "/" ? "index.html" : req.path.slice(1);
  if (/^[a-z0-9-]+\.html$/i.test(page) && existsSync(path.join(root, page))) {
    return res.sendFile(path.join(root, page));
  }
  next();
});

app.use((_req, res) => res.status(404).send("Page not found."));

// On Vercel, Vercel runs the app itself (see `export default app` below) and
// serves the pages, CSS, JS and images in public/ straight from its CDN.
// On this computer we start our own server.
if (!process.env.VERCEL) app.listen(PORT, "127.0.0.1", (err) => {
  if (err?.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already used by another program. Try:  PORT=8081 npm start`);
    process.exit(1);
  }
  if (err) throw err;
  console.log(`The Ethnic Edit is running at http://localhost:${PORT}`);
  // Load the catalog now (this also wakes the database), so the first visitor doesn't wait.
  getCatalog()
    .then((c) => console.log(`Catalog ready: ${c.products.length} products.`))
    .catch((err) => console.error("Could not preload the catalog:", err.message));
});

export default app;
