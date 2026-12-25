-- MasaPlan: restoran, kafe ve meyhaneler için çok kiracılı masa rezervasyonu şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Özel nitelikli (sağlık, alerji vb.) kişisel veri işlenmez: misafir kartında yalnızca iletişim ve rezervasyon bilgisi var.

create extension if not exists btree_gist with schema extensions;

-- İşletmeler (kiracılar)
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'restoran' check (kind in ('restoran','meyhane','ocakbasi','kafe','kahvalti')),
  slug text not null unique,
  phone text check (char_length(phone) <= 30),
  address text check (char_length(address) <= 300),
  booking_enabled boolean not null default true,
  open_days smallint[] not null default '{0,1,2,3,4,5,6}',                    -- 0 = Pazartesi
  open_from smallint not null default 12 check (open_from between 0 and 23),  -- açılış saati
  open_to smallint not null default 24 check (open_to between 1 and 29),      -- kapanış saati (26 = ertesi gün 02:00)
  last_before smallint not null default 90 check (last_before between 0 and 300), -- son online rezervasyon, kapanıştan kaç dk önce
  stay_minutes smallint not null default 120 check (stay_minutes between 30 and 480), -- bir masanın varsayılan oturma süresi
  grace_minutes smallint not null default 15 check (grace_minutes between 0 and 120), -- geç kalana tanınan süre
  max_party smallint not null default 8 check (max_party between 1 and 60),   -- online en fazla kişi
  pace smallint check (pace between 1 and 1000),                              -- yarım saatte online alınacak en fazla kişi (boş = sınırsız)
  auto_confirm boolean not null default true,                                 -- online rezervasyon kendiliğinden onaylansın mı
  cancel_hours smallint not null default 3 check (cancel_hours between 0 and 72), -- misafir en geç kaç saat kala kendisi iptal edebilir
  noshow_limit smallint not null default 2 check (noshow_limit between 1 and 20), -- son 1 yılda bu kadar gelmeyenin online rezervasyonu onaya düşer
  deposit_from smallint check (deposit_from between 1 and 60),                -- bu kişi sayısından itibaren kapora (boş = kapora yok)
  deposit_per numeric(12,2) not null default 0 check (deposit_per >= 0),      -- kişi başı kapora
  deposit_note text check (char_length(deposit_note) <= 300),                 -- ör. IBAN ve açıklama
  plan text not null default 'trial' check (plan in ('trial','baslangic','pro','sinirsiz','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  check (open_to > open_from and open_to - 24 <= open_from)
);

-- Çalışanlar: owner (işletme sahibi), staff (ayarları ve kalıcı silmeyi yapamaz)
create table public.restaurant_users (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff')),
  primary key (restaurant_id, user_id)
);

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  area text not null default 'Salon' check (char_length(area) between 1 and 40),  -- Salon, Bahçe, Teras...
  seats smallint not null default 4 check (seats between 1 and 60),
  min_party smallint not null default 1 check (min_party >= 1),                   -- online: bu kişi sayısından azına verilmez
  online boolean not null default true,
  active boolean not null default true,
  sort int not null default 0,
  unique (restaurant_id, name),
  check (min_party <= seats)
);
create index on public.tables (restaurant_id, sort);

