-- ============================================================================
-- Kaamigo — Hyperlocal Home-Repair Platform (Adajan, Surat, Gujarat)
-- Supabase / PostgreSQL Schema & Seed Migration
-- ============================================================================

-- 1. TECHNICIANS TABLE
create table if not exists public.technicians (
  id text primary key,
  name text not null,
  phone text not null,
  trade text not null check (trade in ('Electrical', 'Plumbing', 'AC & Appliance')),
  avatar_initials text not null,
  rating numeric(3, 2) not null default 5.00 check (rating >= 0 and rating <= 5),
  completed_jobs integer not null default 0 check (completed_jobs >= 0),
  verified boolean not null default true,
  visiting_fee integer not null default 99 check (visiting_fee >= 0),
  lat double precision not null,
  lng double precision not null,
  distance_km numeric(4, 2) not null check (distance_km >= 0),
  area_name text not null,
  status text not null default 'OFFLINE' check (status in ('AVAILABLE', 'BUSY', 'OFFLINE', 'EXPIRED')),
  availability_expires_at timestamptz null,
  wallet_balance integer not null default 500,
  missed_pings integer not null default 0 check (missed_pings >= 0),
  cancellation_rate numeric(4, 2) not null default 0 check (cancellation_rate >= 0),
  is_demo_live_pro boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_technicians_trade_status
  on public.technicians (trade, status);

-- Partner onboarding (also run just this block on an existing demo database).
alter table public.technicians add column if not exists application jsonb
  check (application is null or (
    jsonb_typeof(application) = 'object' and application ? 'status' and
    (application->>'status') is not null and
    application->>'status' in ('PENDING','VERIFIED','ACTIVE','REJECTED','SUSPENDED') and
    (application->>'status' = 'ACTIVE' or
      (status = 'OFFLINE' and availability_expires_at is null))
  ));
create unique index if not exists idx_technicians_mobile
  on public.technicians (right(regexp_replace(phone, '[^0-9]', '', 'g'), 10));
-- End partner onboarding.

-- 2. BOOKINGS TABLE
create table if not exists public.bookings (
  id text primary key, -- formatted like KM-209
  customer_name text not null,
  customer_address text not null,
  customer_lat double precision not null,
  customer_lng double precision not null,
  trade text not null check (trade in ('Electrical', 'Plumbing', 'AC & Appliance')),
  lane text not null check (lane in ('URGENT', 'SCHEDULED')),
  scheduled_slot text null,
  issue_photo_url text null,
  issue_note text not null default '',
  ai_detected_issue text null,
  ai_confidence numeric(4, 2) null,
  ai_tools_checklist text[] not null default '{}',
  technician_id text null references public.technicians(id) on delete set null,
  status text not null default 'REQUESTED' check (
    status in ('REQUESTED', 'ACCEPTED', 'IN_PROGRESS', 'BILLED', 'COMPLETED', 'CANCELLED')
  ),
  start_otp char(4) not null,
  otp_verified_at timestamptz null,
  platform_fee_customer integer not null default 20,
  platform_fee_tech integer not null default 30,
  wallet_deducted boolean not null default false,
  labor_amount integer not null default 0,
  parts_amount integer not null default 0,
  receipt_photo_url text null,
  hardware_shop_name text null,
  hardware_bill_no text null,
  payment_method text null check (payment_method in ('UPI', 'CASH') or payment_method is null),
  warranty_expires_at timestamptz null,
  customer_rating integer null check (
    (customer_rating >= 1 and customer_rating <= 5) or customer_rating is null
  ),
  customer_review text null,
  created_at timestamptz not null default now()
);

create index if not exists idx_bookings_technician_status
  on public.bookings (technician_id, status);

create index if not exists idx_bookings_created_at
  on public.bookings (created_at desc);

-- 3. WALLET TRANSACTIONS TABLE
create table if not exists public.wallet_transactions (
  id text primary key,
  technician_id text not null references public.technicians(id) on delete cascade,
  booking_id text null references public.bookings(id) on delete set null,
  amount integer not null,
  balance_after integer not null,
  description text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_wallet_tx_technician
  on public.wallet_transactions (technician_id, created_at desc);

-- 4. DEMO SETTINGS TABLE (Singleton row id = 1)
create table if not exists public.demo_settings (
  id integer primary key default 1 check (id = 1),
  demo_speed_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (Open Demo Mode for Tech Expo Live Multi-Device Sync)
-- ============================================================================
alter table public.technicians enable row level security;
alter table public.bookings enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.demo_settings enable row level security;

drop policy if exists "Expo demo public access technicians" on public.technicians;
create policy "Expo demo public access technicians"
  on public.technicians for all using (true) with check (true);

drop policy if exists "Expo demo public access bookings" on public.bookings;
create policy "Expo demo public access bookings"
  on public.bookings for all using (true) with check (true);

drop policy if exists "Expo demo public access wallet_transactions" on public.wallet_transactions;
create policy "Expo demo public access wallet_transactions"
  on public.wallet_transactions for all using (true) with check (true);

drop policy if exists "Expo demo public access demo_settings" on public.demo_settings;
create policy "Expo demo public access demo_settings"
  on public.demo_settings for all using (true) with check (true);

-- Enable Supabase Realtime publications safely
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.technicians;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.bookings;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.wallet_transactions;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.demo_settings;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- ============================================================================
-- INITIAL SEED DATA: Adajan, Surat (Center: 21.1959, 72.7933)
-- ============================================================================
insert into public.demo_settings (id, demo_speed_mode)
values (1, false)
on conflict (id) do update set demo_speed_mode = excluded.demo_speed_mode;

insert into public.technicians (
  id, name, phone, trade, avatar_initials, rating, completed_jobs, verified,
  visiting_fee, lat, lng, distance_km, area_name, status,
  availability_expires_at, wallet_balance, missed_pings, cancellation_rate, is_demo_live_pro
) values
  (
    'tech-ramesh-patel', 'Ramesh Patel', '+91 98251 44210', 'Electrical', 'RP',
    4.9, 142, true, 99, 21.2012, 72.7885, 0.8, 'Honey Park Road, Adajan',
    'AVAILABLE', now() + interval '102 minutes', 500, 0, 1.4, true
  ),
  (
    'tech-imran-shaikh', 'Imran Shaikh', '+91 98794 31820', 'Electrical', 'IS',
    4.8, 89, true, 99, 21.2064, 72.7988, 1.4, 'Anand Mahal Road, Adajan',
    'AVAILABLE', now() + interval '54 minutes', 440, 0, 2.1, false
  ),
  (
    'tech-suresh-verma', 'Suresh Verma', '+91 99042 77512', 'Electrical', 'SV',
    4.5, 61, true, 99, 21.1892, 72.8011, 1.1, 'Gujarat Gas Circle, Adajan',
    'EXPIRED', now() - interval '18 minutes', 320, 2, 4.8, false
  ),
  (
    'tech-mahesh-solanki', 'Mahesh Solanki', '+91 98254 60918', 'Plumbing', 'MS',
    4.9, 118, true, 99, 21.2028, 72.7904, 0.9, 'LP Savani Road, Adajan',
    'AVAILABLE', now() + interval '88 minutes', 610, 0, 0.8, false
  ),
  (
    'tech-deepak-yadav', 'Deepak Yadav', '+91 97273 51209', 'Plumbing', 'DY',
    4.7, 74, true, 89, 21.1865, 72.7782, 1.9, 'Pal Gam, Adajan',
    'AVAILABLE', now() + interval '65 minutes', 380, 1, 2.7, false
  ),
  (
    'tech-farhan-ansari', 'Farhan Ansari', '+91 98981 83450', 'AC & Appliance', 'FA',
    4.9, 165, true, 149, 21.1921, 72.7824, 1.2, 'Star Bazaar, Adajan',
    'AVAILABLE', now() + interval '111 minutes', 720, 0, 1.2, false
  ),
  (
    'tech-kiran-joshi', 'Kiran Joshi', '+91 99250 19473', 'AC & Appliance', 'KJ',
    4.6, 52, true, 149, 21.2134, 72.7851, 2.3, 'Rander Road, Adajan',
    'BUSY', null, 290, 1, 3.5, false
  )
on conflict (id) do update set
  status = excluded.status,
  availability_expires_at = excluded.availability_expires_at,
  wallet_balance = excluded.wallet_balance,
  visiting_fee = excluded.visiting_fee,
  rating = excluded.rating,
  completed_jobs = excluded.completed_jobs,
  is_demo_live_pro = excluded.is_demo_live_pro;

insert into public.wallet_transactions (
  id, technician_id, booking_id, amount, balance_after, description, created_at
) values
  (
    'wtx-seed-001',
    'tech-ramesh-patel',
    null,
    530,
    530,
    'UPI Prepaid Wallet Top-Up (Adajan Partner Hub)',
    now() - interval '2 days'
  ),
  (
    'wtx-seed-002',
    'tech-ramesh-patel',
    null,
    -30,
    500,
    'Flat ₹30 job fee deducted (Start OTP verified) — 0% labor cut',
    now() - interval '4 hours'
  )
on conflict (id) do nothing;
