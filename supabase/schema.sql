-- Mulanga database. Run the whole file in Supabase (SQL Editor, or `npx supabase db query -f supabase/schema.sql`).
-- Safe to run again, and it upgrades databases set up with earlier versions of this file.
--
-- Security model
--   * Every table has row level security. Visitors who are not signed in reach nothing.
--   * Privileged functions live in the "private" schema, which the API does not expose.
--     The public functions are thin wrappers that run with the caller's own rights.
--   * Live updates use private Realtime channels ("couple:<id>") that only the two partners may join.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ===== Her own things (closet, dreams, settings), synced between her devices =====
create table if not exists public.records (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id        text not null,
  data      jsonb,
  updated   bigint not null,                      -- when she changed it, from her device
  deleted   boolean not null default false,
  synced_at timestamptz not null default now(),   -- when the server received it
  primary key (user_id, id)
);
create index if not exists records_sync on public.records (user_id, synced_at);
alter table public.records drop constraint if exists records_limits;
alter table public.records add constraint records_limits
  check (length(id) <= 200 and (data is null or pg_column_size(data) <= 262144)) not valid;

-- Stamp server time, and never let an older change overwrite a newer one.
create or replace function private.records_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated < old.updated then
    return null;
  end if;
  new.synced_at := now();
  return new;
end $$;
drop trigger if exists records_guard on public.records;
create trigger records_guard before insert or update on public.records
  for each row execute function private.records_guard();
drop function if exists public.records_guard();

alter table public.records enable row level security;
drop policy if exists "own records" on public.records;
create policy "own records" on public.records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.records from anon;
grant select, insert, update, delete on public.records to authenticated;

-- Private photo storage, one folder per user.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "own photos" on storage.objects;
create policy "own photos" on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== Us: two people sharing one covenant =====
create table if not exists public.couples (
  id             uuid primary key default gen_random_uuid(),
  partner_a      uuid not null references auth.users (id) on delete cascade,
  partner_b      uuid references auth.users (id) on delete cascade,
  invite_code    text unique,
  invite_expires timestamptz,
  created_at     timestamptz not null default now()
);
create unique index if not exists couples_partner_a on public.couples (partner_a);
create unique index if not exists couples_partner_b on public.couples (partner_b);

-- Everything the two of them share. Ids starting "p:<user id>:" belong to one partner,
-- and only that partner may change them. Other ids (shared dreams, plans, games) either may change.
create table if not exists public.shared (
  couple_id  uuid not null references public.couples (id) on delete cascade,
  id         text not null check (length(id) <= 120),
  author     uuid not null default auth.uid(),
  data       jsonb not null check (pg_column_size(data) <= 16384),
  updated_at timestamptz not null default now(),
  primary key (couple_id, id)
);
alter table public.shared drop constraint if exists shared_id_format;
alter table public.shared add constraint shared_id_format check (id ~ '^[A-Za-z0-9:_-]+$') not valid;

-- The phones each person has allowed to receive notifications.
create table if not exists public.push_subscriptions (
  endpoint   text primary key check (endpoint like 'https://%' and length(endpoint) <= 1000),
  user_id    uuid not null references auth.users (id) on delete cascade,
  p256dh     text not null check (length(p256dh) <= 200),
  auth       text not null check (length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);

-- Bookkeeping that only the database and the notify function use.
create table if not exists private.join_attempts (
  user_id uuid not null,
  at      timestamptz not null default now()
);
create index if not exists join_attempts_user on private.join_attempts (user_id, at);
create table if not exists private.notify_log (
  sender  uuid not null,
  row_key text not null,
  version text not null,
  at      timestamptz not null default now(),
  primary key (sender, row_key, version)
);
create index if not exists notify_log_sender on private.notify_log (sender, at);
alter table private.join_attempts enable row level security;
alter table private.notify_log enable row level security;
revoke all on private.join_attempts, private.notify_log from public, anon, authenticated;

-- ----- Private functions -----

create or replace function private.my_couple() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.couples where (select auth.uid()) in (partner_a, partner_b) limit 1;
$$;

create or replace function private.shared_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- The real writer is always the author. (Only maintenance run directly in the database has no signed-in user.)
  new.author := coalesce(auth.uid(), new.author);
  new.updated_at := now();
  return new;
end $$;

-- No couple may store more than 5,000 shared things.
create or replace function private.shared_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.shared where couple_id = new.couple_id) >= 5000 then
    raise exception 'Your shared space is full. Remove some old notes, games or plans first.';
  end if;
  return new;