-- Kapalı günler / özel etkinlik: o gün online rezervasyon alınmaz
create table public.closures (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  day date not null,
  reason text check (char_length(reason) <= 100),
  unique (restaurant_id, day)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  phone text check (char_length(phone) <= 30),
  phone_key text generated always as (nullif(right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10), '')) stored, -- 05xx / +905xx aynı sayılır
  company text check (char_length(company) <= 100),
  email text check (char_length(email) <= 200),
  consent_at timestamptz,                          -- aydınlatıldı + WhatsApp ile iletişim izni
  source text not null default 'panel' check (source in ('panel','online')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create unique index customers_phone_uq on public.customers (restaurant_id, phone_key);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete cascade,   -- kapıdan gelen misafirde boş olabilir
  guest_name text check (char_length(guest_name) <= 100),               -- online formda yazılan ad / kapıdan gelen
  day date not null,                                                    -- servis günü (gece 01:00 bir önceki güne aittir)
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  party smallint not null check (party between 1 and 500),
  area text check (char_length(area) <= 40),                            -- istenen bölüm
  occasion text check (occasion in ('dogum_gunu','yildonumu','is_yemegi','kutlama')),
  note text check (char_length(note) <= 300),
  status text not null default 'planli' check (status in ('talep','planli','oturdu','tamam','gelmedi','iptal')),
  source text not null default 'telefon' check (source in ('telefon','online','kapida')),
  confirmed_at timestamptz,                                             -- misafir "geliyorum" dedi
  seated_at timestamptz,
  cancelled_by text check (cancelled_by in ('misafir','isletme')),
  deposit numeric(12,2) not null default 0 check (deposit >= 0),        -- istenen kapora
  total numeric(12,2) check (total >= 0),                               -- hesap tutarı (isteğe bağlı)
  token uuid not null unique default gen_random_uuid(),                 -- misafirin kendi rezervasyon sayfası
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at - starts_at <= interval '12 hours')
);
create index on public.reservations (restaurant_id, day);
create index on public.reservations (customer_id);

-- Rezervasyonun masaları (kalabalık gruba birden çok masa birleştirilebilir)
create table public.reservation_tables (
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  table_id uuid not null references public.tables(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  starts_at timestamptz not null,   -- bu üç alanı tetikleyici rezervasyondan kopyalar
  ends_at timestamptz not null,
  live boolean not null,
  primary key (reservation_id, table_id),
  -- Aynı masada çakışan rezervasyon olamaz (iptal, gelmedi ve kalkmış olanlar hariç)
  constraint table_busy exclude using gist (table_id with =, tstzrange(starts_at, ends_at) with &&) where (live)
);
create index on public.reservation_tables (restaurant_id, starts_at);
create index on public.reservation_tables (table_id);

-- Ödemeler: kapora, hesap (adisyon tahsilatı) veya misafire iade
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  reservation_id uuid references public.reservations(id) on delete set null,
  kind text not null default 'hesap' check (kind in ('kapora','hesap','iade')),
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Nakit' check (method in ('Kart','Nakit','Havale')),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  created_at timestamptz not null default now()
);
create index on public.payments (restaurant_id, date);
create index on public.payments (customer_id);
create index on public.payments (reservation_id);

-- ===== Yetki yardımcıları =====
create or replace function public.is_restaurant_user(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from restaurant_users where restaurant_id = rid and user_id = auth.uid());
$$;
create or replace function public.is_restaurant_owner(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from restaurant_users where restaurant_id = rid and user_id = auth.uid() and role = 'owner');
$$;
-- Abonelik aktif mi (deneme veya ödenmiş dönem)
create or replace function public.restaurant_active(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(paid_until > now(), false) or (plan = 'trial' and trial_ends_at > now()) from restaurants where id = rid), false);
$$;

-- ===== Tetikleyiciler =====
-- Bir işletmenin kaydı başka işletmenin misafirine / rezervasyonuna bağlanamaz
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.customer_id is not null and not exists (select 1 from customers where id = new.customer_id and restaurant_id = new.restaurant_id) then
    raise exception 'Misafir bu işletmeye ait değil';
  end if;
  if tg_table_name = 'payments' then -- ayrı if: rezervasyon satırında reservation_id alanı yok
    if new.reservation_id is not null
       and not exists (select 1 from reservations where id = new.reservation_id and restaurant_id = new.restaurant_id and customer_id = new.customer_id) then
      raise exception 'Rezervasyon bu misafire ait değil';
    end if;
  end if;
  return new;
end $$;
create trigger payments_refs before insert or update on public.payments for each row execute function public.check_refs();
create trigger reservations_refs before insert or update of customer_id, restaurant_id on public.reservations for each row execute function public.check_refs();

-- Servis günü: gece yarısından sonra kapanan işletmede 00:30 bir önceki güne yazılır
create or replace function public.service_day(p_at timestamptz, p_open_to int)
returns date language sql immutable set search_path = public as $$
  select ((p_at at time zone 'Europe/Istanbul') - make_interval(hours => greatest(p_open_to - 24, 0)))::date;
