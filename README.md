# Private Care BD

React storefront with Cloudflare Pages Functions, D1 metadata storage, and R2 image storage.

## Cloudflare resources

1. Install dependencies with `npm install`.
2. Sign in with `npx wrangler login`.
3. Create the database and bucket:
   - `npx wrangler d1 create private-care-bd`
   - `npx wrangler r2 bucket create private-care-bd-media`
   - `npx wrangler pages project create private-care-bd`
4. Put the D1 database ID from the first command into `wrangler.jsonc`.
5. Apply the database schema:
   - `npx wrangler d1 migrations apply private-care-bd --remote`
6. Configure `SESSION_SECRET` (at least 32 random characters) and a one-time `ADMIN_SETUP_TOKEN`:
   - `npx wrangler pages secret put SESSION_SECRET --project-name private-care-bd`
   - `npx wrangler pages secret put ADMIN_SETUP_TOKEN --project-name private-care-bd`
7. Upload the existing product images to R2:
   - `.\scripts\upload-r2-assets.ps1`
8. Deploy the frontend and Pages Functions:
   - `npm run build`
   - `npx wrangler pages deploy dist --project-name private-care-bd`
9. Visit `/#/admin`, set a store passcode using the setup token, then remove the one-time token:
   - `npx wrangler pages secret delete ADMIN_SETUP_TOKEN --project-name private-care-bd`

The first D1 request seeds the existing product catalog and store settings. Orders, coupons,
customer reviews, and restock logs start empty. Customer cart/address preferences stay in the
customer's browser; all store and order records are stored in D1. Product and site image uploads
are written to the private R2 bucket and served through the Pages Function.
Order tracking requires both the order ID and the full phone number used at checkout.

## Local development

Copy `.dev.vars.example` to `.dev.vars` and set local-only values for `SESSION_SECRET` and
`ADMIN_SETUP_TOKEN`. Then:

1. Start Vite in one terminal with `npm run dev`.
2. Build once with `npm run build`.
3. Apply the local schema with `npx wrangler d1 migrations apply private-care-bd --local`.
4. Seed the local R2 emulator with `.\scripts\upload-r2-assets.ps1 -Local`.
5. Start Pages Functions in another terminal with `npm run dev:cloudflare`.
6. Open `http://localhost:8788`.

Wrangler uses local D1 and R2 emulation unless `--remote` is specified. Use the local admin
setup token on the first visit to `/#/admin`.
