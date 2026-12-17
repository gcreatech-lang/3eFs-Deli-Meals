create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default '' check (char_length(display_name) <= 100),
  phone text not null default '' check (char_length(phone) <= 40),
  role text not null default 'customer' check (role in ('customer', 'super_admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id text primary key,
  name text not null,
  category text not null check (category in ('burgers', 'sides', 'drinks')),
  description text not null default '',
  price_usd numeric(10, 2) not null check (price_usd >= 0),
  image_url text not null default '',
  is_available boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  order_type text not null check (order_type in ('pickup', 'delivery')),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
  subtotal_usd numeric(10, 2) not null check (subtotal_usd >= 0),
  delivery_fee_usd numeric(10, 2) not null default 0 check (delivery_fee_usd >= 0),
  total_usd numeric(10, 2) not null check (total_usd = subtotal_usd + delivery_fee_usd),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id text references public.menu_items (id) on delete set null,
  item_name text not null,
  quantity integer not null check (quantity between 1 and 10),
  unit_price_usd numeric(10, 2) not null check (unit_price_usd >= 0)
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  email text not null,
  reservation_date date not null,
  requested_time time not null,
  guest_count integer not null check (guest_count > 0),
  notes text not null default '' check (char_length(notes) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'declined', 'cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  menu_item_id text not null references public.menu_items (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, menu_item_id)
);

create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_created_idx on public.orders (status, created_at desc);
create index if not exists reservations_user_created_idx on public.reservations (user_id, created_at desc);
create index if not exists reservations_status_date_idx on public.reservations (status, reservation_date);

insert into public.menu_items (id, name, category, description, price_usd, image_url, sort_order)
values
  ('classic', 'The Classic', 'burgers', 'Beef patty, aged cheddar, all the right things.', 12.50, 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=900&q=80', 1),
  ('hot-honey', 'Hot Honey Chicken', 'burgers', 'Crispy chicken, hot honey, cool slaw.', 13.50, 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?auto=format&fit=crop&w=900&q=80', 2),
  ('fries', 'Golden Hour Fries', 'sides', 'Hot, golden, with our house seasoning.', 5.00, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=900&q=80', 3),
  ('lemonade', 'Pink Lemonade', 'drinks', 'Real lemons, a little blush, lots of ice.', 4.00, 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=80', 4)
on conflict (id) do nothing;

create or replace function public.handle_new_customer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 100)
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute procedure public.handle_new_customer();

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = new.email
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute procedure public.sync_profile_email();

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'super_admin'
  );
$$;

revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reservations enable row level security;
alter table public.favorites enable row level security;

revoke all on table public.profiles, public.menu_items, public.orders,
  public.order_items, public.reservations, public.favorites from anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (display_name, phone) on table public.profiles to authenticated;
grant select on table public.menu_items to anon, authenticated;
grant insert, update, delete on table public.menu_items to authenticated;
grant select on table public.orders, public.order_items to authenticated;
grant update (status) on table public.orders to authenticated;
grant select, insert on table public.reservations to authenticated;
grant update (status) on table public.reservations to authenticated;
grant select, insert, delete on table public.favorites to authenticated;

drop policy if exists "Profiles are visible to their owner or admin" on public.profiles;
create policy "Profiles are visible to their owner or admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_super_admin()));

drop policy if exists "Customers update their own contact details" on public.profiles;
create policy "Customers update their own contact details"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Available menu items are public" on public.menu_items;
create policy "Available menu items are public"
  on public.menu_items for select to anon, authenticated
  using (is_available = true);

drop policy if exists "Admins can view all menu items" on public.menu_items;
create policy "Admins can view all menu items"
  on public.menu_items for select to authenticated
  using ((select public.is_super_admin()));

drop policy if exists "Admins manage menu items" on public.menu_items;
create policy "Admins manage menu items"
  on public.menu_items for all to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Customers and admins view orders" on public.orders;
create policy "Customers and admins view orders"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_super_admin()));

drop policy if exists "Admins update order status" on public.orders;
create policy "Admins update order status"
  on public.orders for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Customers and admins view order items" on public.order_items;
create policy "Customers and admins view order items"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1
      from public.orders
      where public.orders.id = order_items.order_id
        and (
          public.orders.user_id = (select auth.uid())
          or (select public.is_super_admin())
        )
    )
  );

