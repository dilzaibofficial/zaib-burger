# ZAiB Burger

Animated ordering site with an admin panel. Node + SQLite, no packages to install.

## Run it
1. Install Node 22.13 or newer.
2. In this folder: `node server.js`
3. Shop: http://localhost:3000  Admin: http://localhost:3000/admin
4. The first admin password is in `data/ADMIN_PASSWORD.txt`. Change it in Admin > Settings; the file is then deleted.

To pick the first password yourself: `ADMIN_PASSWORD=yourpassword node server.js` (first run only).

## Where things live
- `data/shop.db`: products, offers, orders, settings. Back this up.
- `uploads/`: pictures added in the admin. Back this up too.
- `public/`: the site and the admin pages. `seed.js`: the starting content, used once.

## Going live
Use a host that runs Node and keeps files on disk (a VPS or Node hosting). Set `PORT` if the host asks for it, and serve over HTTPS.
If the host replaces the app folder on each deploy, set `DATA_DIR` and `UPLOAD_DIR` to folders outside it.
Payment is cash on delivery or pickup. Card and wallet payments are not included.

Live site: https://zaib-burger.dilzaib.com, on Hostinger. Every push to `main` deploys by itself. The database and pictures sit in `~/zaib-burger-data`, outside the app, so deploys do not touch them.
