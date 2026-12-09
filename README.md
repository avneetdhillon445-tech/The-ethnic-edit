# The Ethnic Edit

Boutique website (HTML/CSS/JS) with a Node.js + Express backend and a Neon Postgres database.

## Run it

```bash
npm install          # first time only
npm run db:setup     # first time, or after changing server/schema.sql or JS/products.js
npm start            # then open http://localhost:8080
```

Port in use? `PORT=8081 npm start`

## Admin panel

Open http://localhost:8080/admin.html (it's not linked from the shop).

```bash
npm run admin:create              # new password for "admin" (shown once)
npm run admin:create -- priya     # add another admin called "priya"
```

## Where things are

| Path | What it does |
| --- | --- |
| `server.js` | Starts the web server; only `CSS/`, `IMAGES/`, `JS/` and the `.html` pages are public |
| `server/routes.js` | The `/api/...` addresses: catalog, sign-up/in, cart, wishlist, orders, forms |
| `server/admin.js` | The admin panel's `/api/admin/...` routes |
| `server/auth.js` | Password hashing and sign-in cookies |
| `server/schema.sql` | The database tables |
| `server/migrate.js` | Creates the tables and copies `JS/products.js` into the database |
| `.env.local` | Database connection strings. **Secret: never upload or share it** |

Payments are still simulated: no real payment is taken.
