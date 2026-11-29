# GreenMarket Updated — Marketplace foundation

This folder is a separate updated copy of the supplied GreenMarket Next.js 14 project. The original ZIP is not modified. The original GreenMarket name, dark green/neon theme, logo and existing sample catalogue are retained.

## Included in this update

- Supplied product front/back JPG images and service JPG images copied into `public/images/`.
- Existing logo retained at `public/images/logo.svg`; it is byte-identical to the supplied `public/icons/logo.svg`.
- Image data now points to the supplied JPG files.
- Animated neon buttons, product-card shine, rotating signup/login border and pulsing AI assistant button.
- Signup/login/logout API routes; email normalization (`trim` + lowercase), email validation, password length checks.
- Password storage uses asynchronous Node.js `scrypt` with a unique random salt and constant-time verification. Passwords are one-way hashed, not encrypted/decrypted.
- HMAC-signed expiring HttpOnly session cookie; session is checked against MySQL on server requests.
- Roles supported: buyer, seller, student, instructor and admin. Public signup cannot create an admin.
- Seller and instructor role requests require admin approval.
- Seller product and service submissions are saved as pending. Admin can approve/reject them.
- Approved database products/services are included in the public catalogue.
- Country detection reads trusted hosting headers when available. Gateway selection is based on the merchant's registered country and configured credentials, not solely on buyer IP.
- AI assistant API route and floating chat UI; requires an OpenAI API key.
- Expanded MySQL schema for products, services, courses, sections, recorded lessons, enrolments, progress, assignments, submissions, certificates, orders, payments, downloads, reviews, messages and notifications.

## Important features that still need provider setup / further implementation

This is a substantial working foundation, not a finished audited production marketplace. The following are deliberately not represented as complete:

1. Refund API calls, provider dashboard setup, end-to-end sandbox tests and marketplace payout onboarding. This build includes server-created orders, PayHere Checkout form creation + MD5 notification verification, Razorpay Orders API + Checkout signature/API verification + webhook verification, and Stripe Checkout Sessions + signed webhook verification. No provider can be tested end-to-end until you add your own sandbox/test credentials and expose webhook URLs publicly. Do not switch to live keys until every sandbox test passes.
2. Course authoring, protected video storage/streaming, enrolment payment flow, lesson progress updates, assignments, grading and certificate issuing. The schema and student/instructor dashboard entry points are included, but the full LMS workflows still need implementation.
3. Secure digital-file storage and expiring download links. Successful payment creates download entitlements only when a product has a `protected_file_key`; configure a private object-storage provider and a signed-download route before selling downloadable files.
4. Email is optional and uses Resend when configured. Signup does not yet require email verification.
5. Production rate limiting, monitoring, backups, security review and deployment configuration are still required. Seller earnings are calculated as pending ledger entries after verified payment; actual seller payouts, KYC and tax reporting need a legally approved marketplace payout arrangement.

The original sample products and services remain demonstration catalogue data. New seller listings are database-backed and only become visible after admin approval.

## Requirements

- Node.js 20 LTS recommended
- MySQL 8+
- npm

## Setup on Windows / VS Code

1. Extract this folder and open `GreenMarket_updated` in VS Code.
2. Open a terminal in this folder.
3. Install packages:

   ```powershell
   npm install
   ```

4. Copy `.env.example` to `.env.local`:

   ```powershell
   Copy-Item .env.example .env.local
   ```

5. Generate an application secret:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Put the output in `AUTH_SECRET` in `.env.local`. Keep it private.

6. Fill in your local MySQL settings in `.env.local`. Do not upload `.env.local` or commit it to GitHub.
7. Open MySQL Workbench. If this is a brand-new database, run `sql/schema.sql`.
   If you already created the database using the old GreenMarket schema, back it up, run `sql/migrate-old-greenmarket.sql` first, then run `sql/schema.sql` and `sql/migrate-payment-gateways.sql` once. If you are upgrading the previously generated GreenMarket_updated database, run `sql/migrate-payment-gateways.sql` once. Never run ALTER migrations twice.
