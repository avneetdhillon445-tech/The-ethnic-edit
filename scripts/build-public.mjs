// Copies the public parts of the website into public/ for Vercel.
// Only the pages (*.html) and the CSS, JS and IMAGES folders are copied, so
// server code and private files (.env, .env.local) are never published.
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";

rmSync("public", { recursive: true, force: true });
mkdirSync("public");
for (const dir of ["CSS", "JS", "IMAGES"]) cpSync(dir, `public/${dir}`, { recursive: true });
for (const file of readdirSync(".")) {
  if (/^[a-z0-9-]+\.html$/i.test(file)) cpSync(file, `public/${file}`);
}
console.log("public/ is ready.");
