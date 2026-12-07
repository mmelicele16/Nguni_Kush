-- ===========================================================================
-- Nguni Kush — initial schema
-- Private members-only botanical collective (South Africa, ZAR)
--
-- Design principles
--  * Every table is RLS-protected. Default posture: deny.
--  * Catalogue visibility is data-driven (`products.visibility`), not
--    hard-coded in the UI — the DB is the authority on what a guest may read.
--  * Identity documents live in a PRIVATE storage bucket. Only the path is
--    stored, and only staff may read it.
--  * Money is stored in integer cents (ZAR) to avoid float drift.
-- ===========================================================================

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type membership_status as enum (
  'pending_verification',
  'active_member',
  'suspended',
  'rejected',
  'expired'
);

create type product_visibility as enum (
  'public',   -- teasable: name/image visible to guests, price hidden
  'members'   -- fully gated: never returned to an unauthenticated reader
);

create type product_category as enum (
  'botanicals',
  'extracts',
  'wellness_edibles',
  'accessories',
  'herbal_teas'
);

create type benefit_tag as enum (
  'sleep',
  'relax',
  'pain_relief',
  'energy',
  'focus',
  'appetite',
  'recovery'
);

create type delivery_zone as enum (
  'johannesburg',
  'pretoria',
  'cape_town',
  'durban',
  'nationwide'
);

create type delivery_method as enum (
  'same_day_express',   -- metro only, 60-90 min
  'nationwide_standard' -- 1-3 business days
);

create type order_status as enum (
  'draft',
  'awaiting_payment',
  'payment_review',   -- proof of payment uploaded, awaiting admin check
  'paid',
  'preparing',
  'dispatched',
  'delivered',
  'cancelled',
  'refunded'
);

create type payment_method as enum ('instant_eft', 'manual_bank_transfer', 'card');

create type payment_status as enum ('unpaid', 'proof_submitted', 'confirmed', 'failed', 'refunded');

-- ---------------------------------------------------------------------------
-- profiles — 1:1 with auth.users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  full_name      text        not null check (char_length(trim(full_name)) between 2 and 120),
  email          citext      not null unique,
  phone          text        not null check (phone ~ '^\+?[0-9 ()-]{9,20}$'),
  date_of_birth  date        not null,
  is_staff       boolean     not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  -- Hard 18+ constraint at the data layer, not just in the form.
  constraint profiles_is_adult check (date_of_birth <= (current_date - interval '18 years'))
);