end $$;

-- Send each change to the couple's private channel.
create or replace function private.shared_broadcast() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform realtime.send(jsonb_build_object('op', 'DELETE', 'id', old.id), 'shared', 'couple:' || old.couple_id::text, true);
    return old;
  end if;
  perform realtime.send(
    jsonb_build_object('op', tg_op, 'row', jsonb_build_object('id', new.id, 'author', new.author, 'data', new.data, 'updated_at', new.updated_at)),
    'shared', 'couple:' || new.couple_id::text, true);
  return new;
end $$;

create or replace function private.couple_broadcast() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('op', tg_op), 'couple', 'couple:' || coalesce(new.id, old.id)::text, true);
  return coalesce(new, old);
end $$;

create or replace function private.create_couple() returns public.couples
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c public.couples;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select * into c from public.couples where me in (partner_a, partner_b);
  if not found then
    insert into public.couples (partner_a) values (me) returning * into c;
  end if;
  if c.partner_b is null and (c.invite_code is null or c.invite_expires < now()) then
    update public.couples
       set invite_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
           invite_expires = now() + interval '14 days'
     where id = c.id
    returning * into c;
  end if;
  return c;
end $$;

-- Join a partner with their code. Returns nothing when the code is wrong.
-- At most 10 tries an hour, so codes cannot be guessed.
create or replace function private.join_couple(code text) returns public.couples
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c public.couples;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  delete from private.join_attempts where at < now() - interval '1 day';
  if (select count(*) from private.join_attempts where user_id = me and at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many tries. Please wait an hour and try again.';
  end if;
  insert into private.join_attempts (user_id) values (me);
  if exists (select 1 from public.couples where partner_b = me or (partner_a = me and partner_b is not null)) then
    raise exception 'You are already in a covenant. Leave it first.';
  end if;
  select * into c from public.couples
   where invite_code = upper(regexp_replace(coalesce(code, ''), '[^0-9A-Za-z]', '', 'g'))
     and partner_b is null and invite_expires > now()
  for update;
  if not found then return null; end if;
  if c.partner_a = me then raise exception 'That is your own code. Send it to your partner.'; end if;
  delete from public.couples where partner_a = me and partner_b is null;
  update public.couples set partner_b = me, invite_code = null, invite_expires = null
   where id = c.id
  returning * into c;
  return c;
end $$;

-- Leave: the couple and everything they shared is deleted for both.
create or replace function private.leave_couple() returns void
language sql security definer set search_path = '' as $$
  delete from public.couples where (select auth.uid()) in (partner_a, partner_b);
$$;

-- Register this phone for notifications. A phone belongs to whoever registered it last.
create or replace function private.save_push(endpoint_url text, key_p256dh text, key_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (endpoint_url, auth.uid(), key_p256dh, key_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from public.push_subscriptions
   where user_id = auth.uid()
     and endpoint not in (select s.endpoint from public.push_subscriptions s
                           where s.user_id = auth.uid() order by s.created_at desc limit 10);
end $$;

create or replace function private.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;

-- Used by the notify function only: each change notifies once, and nobody sends more than 60 an hour.
create or replace function private.claim_notification(sender uuid, row_key text, version text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  inserted int;
begin
  delete from private.notify_log where at < now() - interval '7 days';
  if (select count(*) from private.notify_log l where l.sender = claim_notification.sender and l.at > now() - interval '1 hour') >= 60 then
    return false;
  end if;
  insert into private.notify_log (sender, row_key, version) values (sender, row_key, version) on conflict do nothing;
  get diagnostics inserted = row_count;
  return inserted = 1;
end $$;

revoke all on all functions in schema private from public, anon;
grant execute on function private.my_couple(), private.create_couple(), private.join_couple(text), private.leave_couple(),
  private.save_push(text, text, text), private.delete_my_account() to authenticated;
revoke all on function private.claim_notification(uuid, text, text) from authenticated;
grant execute on function private.claim_notification(uuid, text, text) to service_role;

-- ----- Triggers -----
drop trigger if exists shared_stamp on public.shared;
create trigger shared_stamp before insert or update on public.shared
  for each row execute function private.shared_stamp();
drop trigger if exists shared_limit on public.shared;
create trigger shared_limit before insert on public.shared
  for each row execute function private.shared_limit();
drop trigger if exists shared_broadcast on public.shared;
create trigger shared_broadcast after insert or update or delete on public.shared
  for each row execute function private.shared_broadcast();
drop trigger if exists couple_broadcast on public.couples;
create trigger couple_broadcast after update or delete on public.couples
  for each row execute function private.couple_broadcast();

-- ----- Row level security -----
alter table public.couples enable row level security;
drop policy if exists "own couple" on public.couples;
create policy "own couple" on public.couples for select to authenticated
  using ((select auth.uid()) in (partner_a, partner_b));
revoke all on public.couples from anon, authenticated;
grant select on public.couples to authenticated;

alter table public.shared enable row level security;
drop policy if exists "couple reads" on public.shared;
drop policy if exists "couple adds" on public.shared;
drop policy if exists "couple changes" on public.shared;
drop policy if exists "couple removes" on public.shared;
create policy "couple reads" on public.shared for select to authenticated
  using (couple_id = (select private.my_couple()));
create policy "couple adds" on public.shared for insert to authenticated
  with check (couple_id = (select private.my_couple())
    and (id not like 'p:%' or id like ('p:' || (select auth.uid())::text || ':%')));
create policy "couple changes" on public.shared for update to authenticated
  using (couple_id = (select private.my_couple())
    and (id not like 'p:%' or id like ('p:' || (select auth.uid())::text || ':%')))
  with check (couple_id = (select private.my_couple())
    and (id not like 'p:%' or id like ('p:' || (select auth.uid())::text || ':%')));
create policy "couple removes" on public.shared for delete to authenticated
  using (couple_id = (select private.my_couple())
    and (id not like 'p:%' or id like ('p:' || (select auth.uid())::text || ':%')));
revoke all on public.shared from anon;
grant select, insert, update, delete on public.shared to authenticated;

alter table public.push_subscriptions enable row level security;
drop policy if exists "own phones" on public.push_subscriptions;
create policy "own phones" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

-- Only the two partners may listen on their couple's channel. Nobody may send on it:
-- every message comes from the database triggers above.
drop policy if exists "couple listens" on realtime.messages;
create policy "couple listens" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) = 'couple:' || (select private.my_couple())::text);

-- ----- The API: thin wrappers that run with the caller's rights -----
create or replace function public.create_couple() returns public.couples
language sql security invoker set search_path = '' as $$ select * from private.create_couple(); $$;
create or replace function public.join_couple(code text) returns public.couples
language sql security invoker set search_path = '' as $$ select * from private.join_couple(code); $$;
create or replace function public.leave_couple() returns void
language sql security invoker set search_path = '' as $$ select private.leave_couple(); $$;
create or replace function public.save_push(endpoint_url text, key_p256dh text, key_auth text) returns void
language sql security invoker set search_path = '' as $$ select private.save_push(endpoint_url, key_p256dh, key_auth); $$;
create or replace function public.delete_my_account() returns void
language sql security invoker set search_path = '' as $$ select private.delete_my_account(); $$;
create or replace function public.claim_notification(sender uuid, row_key text, version text) returns boolean
language sql security invoker set search_path = '' as $$ select private.claim_notification(sender, row_key, version); $$;

revoke all on function public.create_couple(), public.join_couple(text), public.leave_couple(),
  public.save_push(text, text, text), public.delete_my_account() from public, anon;
grant execute on function public.create_couple(), public.join_couple(text), public.leave_couple(),
  public.save_push(text, text, text), public.delete_my_account() to authenticated;
revoke all on function public.claim_notification(uuid, text, text) from public, anon, authenticated;
grant execute on function public.claim_notification(uuid, text, text) to service_role;

-- ===== Mulanga Plus: a subscription paid through Paystack =====
-- One subscription covers the couple: if either partner pays, both have Plus.
-- Only the billing and paystack-webhook functions (service role) write here; people read
-- their status through plus_status(), which never shows Paystack's tokens.
create table if not exists public.subscriptions (
  user_id               uuid primary key references auth.users (id) on delete cascade,
  plan                  text not null check (plan in ('monthly', 'yearly')),
  status                text not null check (status in ('active', 'non-renewing', 'attention', 'cancelled')),
  current_period_end    timestamptz not null,
  paystack_customer     text unique,
  paystack_subscription text unique,
  paystack_email_token  text,
  updated_at            timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;

create or replace function private.has_plus(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.subscriptions s
                  where s.user_id = uid and s.status in ('active', 'non-renewing', 'attention')
                    and s.current_period_end > now());
$$;

create or replace function private.couple_has_plus(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.couples c
                  where c.id = cid and (private.has_plus(c.partner_a) or (c.partner_b is not null and private.has_plus(c.partner_b))));
$$;

create or replace function private.plus_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  mine public.subscriptions;
  partner uuid;
begin
  if me is null then return jsonb_build_object('plus', false); end if;
  select * into mine from public.subscriptions where user_id = me;
  select case when c.partner_a = me then c.partner_b else c.partner_a end into partner
    from public.couples c where me in (c.partner_a, c.partner_b);
  return jsonb_build_object(
    'plus', private.has_plus(me) or (partner is not null and private.has_plus(partner)),
    'payer', case when private.has_plus(me) then 'me' when partner is not null and private.has_plus(partner) then 'partner' end,
    'mine', case when mine.user_id is null then null
                 else jsonb_build_object('plan', mine.plan, 'status', mine.status, 'until', mine.current_period_end,
                                         'manageable', mine.paystack_subscription is not null) end);
end $$;

-- A successful payment. Renewals carry no user id, so the customer (or email) finds the person.
-- The paid-up date only ever moves forward, so replaying an old payment cannot shorten it.
create or replace function private.record_payment(p_user uuid, p_customer text, p_email text, p_plan text, p_until timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := p_user;
begin
  if uid is null and p_customer is not null then select user_id into uid from public.subscriptions where paystack_customer = p_customer; end if;
  if uid is null and p_email is not null then select id into uid from auth.users where lower(email) = lower(p_email); end if;
  if uid is null or p_plan not in ('monthly', 'yearly') then return; end if;
  insert into public.subscriptions (user_id, plan, status, current_period_end, paystack_customer)
  values (uid, p_plan, 'active', p_until, p_customer)
  on conflict (user_id) do update set
    plan = excluded.plan, status = 'active',
    current_period_end = greatest(public.subscriptions.current_period_end, excluded.current_period_end),
    paystack_customer = coalesce(excluded.paystack_customer, public.subscriptions.paystack_customer),
    updated_at = now();
end $$;

-- Paystack's news about a subscription: created, not renewing, disabled, payment failed.
create or replace function private.record_subscription(p_customer text, p_email text, p_code text, p_token text,
                                                       p_status text, p_plan text, p_until timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if p_customer is not null then select user_id into uid from public.subscriptions where paystack_customer = p_customer; end if;
  if uid is null and p_code is not null then select user_id into uid from public.subscriptions where paystack_subscription = p_code; end if;
  if uid is null and p_email is not null then select id into uid from auth.users where lower(email) = lower(p_email); end if;
  if uid is null then return; end if;
  insert into public.subscriptions (user_id, plan, status, current_period_end, paystack_customer, paystack_subscription, paystack_email_token)
  values (uid, coalesce(p_plan, 'monthly'), coalesce(p_status, 'active'), coalesce(p_until, now()), p_customer, p_code, p_token)
  on conflict (user_id) do update set
    plan = coalesce(p_plan, public.subscriptions.plan),
    status = coalesce(p_status, public.subscriptions.status),
    current_period_end = greatest(public.subscriptions.current_period_end, coalesce(p_until, public.subscriptions.current_period_end)),
    paystack_customer = coalesce(public.subscriptions.paystack_customer, p_customer),
    paystack_subscription = coalesce(p_code, public.subscriptions.paystack_subscription),
    paystack_email_token = coalesce(p_token, public.subscriptions.paystack_email_token),
    updated_at = now();
end $$;

-- Plus-only shared things are refused for couples without Plus, whatever the app sends.
create or replace function private.shared_plus_only() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null
     and ((new.id like 'game:%' and new.data->>'type' in ('match', 'bible'))
          or new.id = 'dice'
          or new.id ~ '^p:[0-9a-f-]+:pack:')
     and not private.couple_has_plus(new.couple_id) then
    raise exception 'This is part of Mulanga Plus.';
  end if;
  return new;
end $$;
drop trigger if exists shared_plus_only on public.shared;
create trigger shared_plus_only before insert or update on public.shared
  for each row execute function private.shared_plus_only();

create or replace function public.plus_status() returns jsonb
language sql security invoker set search_path = '' as $$ select private.plus_status(); $$;
create or replace function public.record_payment(p_user uuid, p_customer text, p_email text, p_plan text, p_until timestamptz) returns void
language sql security invoker set search_path = '' as $$ select private.record_payment(p_user, p_customer, p_email, p_plan, p_until); $$;
create or replace function public.record_subscription(p_customer text, p_email text, p_code text, p_token text,
                                                      p_status text, p_plan text, p_until timestamptz) returns void
language sql security invoker set search_path = '' as $$ select private.record_subscription(p_customer, p_email, p_code, p_token, p_status, p_plan, p_until); $$;

revoke all on function private.has_plus(uuid), private.couple_has_plus(uuid), private.plus_status(),
  private.record_payment(uuid, text, text, text, timestamptz), private.record_subscription(text, text, text, text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function private.plus_status() to authenticated;
grant execute on function private.record_payment(uuid, text, text, text, timestamptz),
  private.record_subscription(text, text, text, text, text, text, timestamptz) to service_role;
revoke all on function public.plus_status(), public.record_payment(uuid, text, text, text, timestamptz),
  public.record_subscription(text, text, text, text, text, text, timestamptz) from public, anon;
grant execute on function public.plus_status() to authenticated;
revoke all on function public.record_payment(uuid, text, text, text, timestamptz),
  public.record_subscription(text, text, text, text, text, text, timestamptz) from authenticated;
grant execute on function public.record_payment(uuid, text, text, text, timestamptz),
  public.record_subscription(text, text, text, text, text, text, timestamptz) to service_role;


-- ----- Clean up what earlier versions created -----
drop function if exists public.my_couple();
drop function if exists public.shared_stamp();
do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shared') then
    alter publication supabase_realtime drop table public.shared;
  end if;
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'couples') then
    alter publication supabase_realtime drop table public.couples;
  end if;
end $$;
