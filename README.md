# Kaamigo — Hyperlocal Home-Repair PWA (Adajan, Surat)

**Kaamigo** is a mobile-first hyperlocal home-repair web application engineered for Tier 2 & Tier 3 Indian cities (demo micro-zone: **Adajan, Surat, Gujarat — `21.1959, 72.7933`**).

Built for live **Tech Expo 2027** multi-device demonstrations with zero login walls:
- **Customer App (`/customer`)** — Visual issue photo capture + Gemini 2.5 Flash AI Photo Helper, 1–3 km Leaflet neighborhood map, Ghost-Availability Auto-Off shortlist, Start-OTP live tracker, receipt-backed honest digital bills, and 15-Day Free Rework Warranty Shield.
- **Technician Partner App (`/partner`)** — High-contrast outdoor Dark UI logged in as **Ramesh Patel** (`Electrical`), 2-hour/30-second self-expiring check-in timer, prepaid wallet ledger (`₹30` flat Start-OTP fee · `0%` commission on labor & parts), live incoming pings, and parts receipt billing.
- **Tech Expo Command Center (`/admin`)** — Widescreen booth dashboard with live unit economics (`₹50/job` split into `₹30 Pro + ₹20 Customer`), 2h vs 30s Demo Speed switch, `Trigger Ghost Expiry Now (00:05)`, `Reset Entire Demo`, live technician trust ranking, wallet/invoice feeds, and a scannable Judge Quick-Join QR code for `/customer`.

---

## Quick Start (Local Multi-Tab Demo)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Even without configuring any environment variables, Kaamigo runs immediately with:
- **`localStorage` + `BroadcastChannel` real-time multi-tab sync** across `/customer`, `/partner`, and `/admin`
- **Zero-failure AI Photo Helper fallback** with realistic 1.2s scanning and 3 one-tap Expo sample photos

---

## Technician onboarding (demo)

1. Open `/partner/join` and submit a test profile. Use fictional details and a sample image. The demo shares its data and admin controls with other participants. The payout field records a preference only. Never enter bank or ID details.
2. In another tab, open `/admin#applications`. Confirm the in-person identity check, choose **Verify identity**, then **Approve & activate**. Rejection requires a reason and lets the applicant edit and resubmit.
3. Return to `/partner`. An active partner starts offline with ₹0. Use the simulated wallet recharge and go online to appear in customer searches. Service areas use approximate demo coordinates.
4. Use **Reviewed applications** to suspend or reactivate a partner. Resolve open jobs before suspension. Resetting the demo preserves applications and clears demo earnings, balances and jobs.

The browser remembers which profiles you submitted. Select a profile or the original demo partner at `/partner/join`. Profile selection and manual review are for demonstration until account ownership and admin permissions are implemented.

For an existing Supabase demo, run only the **Partner onboarding** block near the top of [schema.sql](supabase/schema.sql) before testing. It adds application details and a unique mobile index. Existing duplicate mobile numbers must be reconciled before creating that index. A new database can use the full schema.

## Service location and dispatch

Choose **Set location** on the customer home screen or select an address when describing a repair. Use GPS, search for a Surat landmark, or tap the map. Add the flat and street details before confirming. The pin controls matching. Home and Work shortcuts stay in the browser. The partner dashboard has **Set work location** for a one-time GPS or map update. It starts from the registered service area. No background tracking is used.

Both pins must be within 3 km of Adajan centre and within 3 km of each other. Distances are straight-line estimates. When a customer sends a request, the selected partner has 60 seconds to accept. A decline, missed deadline or loss of availability moves the request to the nearest untried eligible partner with the same trade and no higher visiting fee. If nobody qualifies, the request closes without a charge. One open job reserves a partner, including a scheduled booking. Future slots use Surat time.

The booking browser keeps the start PIN and displays it after acceptance. Use the same browser for booking history. Clear or finish old demonstration requests before migration because their old PINs cannot start new jobs. Until authentication and restricted database policies are implemented, use sample locations and data only.

- **Local demo** runs on localhost or HTTPS with Web Locks and browser storage. The Next.js server issues and verifies PINs. Set a stable `BOOKING_PIN_SECRET` to keep PINs valid across server restarts. Without it or `AUTH_SECRET`, local demo PINs last for the current server process.
- **Supabase demo** requires [schema.sql](supabase/schema.sql) followed by [dispatch.sql](supabase/dispatch.sql). Existing installations with onboarding already applied only need the second file. Resolve overlapping open jobs before creating the unique reservation index. Set server-only `SUPABASE_SERVICE_ROLE_KEY` and `BOOKING_PIN_SECRET` in addition to the public Supabase settings. Vercel requires a stable PIN secret or `AUTH_SECRET`. Keep server keys out of browser code.
- **Offer timeouts** run while a Kaamigo tab is visible and catch up when it reopens. To handle unattended Supabase offers, set `CRON_SECRET` and schedule an HTTPS GET to `/api/dispatch` with `Authorization: Bearer <CRON_SECRET>`. Each call handles up to 25 expired offers. Background processing can lag by the scheduler interval. An expired offer cannot be accepted.

## Environment Variables

Copy `.env.local.example` to `.env.local` (or set in Vercel Project Settings):

```bash
# Google Sign Up & Login (Direct Google OAuth 2.0 + PKCE)
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
AUTH_SECRET=replace-with-a-32-char-random-secret

# Optional: Required for real multi-device sync across two phones + one laptop
# (Also supports Supabase Google / Email Auth if preferred over direct Google OAuth)
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

# Optional: Enables live Gemini 2.5 Flash multimodal photo diagnosis in /api/analyze-photo
# (Falls back seamlessly to deterministic Expo presets if omitted or offline)
GEMINI_API_KEY=your-gemini-api-key
```