8. Start the website:

   ```powershell
   npm run dev
   ```

9. Open `http://localhost:3000`.

## Create the first admin

1. Register a normal account through `/signup`.
2. In MySQL Workbench, select the `greenmarket` database.
3. Replace the email below with the email used for your account and run:

   ```sql
   UPDATE users
   SET primary_role = 'admin'
   WHERE email = 'your-admin-email@example.com';

   INSERT INTO user_roles (user_id, role, status)
   SELECT id, 'admin', 'active'
   FROM users
   WHERE email = 'your-admin-email@example.com'
   ON DUPLICATE KEY UPDATE status = 'active';
   ```

4. Sign out and sign in again. The account now has the Admin dashboard.
5. Never expose the admin account or grant admin from the public signup form.

## Environment variables

- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`: MySQL.
- `AUTH_SECRET`: random secret, at least 32 characters.
- `RESEND_API_KEY`, `FROM_EMAIL`: optional transactional email.
- `OPENAI_API_KEY`, `OPENAI_MODEL`: optional AI assistant.
- `PAYHERE_MERCHANT_COUNTRY=LK`: country of the approved PayHere merchant entity.
- `RAZORPAY_MERCHANT_COUNTRY=IN`: country of the approved Razorpay merchant entity.
- `STRIPE_MERCHANT_COUNTRY`: country of the legal entity that owns the Stripe account; it must be supported by Stripe.
- `IPINFO_TOKEN`: optional IP geolocation fallback. Prefer trusted Vercel/Cloudflare country headers in production. The app stores only the detected country code, not the raw IP address.
- `RAZORPAY_WEBHOOK_SECRET`: webhook signing secret configured in Razorpay Dashboard.
- `PLATFORM_COMMISSION_PERCENT`: marketplace commission percentage (default 10).
- PayHere credentials: sandbox or live Merchant ID + Merchant Secret for an eligible Sri Lankan business.
- Razorpay credentials: Test or Live Key ID + Key Secret for an eligible Indian merchant account.
- Stripe credentials: Test or Live Secret Key + webhook signing secret for a supported merchant country. Stripe does not list Sri Lanka as a supported business-account country.

### Payment gateway routing and testing

- Buyer country is detected from trusted Vercel (`x-vercel-ip-country`), Cloudflare (`cf-ipcountry`) or CloudFront headers. If none is available, `IPINFO_TOKEN` enables a server-side IPInfo fallback using the proxy IP. Localhost commonly returns `XX`; test geolocation on a deployed preview or configured proxy. The detected country is stored on the order for analytics only and is never treated as proof of identity or merchant eligibility.
- If buyer country is LK, PayHere is preferred when configured. If buyer country is IN, Razorpay is preferred when configured. Otherwise Stripe is preferred when a supported Stripe merchant account is configured. The server only offers a gateway whose merchant-country configuration and credentials are eligible.
- **Important marketplace/legal rule:** IP location does not allow a Sri Lankan merchant to use an Indian Razorpay account or a foreign Stripe account. Each gateway account must belong to the legal merchant entity that is actually registered and approved in that country. Supporting multiple merchant countries requires real eligible legal entities/accounts and a compliant marketplace funds-flow/payout model; do not use country spoofing or IP routing to bypass onboarding rules.
- PayHere checkout posts to the sandbox endpoint when `PAYHERE_SANDBOX=true`; the webhook verifies PayHere `md5sig`, merchant ID, order, amount and currency. PayHere notify URLs must be publicly reachable; localhost callbacks will not work. Use a temporary HTTPS tunnel (for example ngrok) for sandbox testing, or deploy a preview URL.
- Razorpay uses the Orders API, Checkout signature verification, a server-side payment fetch requiring `captured`, and a webhook HMAC signature. Configure the webhook URL `/api/payments/webhooks/razorpay` and copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`. Use Razorpay Test Mode keys.
- Stripe uses Checkout Sessions and verifies the raw-body `Stripe-Signature` webhook at `/api/payments/webhooks/stripe`. Configure `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `checkout.session.expired`. Use `sk_test_...` and the endpoint signing secret from Stripe test mode.
- All item names, prices and currencies are reloaded from approved MySQL records. Browser cart prices are not used to charge. Mixed-currency carts are rejected; Razorpay requires INR; PayHere is configured here for LKR/USD; Stripe uses the listing currency supported by the Stripe account.
- Payment webhooks are idempotent. Verified payment changes the order to `paid`, activates course enrolments, creates download entitlements for products with private file keys, and records pending seller earnings less the platform commission. Seller payouts and refunds are not automatically sent by this build.
- Start with gateway sandbox/test accounts. Keep all secret keys server-side and never paste them into ChatGPT or commit `.env.local`.

## Main files changed / added

- `src/lib/auth.ts` — password hashing, signed session token, session lookup.
- `src/lib/db.ts` — MySQL connection pool (server-only).
- `src/lib/roles.ts` — server-side role guard.
- `src/lib/email.ts` — optional async transactional email.
- `src/lib/catalog.ts` — approved database catalogue plus sample products.
- `src/app/api/auth/*` — signup, login, logout and current-user endpoints.
- `src/app/api/seller/*` — seller product/service submission endpoints.
- `src/app/api/admin/*` — admin-only product/service and role review endpoints.
- `src/app/api/payments/options/route.ts` — buyer country detection and eligible configured gateway selection.
- `src/app/api/payments/checkout/route.ts` — server-side order pricing and PayHere/Razorpay/Stripe checkout creation.
- `src/app/api/payments/webhooks/*/route.ts` — signed provider callbacks and order reconciliation.
- `src/app/api/payments/razorpay/verify/route.ts` — Razorpay checkout signature and captured-status verification.
- `src/lib/payments/core.ts` — payment signatures, DB orders, idempotent paid-order fulfilment and seller earnings ledger.
- `src/lib/payment-country.ts` — trusted proxy country headers and optional IPInfo lookup.
- `src/app/api/ai/chat/route.ts` — server-side AI assistant endpoint.
- `src/app/login/`, `src/app/signup/` — animated auth forms.
- `src/app/dashboard/` — role-protected dashboard pages.
- `src/components/AIChatWidget.tsx` — floating AI chat UI.
- `src/components/SellerProductForm.tsx`, `SellerServiceForm.tsx` — seller listing forms.
- `src/components/AdminReviewActions.tsx`, `AdminServiceReviewActions.tsx`, `AdminRoleActions.tsx` — admin review controls.
- `src/app/globals.css` — green glow and animation effects.
- `sql/schema.sql` — MySQL marketplace + LMS schema.

## Before production

Use HTTPS, rotate any credential that has ever been shared, keep `.env.local` private, add a durable rate limiter (Redis or hosting equivalent), configure private file/video storage, verify payment webhooks using the official gateway signing rules, and run security and database migration tests.

## Payment gateway setup (sandbox first)

### PayHere sandbox (Sri Lanka merchant)

1. Create a PayHere Sandbox merchant account: https://sandbox.payhere.lk/merchant/sign-up
2. In the sandbox merchant portal, open **Integrations**, register the domain you are testing from, and copy the sandbox Merchant ID and domain-specific Merchant Secret.
3. Set `PAYHERE_MERCHANT_COUNTRY=LK`, `PAYHERE_SANDBOX=true`, `PAYHERE_MERCHANT_ID`, and `PAYHERE_MERCHANT_SECRET` in `.env.local`.
4. PayHere posts notifications to `https://YOUR-PUBLIC-HOST/api/payments/webhooks/payhere`. PayHere cannot call a localhost notify URL. During local development, run `ngrok http 3000`, put the generated HTTPS URL in `APP_URL`, register that domain with PayHere, and restart Next.js.
5. The server builds the required Checkout form hash. The webhook validates the merchant ID, PayHere MD5 signature, internal order, amount and currency before setting an order to paid.