drop policy if exists "Customers and admins view reservations" on public.reservations;
create policy "Customers and admins view reservations"
  on public.reservations for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_super_admin()));

drop policy if exists "Customers create their own reservations" on public.reservations;
create policy "Customers create their own reservations"
  on public.reservations for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');

drop policy if exists "Admins update reservation status" on public.reservations;
create policy "Admins update reservation status"
  on public.reservations for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Customers manage their own favorites" on public.favorites;
create policy "Customers manage their own favorites"
  on public.favorites for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Customers add their own favorites" on public.favorites;
create policy "Customers add their own favorites"
  on public.favorites for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Customers remove their own favorites" on public.favorites;
create policy "Customers remove their own favorites"
  on public.favorites for delete to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.place_order(p_order_type text, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_item jsonb;
  v_menu_item_id text;
  v_quantity integer;
  v_item_name text;
  v_unit_price numeric(10, 2);
  v_subtotal numeric(10, 2) := 0;
  v_delivery_fee numeric(10, 2) := 0;
  v_order_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in is required to save orders to account history.';
  end if;
  if p_order_type is null or p_order_type not in ('pickup', 'delivery') then
    raise exception 'Order type must be pickup or delivery.';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Order items must be provided as a list.';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'An order must contain at least one item.';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'An order cannot contain more than 50 menu lines.';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) as items(value)
  loop
    if jsonb_typeof(v_item) is distinct from 'object'
      or jsonb_typeof(v_item -> 'id') is distinct from 'string'
      or jsonb_typeof(v_item -> 'quantity') is distinct from 'number'
      or (v_item ->> 'quantity') !~ '^[0-9]{1,2}$' then
      raise exception 'Each order item must have a valid item id and whole-number quantity.';
    end if;
    v_menu_item_id := v_item ->> 'id';
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity not between 1 and 10 then
      raise exception 'Each item quantity must be between 1 and 10.';
    end if;
    select name, price_usd into v_item_name, v_unit_price
    from public.menu_items
    where id = v_menu_item_id and is_available = true;
    if not found then
      raise exception 'An item in this order is unavailable.';
    end if;
    v_subtotal := v_subtotal + (v_unit_price * v_quantity);
  end loop;

  if p_order_type = 'delivery' then
    v_delivery_fee := 2.50;
  end if;

  insert into public.orders (user_id, order_type, subtotal_usd, delivery_fee_usd, total_usd)
  values (v_user_id, p_order_type, v_subtotal, v_delivery_fee, v_subtotal + v_delivery_fee)
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) as items(value)
  loop
    v_menu_item_id := v_item ->> 'id';
    v_quantity := (v_item ->> 'quantity')::integer;
    select name, price_usd into v_item_name, v_unit_price
    from public.menu_items
    where id = v_menu_item_id and is_available = true;
    insert into public.order_items (order_id, menu_item_id, item_name, quantity, unit_price_usd)
    values (v_order_id, v_menu_item_id, v_item_name, v_quantity, v_unit_price);
  end loop;

  return v_order_id;
end;
$$;

revoke all on function public.place_order(text, jsonb) from public, anon;
grant execute on function public.place_order(text, jsonb) to authenticated;

-- Bootstrap only after the intended administrator has signed up as a customer.
-- Run in the Supabase SQL Editor, replacing the email with the verified account:
-- update public.profiles as p
-- set role = 'super_admin'
-- from auth.users as u
-- where p.id = u.id
--   and lower(u.email) = lower('ADMIN_EMAIL_HERE')
--   and p.role = 'customer';
