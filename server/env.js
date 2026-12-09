// Loads private settings into process.env (only on this computer/server):
//   .env.local  - database connection strings (written by `neon env pull`)
//   .env        - everything else, e.g. the Gmail app password
// Neither file is ever served to the browser.

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

for (const name of [".env.local", ".env"]) {
  const file = fileURLToPath(new URL(`../${name}`, import.meta.url));
  if (existsSync(file)) process.loadEnvFile(file);
}

// Used to build links inside emails.
export const SITE_URL = (process.env.SITE_URL || `http://localhost:${process.env.PORT || 8080}`).replace(/\/$/, "");
