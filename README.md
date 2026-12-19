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