Official checkout and notification guide: https://support.payhere.lk/api-%26-mobile-sdk/checkout-api

### Razorpay test mode (India merchant)

1. Use an approved Razorpay merchant account and enable **Test Mode** in its Dashboard.
2. Copy the Test Key ID and Test Key Secret into `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`; set `RAZORPAY_MERCHANT_COUNTRY=IN` and `RAZORPAY_SANDBOX=true`.
3. Create a webhook in the Razorpay Dashboard pointing to `https://YOUR-PUBLIC-HOST/api/payments/webhooks/razorpay`. Subscribe to `payment.captured` and `payment.failed` and copy the webhook secret to `RAZORPAY_WEBHOOK_SECRET`.
4. The server creates Razorpay Orders, opens Checkout, verifies the returned HMAC signature using the server-created order ID, fetches the payment from Razorpay and requires `captured`. The webhook signature is separately verified using the raw request body.
5. Razorpay checkout currently requires INR-priced products/services/courses. Set INR on a seller listing before selecting Razorpay; the app does not guess exchange rates.

Official integration guide: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/build-integration/

### Stripe test mode (supported merchant country only)

1. Stripe must approve the legal business entity in a country on its current supported list. Sri Lanka is not currently listed as a Stripe business-account country. A Sri Lankan buyer can still pay a merchant in a supported country; that does not make the Sri Lankan buyer a Stripe merchant.
2. Use a Stripe test-mode secret key (`sk_test_...`) and set `STRIPE_MERCHANT_COUNTRY` to the country of the actual Stripe account. Add `STRIPE_WEBHOOK_SECRET` from the test webhook endpoint.
3. Register `https://YOUR-PUBLIC-HOST/api/payments/webhooks/stripe` and listen for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `checkout.session.expired`.
4. The server creates Stripe Checkout Sessions. It only unlocks the order after a valid raw-body `Stripe-Signature` webhook confirms a paid Checkout Session and the metadata/order amount/currency match.

