# Amlou — L’or du Maroc

A bespoke Next.js App Router storefront inspired by the supplied “De l’amande au bocal” HTML concept. French is the default, with a header switcher for English and Arabic (right-to-left). The choice is saved in the browser.

## Local setup

Use Node.js 22.12 or later and a PostgreSQL instance. For example, create a local PostgreSQL database named `amlou` owned by a dedicated login. For managed PostgreSQL, use the provider’s connection string (including its TLS settings). Use a direct connection for the migration job when the provider supplies a separate migration URL.

```sh
cp .env.example .env
openssl rand -base64 32
npm ci
```

Set these values in `.env` before starting the server:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for the Amlou database |
| `NEXTAUTH_URL` | Exact browser origin, such as `http://localhost:3000` locally or `https://shop.example.com` in production |
| `NEXTAUTH_SECRET` | Random value generated with the command above |
| `ADMIN_USERNAME` | Optional username for a new seed account. Defaults to a normalized email prefix. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial admin credentials for the seed command. Use a unique password of at least 14 characters. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Values from the Cloudinary product environment’s API Keys page |

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Open [the storefront](http://localhost:3000/) or [admin sign-in](http://localhost:3000/admin/login/). Seeding inserts sample 250 g, 500 g and 1 kg products with bilingual copy and illustrative stock and prices. Existing products and admin passwords are preserved on repeat runs. Remove the initial admin credentials from the runtime environment after seeding. If both are omitted, the seed only creates the sample catalog.

Sign in at `/admin/login/` with a username or email and the existing password. The dashboard shows your username and lets you change it. Saving a new username signs you out. Usernames use 3–32 Latin letters, digits, periods, hyphens or underscores and are case-insensitive. The migration assigns existing accounts the normalized portion before `@`, using `admin` for short names and numeric suffixes for duplicates.

## Production deployment

Deploy to a Node.js-capable Next.js host such as Vercel, or use a Node.js service behind an HTTPS proxy. Static-only hosting of an `out/` directory cannot run this app. Serve the canonical `NEXTAUTH_URL` over HTTPS so NextAuth uses secure session cookies. Migrate once per release before sending traffic to the new version. Build with the Cloudinary cloud name configured for the Next.js image allowlist.

```sh
npm ci
npm run db:migrate
npm run build
npm start
```

On a managed Next.js host, let the platform start the application and run migrations in a separate release job using the same version of the source. Run the seed as a one-time setup operation if the deployment needs the sample catalog and initial admin. Shared login limits are enforced in PostgreSQL across replicas (8 attempts per account across both sign-in methods and 100 attempts globally per 15-minute window). Login and logout use NextAuth CSRF protection, and privileged mutations require the canonical origin and a current admin session. [NextAuth App Router setup](https://next-auth.js.org/configuration/nextjs) · [Prisma migration deployment](https://docs.prisma.io/docs/cli/migrate/deploy)

### Cloudinary

Use the Cloudinary product environment associated with the configured credentials. The dashboard uploads JPEG, PNG and WebP (up to 4 MiB per file) through authenticated server requests. Configure the host and any proxy to accept 4 MiB request bodies and sufficient time for the upstream upload. Assets are stored under `amlou-atelier/products/<product-id>/` and delivered through `next/image` using that Cloudinary environment. The seed leaves images empty. Add your real images and bilingual alternative text in the dashboard. [Cloudinary uploads](https://cloudinary.com/documentation/node_image_and_video_upload) · [Cloudinary folder modes](https://cloudinary.com/documentation/folder_modes_in_integrations)

Schedule `npm run assets:cleanup` hourly on a worker or cron runner with the same database and Cloudinary environment variables. Replacements commit the new image before queuing the previous asset for deletion. The queue also tracks uploads interrupted before the database write. Failed deletions remain queued for retry and cause a nonzero cleanup exit status.

### Cart and checkout

Adding an item to the cart **does not reserve stock**. The cart is stored in the browser by variant ID. Submitting checkout creates a real cash-on-delivery order. The server verifies prices and availability, records the delivery contact and product details, and deducts stock in one PostgreSQL transaction. Retrying the same request ID returns the original receipt.

Open `/admin/orders/` to filter orders, confirm fulfillment, mark shipments and record delivery. Admins can move between any two statuses. Cancellation restores inventory once. Reopening deducts the original quantities if the same sizes still exist and stock permits. Other changes leave stock unchanged. Deactivate sizes with outstanding orders until fulfillment is complete. Totals use catalog prices in MAD with no separate delivery fee. The shop does not charge cards or contact a courier.

Use HTTPS in production and the exact configured origin for checkout. To exercise the database workflow with temporary records rolled back at the end, run `AMLOU_TEST_ORDER_DB=1 node --env-file=.env --test tests/orders.test.mjs`.

### Tests

```sh
npm test
npm run build
```

For the HTTP integration tests, run the app against a disposable PostgreSQL database seeded with a test admin. Set `AMLOU_TEST_URL`, `AMLOU_TEST_ADMIN_EMAIL` and `AMLOU_TEST_ADMIN_PASSWORD` in the test process environment, then run `npm test`. The suite creates and archives a test product. Use a test Cloudinary environment to verify delivery, reorder, replacement, deletion and cleanup with real images.

## Storefront

The homepage features product photography, serving suggestions, category links and a preparation guide. The catalog supports category and size filters, price sorting, pagination and product galleries. The primary image selected in the dashboard appears first on the homepage, in the catalog and on the product page.

The contact page prepares a localized WhatsApp message for the customer to review and send. The FAQ entries are shared with the homepage. French, Arabic and English copy lives in `i18n/`. Add English translations of new French product titles, descriptions and photo alt text in `i18n/product-text.js`. Untranslated catalog text falls back to French.

## Customize before selling

- Review seeded content, prices and stock in the admin dashboard.
- Review legal identity, contact details, delivery terms and the privacy policy.
- Check the business number in `lib/whatsapp.js` and the product photos in the dashboard.