> **Google OAuth Setup (2 Minutes):**
> 1. Open Google Cloud Console → **APIs & Services → Credentials → Create Credentials → OAuth client ID (Web application)**.
> 2. Add Authorized Redirect URIs:
>    - `http://localhost:3000/api/auth/google/callback`
>    - `https://<your-vercel-domain>.vercel.app/api/auth/google/callback`
> 3. Paste `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a random `AUTH_SECRET` into `.env.local` (and Vercel Project Settings → Environment Variables).

> **Supabase Setup (1 Minute):** Paste [supabase/schema.sql](./supabase/schema.sql) into the Supabase SQL Editor and click **Run**. This creates `technicians`, `bookings`, `wallet_transactions`, and `demo_settings`, enables Supabase Realtime publications, and seeds all 7 Adajan, Surat technicians.

---

## 3-Step Vercel Deployment (2 Phones + 1 Laptop Booth Setup)

1. **Push & Import to Vercel**
   Push this repository to GitHub/GitLab/Bitbucket, open [vercel.com/new](https://vercel.com/new), and import the `kaamigo` project (Next.js App Router is auto-detected).

2. **Add Environment Variables**
   In **Project Settings → Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY` *(optional)*
   Then run [supabase/schema.sql](./supabase/schema.sql) once in your Supabase project so all 3 devices share live Postgres Realtime state.

3. **Deploy & Launch at the Tech Expo Booth**
   Click **Deploy** to get your live HTTPS URL (e.g., `https://kaamigo.vercel.app`):
   - **Booth Laptop:** Open `/admin` — displays live revenue, fleet ranking, 1-click Reset, and the auto-generated **Judge Quick-Join QR Code** pointing to `/customer`.
   - **Partner Phone (Ramesh Patel):** Open `/partner` and tap **Add to Home Screen** (`manifest.json` standalone PWA).
   - **Customer Phone (or Any Judge's Phone):** Scan the `/admin` QR code to open `/customer` live!

## Notifications and communication

Open the bell on the customer or partner screen. Each inbox follows the booking history and retains its own read position on this browser. Customers can call their assigned technician. Before the start PIN is entered, each side can send each preset once. A warranty claim creates one request in the original technician’s inbox. It does not schedule a visit. Payment updates reflect what the customer recorded.

- **Local demo** uses browser storage across tabs on the same origin. Choose **Turn on** in the bell to allow device alerts while that tab stays open in the background. Permission is optional. Use localhost or HTTPS. Old bookings have no event history until their next update.
- **Supabase** requires the latest [dispatch migration](supabase/dispatch.sql), including on installations with the earlier booking engine. Reapply it before deploying this version. Do not rerun the seed on an existing database.
- **Closed-tab Web Push** also requires [notifications.sql](supabase/notifications.sql). Generate a VAPID pair once with `npx web-push generate-vapid-keys`. Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, server-only `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (a monitored `mailto:` address). Keep the same pair across deploys. Rebuild and enable alerts separately for each role. Turning off alerts removes that role’s registration without disabling the other role.
- **Reminders and retries** use the existing protected GET `/api/dispatch` scheduler. Run it every minute to process pending offers and reminders while users are away. Visit reminders start 30 minutes before the scheduled time. Warranty reminders run during the final day unless rework has been requested. Browser and operating system settings affect delivery.
- **Before public launch** replace the existing open demo database policies and bind partner selection, subscriptions and booking commands to authenticated accounts. This build uses the booking browser and selected demo partner for routing. These are not identity checks. Keep push testing on trusted devices.

Run `node --experimental-strip-types --test tests/notifications.test.mjs` on Node 22.6+ to check role filtering, reassignment, expiry, reminder timing and the device payload.

## Admin operations and customer support

Open `/admin` to review support cases, monitor bookings, search customers, manage partner applications, review reported technicians and reconcile platform fees. The previous exhibition dashboard is under **Demo tools**. Use sample records while authentication and private database policies are pending.

- Customers can open **Help with this booking** from the booking tracker or booking history. Each booking accepts one case per category. Existing rework requests appear automatically. An admin response updates the customer’s booking and inbox. Resolving a case does not schedule a visit or send money.
- Reassignment releases the current technician and opens a new offer. The replacement must be available, in range, qualified, not previously attempted and within the original visiting fee. Work cannot be reassigned after PIN verification.
- Customer records group bookings from one browser. Legacy bookings without a browser identifier stay separate. The grouping is for demo operations only.
- Settings apply to new bookings. The service area covers a radius of 1, 2 or 3 km around Adajan. The maximum travel distance remains 3 km. Each booking stores its original fees and area.
- Finance separates expected fees, simulated wallet debits, manually recorded customer fee collections and external customer fee refunds. Enter a non-sensitive receipt reference only after checking the payment externally. A partner fee reversal credits the demo wallet once and adds a matching ledger entry. Payment gateway integration is pending.

The local demo works across tabs with no credentials. For an isolated Supabase demo, reapply [dispatch.sql](supabase/dispatch.sql) before updating the app. The server flag `KAAMIGO_DEMO_ADMIN=true` enables shared reassignment, case replies, fee reconciliation and settings changes for everyone on that demo. Leave it off on public deployments. Existing demo database policies and onboarding tools still allow public changes. Access controls are required before handling real data.

Run `node --experimental-strip-types --test tests/*.test.mjs` for support, financial and notification regression checks.
