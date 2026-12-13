# Amlou — L’or du Maroc

A bespoke Next.js App Router storefront inspired by the supplied “De l’amande au bocal” HTML concept. French is the default, with a header switcher for Arabic and right-to-left layouts. The choice is saved in the browser.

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
node scripts/assets/check-scene-outro.mjs
npm run build
```

For the HTTP integration tests, run the app against a disposable PostgreSQL database seeded with a test admin. Set `AMLOU_TEST_URL`, `AMLOU_TEST_ADMIN_EMAIL` and `AMLOU_TEST_ADMIN_PASSWORD` in the test process environment, then run `npm test`. The suite creates and archives a test product. Use a test Cloudinary environment to verify delivery, reorder, replacement, deletion and cleanup with real images.

## What works

- The opening amlou photograph fades into a real-time Three.js ingredient scene with anatomical artisan hands. Procedural almonds roast, fragment and spiral into a stone mortar. The hands use a continuous anatomical mesh posed from the MIT-licensed WebXR generic-hand reference. Separate contact envelopes fit the bottle, narrow handles, mortar rim, jar body and lid. Hands place the almond and work a wooden pestle. One hand steadies the mortar while the other grips and pours the argan bottle, holds the honey dipper, and stirs with a modeled wooden spoon. The mortar tips, empties into the jar, and a hand lowers and twists the gold lid before both hands withdraw. Tool-local hand rigs keep the fingers attached throughout each action.
- A 48-second controller supports Play/Pause, manual scrolling, chapter navigation and a keyboard-accessible timeline. Navigation and shopping pause playback. The scene pauses rendering when hidden/offscreen and honors reduced motion.
- Drag or use left/right arrow keys while the viewer is focused to rotate the 3D scene.
- Motion uses a frame-rate-independent exponential response and quintic easing with gentle starts/stops. The 48-second sequence leaves more time for each hand action. WebGL targets 60 FPS and software mode targets 30 FPS; actual performance depends on the device.
- On WebGL devices, physical materials, generated texture maps, studio reflections and directional lighting render the scene. If WebGL is unavailable, a Canvas 2D software renderer projects the **same 3D mesh scene** through the same perspective camera, retaining depth, lighting, choreography and orbit controls. It is not an image slideshow. Software mode uses lower-detail geometry and a limited frame rate.
- The final jar label updates with the selected format. Fill level and lid position follow the timeline.
- A PostgreSQL-backed collection, variant stock, and bilingual administration for products, pricing and Cloudinary images.
- Cart persistence with validated localStorage values; native modal drawer and keyboard support.
- Cash-on-delivery checkout with bilingual confirmation, order references and inventory updates.
- Responsive layout, mobile navigation and cleanup of animation frames, listeners, observers, textures, geometry and materials.

## Customize before selling

- Review seeded content, prices and stock in the admin dashboard.
- Add your actual brand, legal identity, contact details, delivery terms and privacy policy.
- Review delivery terms and how your team will confirm orders and collect cash.
- Arabic uses Noto Sans Arabic and Noto Naskh Arabic bundled with the application. The existing French fonts use Google Fonts with system fallbacks.
- Product illustrations and the jar are procedural concepts, not photographs of your actual packaging.

## Structure

- `app/page.js` and `components/Storefront.js`: database-backed storefront, persistent cart and cash-on-delivery checkout.
- `app/admin/` and `app/api/admin/`: protected dashboard and catalog management.
- `prisma/` and `lib/server/`: migrations, seed, authorization and persistence.
- `app/layout.js`: metadata and document language.
- `i18n/`: French and Arabic dictionaries, localized formatting, and the language switcher.
- `app/globals.css`: design system, illustrations and responsive styles.
- `components/IngredientFilm.js`: scroll/playback controller, five recipe chapters and timeline.
- `components/AmlouWorld.js`: procedural 3D atelier, materials, ingredient choreography, camera movement and interaction.
- `components/artisan-hands.js`: anatomically modeled hand grips, baked mirror winding, solid-contact constraints, and attached cuffs/sleeves.
- `components/generated/anatomical-hands.js`: reference mesh baked into nine tool-specific grip poses.
- `scripts/assets/bake-hands.mjs`: reproducible rig posing and clearance generation.
- `scripts/assets/check-grips.mjs`: independent surface-contact checks for right/left grips, almond and lid, including triangle-centroid samples.
- `components/software-scene.js`: perspective-correct mesh projection with lit triangles and textured labels for devices without WebGL.
- `components/Jar.js`: client-side Three.js scene with cleanup, accessible interaction and fill/lid animation.
- `public/images/film-mix.webp` supplies the opening image before playback.
- `next.config.mjs`: Next.js server and Cloudinary image delivery configuration.

## Visual asset direction

The website’s four ingredient photographs were created with the built-in image-generation tool, then cropped and optimized to WebP for the site. Prompt direction: a consistent four-shot luxury Moroccan amlou food film, dramatic dark forest-green backgrounds, amber macro lighting; roasting almonds above a stone mortar, culinary argan oil pouring into a ceramic bowl, a viscous honey ribbon, and creamy amlou folding into a swirl. No text, logos, hands or watermarks. These are illustrative visuals rather than photographs of a real production process.

The hands and liquid are stylized procedural 3D animation, rather than photorealistic motion capture or a physical fluid simulation.

## Anatomical hand attribution and validation

The continuous hand topology derives from the MIT-licensed WebXR Input Profiles generic-hand asset: https://github.com/immersive-web/webxr-input-profiles/tree/main/packages/assets/profiles/generic-hand . The original reference and full license are preserved in `public/models/hand-source.glb` and `public/models/HAND-LICENSE.md`. Runtime geometry is baked locally; the site does not fetch external models.

Regenerate and check the fitted grips:

```sh
node scripts/assets/bake-hands.mjs
node scripts/assets/check-grips.mjs
```

Grip vertices and triangle centroids are checked against the tool surfaces. Left-hand mirroring updates normals and triangle winding instead of rendering an inverted mesh. The cap grip uses a rigid supporting-plane clearance to preserve joint shape. The software renderer now uses an actual per-pixel depth buffer for opaque geometry and labels, depth-tested transparency, smooth vertex lighting and perspective-correct label UVs. It cannot paint glass or labels through an opaque hand. WebGL retains native depth testing. These are fitted contact poses, not a full dynamic collision/soft-tissue simulation.

## Bowl-mixing collision correction

The bowl has a modeled brass side handle with a vertical grip. The support hand wraps this visible grip in a shared local coordinate frame, so it remains attached while the vessel lifts and tilts. Skin remains outside the bowl body and outside the handle surface. The stirring hand remains above the rim throughout the stirring path; only the spoon enters the mixture. The same shared pose functions drive the scene and the motion regression tests.

Validation:

```sh
node scripts/assets/check-bowl-motion.mjs
node scripts/assets/check-depth-renderer.mjs
```

The motion check samples every vertex of the assembled hands through 401 stirring poses, finding at least 0.193 scene units of bowl clearance and 0.632 units above the rim for the stirring hand. The rasterizer regression checks surfaces whose depth order reverses within their overlap, plus transparent glass behind an opaque foreground surface. The fallback rendering resolution is capped to keep CPU work bounded on devices without WebGL.

## Visible bowl hold

The side handle replaces the previous near-rim hovering pose. The anatomical left hand wraps a 0.072-radius vertical handle, with a measured 0.005 surface gap. The complete hand is 0.193 units clear of the bowl body. Both are parented to the vessel, so their relative grip stays fixed through lifting and pouring.

```sh
node scripts/assets/check-bowl-hold.mjs
```

This check covers 201 lift/tilt poses, asserts the grip is close enough to read as contact, and rejects handle/body penetration. The separate 401-pose stirring check still verifies both hands stay outside the bowl.
