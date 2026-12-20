-- Mana Rythu Fresh — Production Supabase (PostgreSQL) Schema
-- Run this first in your Supabase SQL Editor, then run supabase/seed.sql

create extension if not exists "pgcrypto";

-- 1. User Profiles & Roles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin', 'delivery')),
  created_at timestamptz not null default now()
);

-- 2. Categories
create table if not exists public.categories (
  id text primary key,
  name_en text not null,
  name_te text not null default '',
  emoji text not null default '🥬',
  sort_order int not null default 0,
  is_active boolean not null default true
);

-- 3. Products
create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  category_id text not null references public.categories(id) on delete restrict,
  name_en text not null,
  name_te text not null default '',
  emoji text not null default '🥬',
  bg_tint text not null default '#f0fdf4',
  image_url text,
  tag text,
  description text,
  origin text,
  is_available boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Product Variants (250g, 500g, 1kg, 1 Bunch, etc.)
create table if not exists public.product_variants (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references public.products(id) on delete cascade,
  unit_label text not null,
  weight_grams int not null default 0,
  price_inr numeric(10, 2) not null check (price_inr >= 0),
  mrp_inr numeric(10, 2) not null check (mrp_inr >= 0),
  in_stock boolean not null default true
);

-- 5. Coupons / Offers
create table if not exists public.coupons (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  title text not null,
  type text not null check (type in ('flat', 'free_delivery')),
  value numeric(10, 2) not null default 0 check (value >= 0),
  min_order numeric(10, 2) not null default 0 check (min_order >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 6. Store Settings (single row id = 1)
create table if not exists public.store_settings (
  id int primary key check (id = 1),
  store_name_en text not null default 'Mana Rythu Fresh',
  store_name_te text not null default 'మన రైతు ఫ్రెష్',
  tagline text not null default 'Farm-fresh daily vegetables from Karimnagar Rythu Bazar straight to your home.',
  is_store_open boolean not null default true,
  cutoff_notice text not null default 'Order before 7:30 PM for tomorrow morning fresh delivery',
  min_order_amount numeric(10, 2) not null default 100,
  free_delivery_above numeric(10, 2) not null default 249,
  delivery_fee numeric(10, 2) not null default 20,
  upi_id text not null default '9553005205@ptyes',
  upi_payee_name text not null default 'Mana Rythu Fresh',
  whatsapp_number text not null default '918179747248',
  serviceable_areas jsonb not null default '["Mankammathota","Bhagathnagar","Kothirampur","Vavilalapally","Chintal","Kisan Nagar","Citizen Colony","Razvi Chaman","Sai Nagar","Adarsh Nagar","Mukarampura","Sapthagiri Colony","Ganesh Nagar","Srinagar Colony","Christian Colony","Vidyanagar","Jyothinagar","Ramnagar","Subhashnagar","Housing Board Colony","Collectorate Road","Kaman Road","Tower Circle","Alugunur","Bommakal","Rekurthi"]'::jsonb,
  serviceable_pincodes jsonb not null default '["505001","505002","505215","505481"]'::jsonb,
  delivery_slots jsonb not null default '["Tomorrow Morning (6:00 – 9:00 AM)","Today Evening (5:00 – 8:00 PM)"]'::jsonb,
  delivery_agents jsonb not null default '[{"id":"ag-imad","name":"Imad","phone":"7207507024"}]'::jsonb
);

-- 7. Orders (with snapshots so historical bills never change when mandi prices change)
create sequence if not exists public.order_number_seq start 1042;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('KNR-' || nextval('public.order_number_seq')),
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  delivery_agent text,
  status text not null default 'pending' check (
    status in ('pending','confirmed','packed','out_for_delivery','delivered','cancelled')
  ),
  payment_method text not null check (payment_method in ('cod','upi_manual','razorpay')),
  payment_status text not null default 'unpaid' check (
    payment_status in ('unpaid','pending_verify','paid')
  ),
  upi_ref text,
  delivery_slot text not null,
  address_snapshot jsonb not null,
  subtotal numeric(10, 2) not null,
  discount_amount numeric(10, 2) not null default 0,
  coupon_code text,
  delivery_fee numeric(10, 2) not null,
  total_amount numeric(10, 2) not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_status_created on public.orders(status, created_at desc);
create index if not exists idx_products_category on public.products(category_id);

-- 8. Order Items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text references public.products(id) on delete set null,
  variant_id text references public.product_variants(id) on delete set null,
  product_name_snapshot text not null,
  product_name_te_snapshot text not null default '',
  emoji_snapshot text not null default '🥬',
  unit_label_snapshot text not null,
  unit_price_snapshot numeric(10, 2) not null,
  quantity int not null check (quantity > 0),
  line_total numeric(10, 2) not null
);

-- 9. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.coupons enable row level security;
alter table public.store_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role in ('admin', 'delivery')
  );