$$;
create or replace function public.set_day()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.day := service_day(new.starts_at, (select open_to from restaurants where id = new.restaurant_id));
  if new.status = 'oturdu' and new.seated_at is null then new.seated_at := now(); end if;
  if new.status in ('talep', 'planli') then new.seated_at := null; end if;
  if new.status <> 'iptal' then new.cancelled_by := null; end if;
  return new;
end $$;
create trigger reservations_day before insert or update on public.reservations for each row execute function public.set_day();

-- Masa satırındaki saat ve durum her zaman rezervasyondan gelir (istemci değiştiremez)
create or replace function public.fill_reservation_table()
returns trigger language plpgsql security definer set search_path = public as $$
declare r reservations;
begin
  select * into r from reservations where id = new.reservation_id;
  if not found or not exists (select 1 from tables where id = new.table_id and restaurant_id = r.restaurant_id) then
    raise exception 'Masa bu işletmeye ait değil';
  end if;
  new.restaurant_id := r.restaurant_id; new.starts_at := r.starts_at; new.ends_at := r.ends_at;
  new.live := r.status in ('talep', 'planli', 'oturdu');
  return new;
end $$;
create trigger rt_fill before insert or update on public.reservation_tables for each row execute function public.fill_reservation_table();

create or replace function public.sync_reservation_tables()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update reservation_tables set live = live where reservation_id = new.id; -- rt_fill güncel değerleri yazar
  return null;
end $$;
create trigger reservations_sync after update of starts_at, ends_at, status on public.reservations for each row execute function public.sync_reservation_tables();

-- ===== Satır düzeyinde güvenlik: her işletme yalnızca kendi verisini görür =====
alter table public.restaurants enable row level security;
alter table public.restaurant_users enable row level security;
alter table public.tables enable row level security;
alter table public.closures enable row level security;
alter table public.customers enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_tables enable row level security;
alter table public.payments enable row level security;

create policy restaurants_read on public.restaurants for select using (public.is_restaurant_user(id));
create policy ru_read on public.restaurant_users for select using (public.is_restaurant_user(restaurant_id));

-- Deneme bitip ödeme yapılmadıysa yazma veritabanında da reddedilir (salt okunur)
do $$
declare t text;
begin
  foreach t in array array['tables','closures','customers','reservations','reservation_tables','payments'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_restaurant_user(restaurant_id))', t);
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_restaurant_user(restaurant_id) and public.restaurant_active(restaurant_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_restaurant_user(restaurant_id) and public.restaurant_active(restaurant_id)) with check (public.is_restaurant_user(restaurant_id) and public.restaurant_active(restaurant_id))', t);
  end loop;
  foreach t in array array['tables','closures','reservations','reservation_tables','payments'] loop
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_restaurant_user(restaurant_id) and public.restaurant_active(restaurant_id))', t);
  end loop;
end $$;
-- Misafiri kalıcı silmeyi (KVKK silme talebi) yalnızca işletme sahibi yapabilir; deneme bitse de yapabilir
create policy customers_del on public.customers for delete using (public.is_restaurant_owner(restaurant_id));

-- ===== Görünümler =====
-- Misafir özeti. Bakiye: kalkan masaların hesabı + gelinmeyen rezervasyonda yanan kapora − (ödenen − iade)
create view public.customer_stats with (security_invoker = true) as
select c.id as customer_id, c.restaurant_id, r.visits, r.noshows, r.noshows_year, r.cancels, r.last_visit, r.last_noshow, r.next_at, r.guests,
  p.paid, r.billed + p.burned as charged, r.billed + p.burned - p.paid as balance
from customers c
cross join lateral (
  select count(*) filter (where x.status in ('oturdu','tamam'))::int as visits,
    count(*) filter (where x.status = 'gelmedi')::int as noshows,
    count(*) filter (where x.status = 'gelmedi' and x.starts_at > now() - interval '1 year')::int as noshows_year,
    count(*) filter (where x.status = 'iptal' and x.cancelled_by = 'misafir')::int as cancels,
    max(x.day) filter (where x.status in ('oturdu','tamam')) as last_visit,
    max(x.day) filter (where x.status = 'gelmedi') as last_noshow,
    min(x.starts_at) filter (where x.status in ('talep','planli') and x.starts_at > now()) as next_at,
    coalesce(sum(x.party) filter (where x.status in ('oturdu','tamam')), 0)::int as guests,
    coalesce(sum(x.total) filter (where x.status = 'tamam'), 0) as billed
  from reservations x where x.customer_id = c.id
) r
cross join lateral (
  select coalesce(sum(case when y.kind = 'iade' then -y.amount else y.amount end), 0) as paid,
    greatest(0, coalesce(sum(case when z.status = 'gelmedi' then case y.kind when 'kapora' then y.amount when 'iade' then -y.amount else 0 end end), 0)) as burned
  from payments y left join reservations z on z.id = y.reservation_id where y.customer_id = c.id
) p;