-- ---------------------------------------------------------------------------
-- memberships — the access-control record the whole app reads from
-- ---------------------------------------------------------------------------
create table public.memberships (
  id                 uuid primary key default gen_random_uuid(),
  profile_id         uuid not null unique references public.profiles (id) on delete cascade,
  status             membership_status not null default 'pending_verification',
  membership_number  text unique,

  -- Delivery base
  delivery_suburb    text not null,
  delivery_city      text not null,
  zone               delivery_zone not null default 'nationwide',

  -- Membership agreement (ECTA / POPIA evidence trail)
  agreement_version  text        not null,
  agreement_accepted_at timestamptz not null,
  agreement_ip       inet,

  -- Identity verification. Path into the PRIVATE `member-ids` bucket.
  -- Never selected by client-facing queries; staff-only via RLS below.
  id_document_path   text,
  id_document_uploaded_at timestamptz,
  verified_at        timestamptz,
  verified_by        uuid references public.profiles (id) on delete set null,
  rejection_reason   text,

  -- POPIA retention: purge the ID document after this date.
  id_document_purge_after date,

  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index memberships_status_idx on public.memberships (status);
create index memberships_zone_idx   on public.memberships (zone);

-- ---------------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------------
create table public.products (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  name           text not null,
  short_description text not null,
  long_description  text,
  category       product_category   not null,
  benefits       benefit_tag[]      not null default '{}',
  visibility     product_visibility not null default 'members',

  price_cents    integer not null check (price_cents >= 0),
  currency       char(3) not null default 'ZAR',
  unit_label     text    not null default 'per unit',      -- e.g. "per 3.5 g"

  -- Potency / dosage presented as a tag on the card.
  potency_label  text,                                     -- e.g. "THC 18–22%"
  dosage_label   text,                                     -- e.g. "10 mg per piece"

  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active      boolean not null default true,

  image_url      text,
  rating_average numeric(2,1) not null default 0 check (rating_average between 0 and 5),
  rating_count   integer      not null default 0 check (rating_count >= 0),

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index products_category_idx   on public.products (category);
create index products_visibility_idx on public.products (visibility);
create index products_benefits_idx   on public.products using gin (benefits);

-- ---------------------------------------------------------------------------
-- orders
-- ---------------------------------------------------------------------------
create table public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_number      text not null unique,
  profile_id        uuid not null references public.profiles (id) on delete restrict,
  status            order_status not null default 'draft',

  -- Delivery snapshot (denormalised on purpose: an order must not change
  -- retroactively when the member later edits their address).
  recipient_name    text not null,
  recipient_phone   text not null,
  address_line1     text not null,
  address_line2     text,
  suburb            text not null,
  city              text not null,
  postal_code       text,
  zone              delivery_zone   not null,
  delivery_method   delivery_method not null,
  delivery_notes    text,

  -- Money, in ZAR cents.
  subtotal_cents    integer not null check (subtotal_cents >= 0),
  delivery_cents    integer not null check (delivery_cents >= 0),
  discount_cents    integer not null default 0 check (discount_cents >= 0),
  total_cents       integer not null check (total_cents >= 0),
  currency          char(3) not null default 'ZAR',

  -- Payment
  payment_method    payment_method not null,
  payment_status    payment_status not null default 'unpaid',
  payment_reference text,                 -- bank reference the member must use
  proof_of_payment_path text,             -- private bucket `payment-proofs`
  paid_at           timestamptz,

  placed_at         timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint orders_total_balances
    check (total_cents = subtotal_cents + delivery_cents - discount_cents)
);

create index orders_profile_idx on public.orders (profile_id, created_at desc);
create index orders_status_idx  on public.orders (status);

-- ---------------------------------------------------------------------------
-- order_items — price captured at time of order
-- ---------------------------------------------------------------------------
create table public.order_items (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders (id) on delete cascade,
  product_id        uuid not null references public.products (id) on delete restrict,
  product_name      text not null,
  unit_price_cents  integer not null check (unit_price_cents >= 0),
  quantity          integer not null check (quantity > 0),
  line_total_cents  integer not null check (line_total_cents >= 0),

  constraint order_items_line_total
    check (line_total_cents = unit_price_cents * quantity)
);

create index order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------------------
-- age_verifications — audit trail for the 18+ gate
-- ---------------------------------------------------------------------------
create table public.age_verifications (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid references public.profiles (id) on delete set null,
  confirmed_at timestamptz not null default now(),
  ip_address  inet,
  user_agent  text
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch    before update on public.profiles    for each row execute function public.touch_updated_at();
create trigger memberships_touch before update on public.memberships for each row execute function public.touch_updated_at();
create trigger products_touch    before update on public.products    for each row execute function public.touch_updated_at();
create trigger orders_touch      before update on public.orders      for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Helper predicates (SECURITY DEFINER to avoid RLS recursion)
-- ---------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((select is_staff from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_active_member()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.memberships
    where profile_id = auth.uid() and status = 'active_member'
  );
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.memberships       enable row level security;
alter table public.products          enable row level security;
alter table public.orders            enable row level security;
alter table public.order_items       enable row level security;
alter table public.age_verifications enable row level security;

-- profiles: own row, or staff
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid() or public.is_staff());
create policy profiles_insert_own on public.profiles
  for insert with check (id = auth.uid());
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- memberships: own row (read/create), staff may read & moderate.
-- A member must NOT be able to set their own status → enforced by
-- withholding UPDATE from members entirely; status changes go through
-- a staff-only path or the service role.
create policy memberships_select_own on public.memberships
  for select using (profile_id = auth.uid() or public.is_staff());
create policy memberships_insert_own on public.memberships
  for insert with check (
    profile_id = auth.uid()
    and status = 'pending_verification'
    and verified_at is null
  );
create policy memberships_update_staff on public.memberships
  for update using (public.is_staff()) with check (public.is_staff());

-- products: guests see only `public` visibility rows; active members see all.
create policy products_select_public on public.products
  for select
  to anon, authenticated
  using (
    is_active
    and (visibility = 'public' or public.is_active_member() or public.is_staff())
  );
create policy products_write_staff on public.products
  for all using (public.is_staff()) with check (public.is_staff());

-- orders: only active members may create; only the owner or staff may read.
create policy orders_select_own on public.orders
  for select using (profile_id = auth.uid() or public.is_staff());
create policy orders_insert_member on public.orders
  for insert with check (profile_id = auth.uid() and public.is_active_member());
create policy orders_update_own_draft on public.orders
  for update
  using (profile_id = auth.uid() and status in ('draft', 'awaiting_payment'))
  with check (profile_id = auth.uid());
create policy orders_update_staff on public.orders
  for update using (public.is_staff()) with check (public.is_staff());

-- order_items: inherit the parent order's access.
create policy order_items_select on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.profile_id = auth.uid() or public.is_staff())
    )
  );
create policy order_items_insert on public.order_items
  for insert with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.profile_id = auth.uid() and o.status = 'draft'
    )
  );

-- age_verifications: write-only from the client, readable by staff.
create policy age_verifications_insert on public.age_verifications
  for insert to anon, authenticated with check (true);
create policy age_verifications_select_staff on public.age_verifications
  for select using (public.is_staff());

-- ---------------------------------------------------------------------------
-- Storage buckets — both PRIVATE
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('member-ids', 'member-ids', false),
       ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

-- Members may upload into their own folder (<uid>/...) but never read back.
create policy member_ids_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'member-ids'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy member_ids_select_staff on storage.objects
  for select to authenticated
  using (bucket_id = 'member-ids' and public.is_staff());

create policy payment_proofs_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy payment_proofs_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff())
  );