$$;

-- Public storefront read access
create policy "Public read categories" on public.categories for select using (true);
create policy "Public read products" on public.products for select using (true);
create policy "Public read variants" on public.product_variants for select using (true);
create policy "Public read coupons" on public.coupons for select using (true);
create policy "Public read settings" on public.store_settings for select using (true);

-- Users read own profile (required for staff role login)
create policy "Users read own profile" on public.profiles for select using (auth.uid() = id);

-- Admin full write access
create policy "Admin manage categories" on public.categories for all using (public.is_admin());
create policy "Admin manage products" on public.products for all using (public.is_admin());
create policy "Admin manage variants" on public.product_variants for all using (public.is_admin());
create policy "Admin manage coupons" on public.coupons for all using (public.is_admin());
create policy "Admin manage settings" on public.store_settings for all using (public.is_admin());
create policy "Admin manage orders" on public.orders for all using (public.is_admin());

-- Staff read & update orders
create policy "Staff read orders" on public.orders for select using (public.is_staff());
create policy "Staff update delivery status" on public.orders for update using (public.is_staff());
create policy "Staff read order items" on public.order_items for select using (public.is_staff());

-- Safe guest order lookup (requires BOTH exact order number + matching 10-digit phone)
create or replace function public.lookup_order(p_order_number text, p_phone text)
returns jsonb
language sql
security definer
stable
as $$
  select jsonb_build_object(
    'id', o.id,
    'order_number', o.order_number,
    'customer_name', o.customer_name,
    'customer_phone', o.customer_phone,
    'delivery_agent', o.delivery_agent,
    'status', o.status,
    'payment_method', o.payment_method,
    'payment_status', o.payment_status,
    'upi_ref', o.upi_ref,
    'delivery_slot', o.delivery_slot,
    'address_snapshot', o.address_snapshot,
    'subtotal', o.subtotal,
    'discount_amount', o.discount_amount,
    'coupon_code', o.coupon_code,
    'delivery_fee', o.delivery_fee,
    'total_amount', o.total_amount,
    'notes', o.notes,
    'created_at', o.created_at,
    'updated_at', o.updated_at,
    'items', coalesce((select jsonb_agg(to_jsonb(oi)) from public.order_items oi where oi.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o
  where upper(o.order_number) = upper(trim(p_order_number))
    and right(regexp_replace(o.customer_phone, '\D', '', 'g'), 10) = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
  limit 1;
$$;

-- 10. Atomic Server-Side Order Placement RPC (validates prices + coupons server-side!)
create or replace function public.place_order(
  p_customer_name text,
  p_customer_phone text,
  p_address_snapshot jsonb,
  p_delivery_slot text,
  p_payment_method text,
  p_upi_ref text default null,
  p_notes text default null,
  p_coupon_code text default null,
  p_items jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_settings public.store_settings%rowtype;
  v_order public.orders%rowtype;
  v_coupon public.coupons%rowtype;
  v_item jsonb;
  v_variant public.product_variants%rowtype;
  v_product public.products%rowtype;
  v_qty int;
  v_subtotal numeric(10, 2) := 0;
  v_discount numeric(10, 2) := 0;
  v_free_delivery_coupon boolean := false;
  v_applied_code text := null;
  v_delivery_fee numeric(10, 2) := 0;
begin
  select * into v_settings from public.store_settings where id = 1;
  if not found then
    raise exception 'Store settings not configured';
  end if;
  if not v_settings.is_store_open then
    raise exception 'Store is currently closed';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty <= 0 then
      raise exception 'Invalid quantity';
    end if;

    select * into v_variant
    from public.product_variants
    where id = v_item->>'variant_id' and in_stock = true;

    if not found then
      raise exception 'One of the selected items is out of stock';
    end if;

    v_subtotal := v_subtotal + (v_variant.price_inr * v_qty);
  end loop;

  if v_subtotal < v_settings.min_order_amount then
    raise exception 'Minimum order amount is %', v_settings.min_order_amount;
  end if;

  -- Server-side coupon validation
  if p_coupon_code is not null and trim(p_coupon_code) <> '' then
    select * into v_coupon
    from public.coupons
    where upper(code) = upper(trim(p_coupon_code)) and is_active = true;

    if found and v_subtotal >= v_coupon.min_order then
      v_applied_code := v_coupon.code;
      if v_coupon.type = 'free_delivery' then
        v_free_delivery_coupon := true;
      else
        v_discount := least(v_coupon.value, v_subtotal);
      end if;
    end if;
  end if;

  v_delivery_fee := case
    when v_free_delivery_coupon or v_subtotal >= v_settings.free_delivery_above then 0
    else v_settings.delivery_fee
  end;

  insert into public.orders (
    user_id, customer_name, customer_phone, payment_method, payment_status,
    upi_ref, delivery_slot, address_snapshot, subtotal, discount_amount,
    coupon_code, delivery_fee, total_amount, notes
  ) values (
    auth.uid(),
    p_customer_name,
    p_customer_phone,
    p_payment_method,
    case when p_payment_method = 'upi_manual' then 'pending_verify' else 'unpaid' end,
    p_upi_ref,
    p_delivery_slot,
    p_address_snapshot,
    v_subtotal,
    v_discount,
    v_applied_code,
    v_delivery_fee,
    greatest(0, v_subtotal - v_discount + v_delivery_fee),
    p_notes
  )
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    select * into v_variant from public.product_variants where id = v_item->>'variant_id';
    select * into v_product from public.products where id = v_variant.product_id;

    insert into public.order_items (
      order_id, product_id, variant_id,
      product_name_snapshot, product_name_te_snapshot, emoji_snapshot,
      unit_label_snapshot, unit_price_snapshot, quantity, line_total
    ) values (
      v_order.id, v_product.id, v_variant.id,
      v_product.name_en, v_product.name_te, v_product.emoji,
      v_variant.unit_label, v_variant.price_inr, v_qty, v_variant.price_inr * v_qty
    );
  end loop;

  return to_jsonb(v_order);
end;
$$;

-- Explicit table & function grants for Supabase anon/authenticated roles (RLS still enforces row access!)
grant usage on schema public to anon, authenticated;
grant select on public.categories, public.products, public.product_variants, public.coupons, public.store_settings to anon, authenticated;
grant select, insert, update, delete on public.categories, public.products, public.product_variants, public.coupons, public.store_settings, public.orders, public.order_items to authenticated;
grant select on public.profiles to authenticated;
grant execute on function public.place_order(text, text, jsonb, text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.lookup_order(text, text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_staff() to authenticated;

-- Enable Realtime on orders for instant Admin alerts
do $$
begin
  alter publication supabase_realtime add table public.orders;
exception
  when duplicate_object then null;
end $$;