-- ===== Hesap fonksiyonları =====
create or replace function public.make_slug(p text)
returns text language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(translate(lower(translate(p, 'ÇĞIİÖŞÜ', 'cgiiosu')), 'çğıöşüâîû', 'cgiosuaiu'), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.create_restaurant(p_name text, p_kind text)
returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid; k text := coalesce(p_kind, 'restoran');
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if exists (select 1 from restaurant_users where user_id = auth.uid()) then raise exception 'Zaten bir işletmen var'; end if;
  insert into restaurants(name, owner_id, kind, slug, open_from, open_to, stay_minutes)
    values (trim(p_name), auth.uid(), k,
      left(coalesce(nullif(make_slug(p_name), ''), 'masa'), 40) || '-' || substr(md5(gen_random_uuid()::text), 1, 4),
      case k when 'kahvalti' then 8 when 'kafe' then 9 when 'meyhane' then 17 else 12 end,
      case k when 'kahvalti' then 17 when 'meyhane' then 26 else 24 end,
      case k when 'meyhane' then 180 when 'ocakbasi' then 150 when 'kafe' then 90 when 'kahvalti' then 90 else 120 end)
    returning id into rid;
  insert into restaurant_users(restaurant_id, user_id, role) values (rid, auth.uid(), 'owner');
  return rid;
end $$;

-- Ayarlar (plan alanlarını yalnızca yönetici değiştirir, burada kabul edilmez)
create or replace function public.update_restaurant(p_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_restaurant_owner(p_id) then raise exception 'Yetki yok'; end if;
  update restaurants set
    name = trim(p->>'name'), kind = p->>'kind', phone = nullif(trim(coalesce(p->>'phone', '')), ''), address = nullif(trim(coalesce(p->>'address', '')), ''),
    booking_enabled = (p->>'booking_enabled')::boolean,
    open_days = (select coalesce(array_agg(distinct x::smallint), '{}') from jsonb_array_elements_text(p->'open_days') x where x::int between 0 and 6),
    open_from = (p->>'open_from')::int, open_to = (p->>'open_to')::int, last_before = (p->>'last_before')::int,
    stay_minutes = (p->>'stay_minutes')::int, grace_minutes = (p->>'grace_minutes')::int, max_party = (p->>'max_party')::int, pace = (p->>'pace')::int,
    auto_confirm = (p->>'auto_confirm')::boolean, cancel_hours = (p->>'cancel_hours')::int, noshow_limit = (p->>'noshow_limit')::int,
    deposit_from = (p->>'deposit_from')::int, deposit_per = coalesce((p->>'deposit_per')::numeric, 0), deposit_note = nullif(trim(coalesce(p->>'deposit_note', '')), '')
  where id = p_id;
end $$;

-- Rezervasyonu masalarıyla birlikte tek işlemde kaydeder (biri doluysa hiçbiri yazılmaz).
-- security invoker: RLS geçerlidir, kullanıcı yalnızca kendi işletmesine yazabilir.
create or replace function public.save_reservation(p_id uuid, p_restaurant uuid, p_customer uuid, p_guest text, p_starts timestamptz, p_minutes int,
  p_party int, p_tables uuid[], p_occasion text, p_note text, p_deposit numeric, p_status text, p_source text)
returns uuid language plpgsql security invoker set search_path = public as $$
declare rid uuid := p_id; en timestamptz := p_starts + make_interval(mins => p_minutes);
begin
  if rid is null then
    insert into reservations(restaurant_id, customer_id, guest_name, day, starts_at, ends_at, party, occasion, note, deposit, status, source)
      values (p_restaurant, p_customer, nullif(trim(coalesce(p_guest, '')), ''), current_date, p_starts, en, p_party, p_occasion, nullif(trim(coalesce(p_note, '')), ''), coalesce(p_deposit, 0), p_status, p_source)
      returning id into rid;
  else
    delete from reservation_tables where reservation_id = rid; -- eski masası yeni saatte dolu olabilir
    update reservations set starts_at = p_starts, ends_at = en, party = p_party, occasion = p_occasion,
      note = nullif(trim(coalesce(p_note, '')), ''), deposit = coalesce(p_deposit, 0),
      confirmed_at = case when starts_at = p_starts then confirmed_at end
      where id = rid and restaurant_id = p_restaurant;
    if not found then raise exception 'Rezervasyon bulunamadı'; end if;
  end if;
  insert into reservation_tables(reservation_id, table_id, restaurant_id, starts_at, ends_at, live)
    select rid, x, p_restaurant, p_starts, en, true from (select distinct unnest(coalesce(p_tables, '{}')) x) q;
  return rid;
end $$;

-- Masa kalktı: masa hemen boşalır, istenirse hesap tutarı yazılır. Ödeme yöntemi boşsa tutar carîye (borca) kalır.
create or replace function public.close_reservation(p_id uuid, p_total numeric, p_method text)
returns text language plpgsql security invoker set search_path = public as $$
declare r reservations; pre numeric; rest numeric;
begin
  select * into r from reservations where id = p_id for update;
  if not found then raise exception 'Rezervasyon bulunamadı'; end if;
  if r.status <> 'oturdu' then return 'oturmamis'; end if;
  if p_total is not null and p_method is null and r.customer_id is null then return 'misafir_gerekli'; end if;
  update reservations set status = 'tamam', total = p_total, ends_at = greatest(least(ends_at, now()), starts_at + interval '1 minute') where id = p_id;
  if p_total is not null and p_method is not null and r.customer_id is not null then
    select coalesce(sum(case when kind = 'iade' then -amount else amount end), 0) into pre from payments where reservation_id = p_id;
    rest := p_total - pre;
    if rest > 0 then
      insert into payments(restaurant_id, customer_id, reservation_id, kind, amount, method) values (r.restaurant_id, r.customer_id, p_id, 'hesap', rest, p_method);
    end if;
  end if;
  return 'ok';
end $$;

-- ===== Online rezervasyon (giriş yapmamış misafirler) =====

-- Bir masa grubu için boş saatleri hesaplayan iç fonksiyon: dakika cinsinden servis günü başlangıcından itibaren (1500 = ertesi gün 01:00)
create or replace function public.free_minutes(r public.restaurants, p_day date, p_party int, p_area text)
returns setof int language sql stable security definer set search_path = public as $$
  select m from generate_series(r.open_from * 60, r.open_to * 60 - r.last_before, 30) m
  cross join lateral (select (p_day + make_interval(mins => m)) at time zone 'Europe/Istanbul' as st) q
  where st > now() + interval '30 minutes'
    and (r.pace is null or p_party + coalesce((select sum(x.party) from reservations x where x.restaurant_id = r.id and x.status in ('talep','planli','oturdu')
          and x.starts_at >= st and x.starts_at < st + interval '30 minutes'), 0) <= r.pace)
    and exists (select 1 from tables t where t.restaurant_id = r.id and t.active and t.online and p_party between t.min_party and t.seats
      and (p_area is null or t.area = p_area)
      and not exists (select 1 from reservation_tables b where b.table_id = t.id and b.live
        and b.starts_at < st + make_interval(mins => r.stay_minutes) and b.ends_at > st))
  order by m;
$$;

create or replace function public.day_open(r public.restaurants, p_day date)
returns boolean language sql stable security definer set search_path = public as $$
  select (extract(isodow from p_day)::int - 1) = any(r.open_days)
    and p_day between service_day(now(), r.open_to) and service_day(now(), r.open_to) + 60
    and not exists (select 1 from closures c where c.restaurant_id = r.id and c.day = p_day);
$$;

-- İşletmenin herkese açık bilgileri
create or replace function public.public_restaurant(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', r.name, 'kind', r.kind, 'phone', r.phone, 'address', r.address, 'open_days', r.open_days,
    'open_from', r.open_from, 'open_to', r.open_to, 'max_party', r.max_party, 'stay_minutes', r.stay_minutes, 'grace_minutes', r.grace_minutes, 'cancel_hours', r.cancel_hours,
    'deposit_from', r.deposit_from, 'deposit_per', r.deposit_per, 'active', restaurant_active(r.id),
    'today', service_day(now(), r.open_to),
    'closed', coalesce((select json_agg(c.day) from closures c where c.restaurant_id = r.id and c.day >= current_date - 1), '[]'::json),
    'areas', coalesce((select json_agg(a.area order by a.s) from (select t.area, min(t.sort) s from tables t where t.restaurant_id = r.id and t.active and t.online group by t.area) a), '[]'::json))
  from restaurants r where r.slug = p_slug and r.booking_enabled;
$$;

-- Boş saatler: yalnızca saat döner; hangi masanın kimde olduğu bilinmez
create or replace function public.public_slots(p_slug text, p_day date, p_party int, p_area text default null)
returns setof int language sql stable security definer set search_path = public as $$
  select f.m from restaurants r cross join lateral free_minutes(r, p_day, p_party, nullif(p_area, '')) f(m)
  where r.slug = p_slug and r.booking_enabled and restaurant_active(r.id) and p_party between 1 and r.max_party and day_open(r, p_day);
$$;

-- Online rezervasyon: uygun en küçük boş masayı ayırır. Dönen: {"s":"ok","token":...} ya da {"s":"<neden>"}
create or replace function public.request_reservation(p_slug text, p_day date, p_minute int, p_party int, p_area text,
  p_name text, p_phone text, p_occasion text, p_note text, p_consent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare r restaurants; k text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10);
  ar text := nullif(trim(coalesce(p_area, '')), ''); cid uuid; bad int := 0; dep numeric := 0; st timestamptz; tid uuid; rid uuid; tok uuid; stat text;
begin
  if not coalesce(p_consent, false) then return json_build_object('s', 'riza_yok'); end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(k) < 10 then return json_build_object('s', 'eksik'); end if;
  select * into r from restaurants where slug = p_slug and booking_enabled;
  if not found or not restaurant_active(r.id) then return json_build_object('s', 'kapali'); end if;
  if p_party is null or p_party < 1 or p_party > r.max_party then return json_build_object('s', 'kisi'); end if;
  if p_day is null or p_minute is null or not day_open(r, p_day) then return json_build_object('s', 'tarih'); end if;
  perform pg_advisory_xact_lock(hashtext(r.id::text)); -- aynı anda gelen iki istek aynı masayı ya da sınırı aşamasın
  -- Kötüye kullanım sınırı: bir telefonun en fazla 3 ileri tarihli online rezervasyonu; işletmeye günde en çok 200 online istek
  if (select count(*) from reservations x join customers c on c.id = x.customer_id where x.restaurant_id = r.id and c.phone_key = k
        and x.source = 'online' and x.status in ('talep','planli') and x.starts_at > now()) >= 3
     or (select count(*) from reservations where restaurant_id = r.id and source = 'online' and created_at > now() - interval '24 hours') >= 200 then
    return json_build_object('s', 'limit');
  end if;
  if not exists (select 1 from free_minutes(r, p_day, p_party, ar) m where m = p_minute) then return json_build_object('s', 'dolu'); end if;
  st := (p_day + make_interval(mins => p_minute)) at time zone 'Europe/Istanbul';
  select t.id into tid from tables t where t.restaurant_id = r.id and t.active and t.online and p_party between t.min_party and t.seats and (ar is null or t.area = ar)
    and not exists (select 1 from reservation_tables b where b.table_id = t.id and b.live and b.starts_at < st + make_interval(mins => r.stay_minutes) and b.ends_at > st)
    order by t.seats, t.sort, t.name limit 1;

  select id into cid from customers where restaurant_id = r.id and phone_key = k;
  if found then
    update customers set consent_at = coalesce(consent_at, now()) where id = cid;
    select count(*) into bad from reservations where customer_id = cid and status = 'gelmedi' and starts_at > now() - interval '1 year';
  else
    insert into customers(restaurant_id, name, phone, consent_at, source) values (r.id, left(trim(p_name), 100), left(trim(p_phone), 30), now(), 'online') returning id into cid;
  end if;
  if r.deposit_from is not null and p_party >= r.deposit_from then dep := r.deposit_per * p_party; end if;
  stat := case when r.auto_confirm and dep = 0 and bad < r.noshow_limit then 'planli' else 'talep' end;
  insert into reservations(restaurant_id, customer_id, guest_name, day, starts_at, ends_at, party, area, occasion, note, status, source, deposit)
    values (r.id, cid, left(trim(p_name), 100), p_day, st, st + make_interval(mins => r.stay_minutes), p_party, ar,
      case when p_occasion in ('dogum_gunu','yildonumu','is_yemegi','kutlama') then p_occasion end, nullif(left(trim(coalesce(p_note, '')), 300), ''), stat, 'online', dep)
    returning id, token into rid, tok;
  insert into reservation_tables(reservation_id, table_id, restaurant_id, starts_at, ends_at, live) values (rid, tid, r.id, st, st, true);
  return json_build_object('s', 'ok', 'token', tok);
exception when exclusion_violation then
  return json_build_object('s', 'dolu'); -- iç blok geri alınır, yeni misafir kaydı da kalmaz
end $$;

-- Misafirin kendi rezervasyon sayfası (bağlantıyı bilen görür; ad, telefon ve iç notlar dönmez)
create or replace function public.public_reservation(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('restaurant', r.name, 'kind', r.kind, 'phone', r.phone, 'address', r.address, 'slug', case when r.booking_enabled then r.slug end,
    'day', x.day, 'starts_at', x.starts_at, 'party', x.party, 'area', x.area, 'status', x.status, 'confirmed', x.confirmed_at is not null,
    'grace_minutes', r.grace_minutes, 'cancel_hours', r.cancel_hours, 'can_cancel', x.status in ('talep','planli') and x.starts_at - make_interval(hours => r.cancel_hours) > now(),
    'upcoming', x.starts_at > now(), 'deposit', x.deposit, 'deposit_note', r.deposit_note,
    'deposit_paid', greatest(0, coalesce((select sum(case p.kind when 'kapora' then p.amount when 'iade' then -p.amount else 0 end) from payments p where p.reservation_id = x.id), 0)))
  from reservations x join restaurants r on r.id = x.restaurant_id where x.token = p_token and x.starts_at > now() - interval '30 days';
$$;

create or replace function public.reservation_reply(p_token uuid, p_action text)
returns text language plpgsql security definer set search_path = public as $$
declare x reservations; h int;
begin
  select * into x from reservations where token = p_token for update;
  if not found or x.status not in ('talep','planli') or x.starts_at < now() then return 'gecersiz'; end if;
  if p_action = 'geliyorum' then
    if x.status <> 'planli' then return 'gecersiz'; end if;
    update reservations set confirmed_at = now() where id = x.id;
    return 'ok';
  elsif p_action = 'iptal' then
    select cancel_hours into h from restaurants where id = x.restaurant_id;
    if x.starts_at - make_interval(hours => h) <= now() then return 'gec'; end if;
    update reservations set status = 'iptal', cancelled_by = 'misafir' where id = x.id;
    return 'ok';
  end if;
  return 'gecersiz';
end $$;

-- ===== Yetkiler =====
-- Supabase yeni fonksiyonları herkese açar: önce hepsini kapat, sonra yalnızca gerekenleri aç
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_restaurant_user(uuid), public.is_restaurant_owner(uuid), public.restaurant_active(uuid),
  public.create_restaurant(text, text), public.update_restaurant(uuid, jsonb), public.close_reservation(uuid, numeric, text),
  public.save_reservation(uuid, uuid, uuid, text, timestamptz, int, int, uuid[], text, text, numeric, text, text) to authenticated;
grant execute on function public.public_restaurant(text), public.public_slots(text, date, int, text), public.public_reservation(uuid), public.reservation_reply(uuid, text),
  public.request_reservation(text, date, int, int, text, text, text, text, text, boolean) to anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