Official country list: https://stripe.com/global
Official Checkout fulfillment guide: https://docs.stripe.com/payments/checkout/fulfillment

### How country routing works

The checkout page detects buyer country from trusted hosting headers where available. `IPINFO_TOKEN` is an optional fallback when the hosting platform does not provide a country header. On localhost, country detection may return `XX`; use a deployed preview or a trusted tunnel to test it. The buyer country chooses a preferred configured gateway, but it does not grant access to a merchant account in another country. Only credentials belonging to an eligible merchant entity can be used.

**For a Sri Lankan GreenMarket business, begin with PayHere Sandbox.** Razorpay and Stripe are supported in the code for accounts whose legal merchant entities are actually eligible in India or a Stripe-supported country. A multi-country marketplace needs a compliant legal, tax, funds-flow and seller-payout arrangement; these gateway credentials alone do not create one.

### What a successful payment changes

After a verified webhook or Razorpay server verification, the application marks the payment and order as paid, activates paid course enrolments, creates download entitlement records for products that have a private `protected_file_key`, and creates a seller earnings ledger row using `PLATFORM_COMMISSION_PERCENT`. The ledger is an accounting record only; it does not transfer money to sellers. Configure and test provider payouts / marketplace settlement separately before launch.

### Sandbox acceptance checklist

- A successful payment changes the order to `paid` only after signature verification.
- A failed/cancelled payment never unlocks a download or course.
- Replaying the same webhook does not create duplicate earnings or enrolments.
- A changed amount, currency, order reference or invalid signature is rejected.
- Buyer A cannot view Buyer B's order status.
- A service/product/course still pending admin approval cannot be purchased.
- Use test credentials only until all of the above pass on a public HTTPS test deployment.
