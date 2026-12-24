-- SahaPlan: halı saha, tenis ve padel kortları için çok kiracılı rezervasyon şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Özel nitelikli (sağlık vb.) kişisel veri işlenmez: müşteri kartında yalnızca iletişim ve rezervasyon bilgisi var.

create extension if not exists btree_gist with schema extensions;

-- Tesisler (kiracılar)
create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'halisaha' check (kind in ('halisaha','tenis','padel','karma')),
  slug text not null unique,
  booking_enabled boolean not null default true,
  open_days smallint[] not null default '{0,1,2,3,4,5,6}', -- 0 = Pazartesi
  open_from smallint not null default 9 check (open_from between 0 and 23),   -- açılış saati
  open_to smallint not null default 24 check (open_to between 1 and 24),      -- kapanış saati (24 = gece yarısı)
  deposit numeric(12,2) not null default 500 check (deposit >= 0),           -- online rezervasyonda istenen kapora
  deposit_note text check (char_length(deposit_note) <= 300),                -- ör. IBAN ve açıklama
  plan text not null default 'trial' check (plan in ('trial','tek','pro','tesis','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  check (open_to > open_from)
);

-- Tesis çalışanları: owner (işletme sahibi), staff (personel: ayarları ve kalıcı silmeyi yapamaz)
create table public.venue_users (
  venue_id uuid not null references public.venues(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff')),
  primary key (venue_id, user_id)
);

-- Sahalar / kortlar: her biri ayrı takvimdir
create table public.fields (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  sport text not null default 'futbol' check (sport in ('futbol','tenis','padel','basketbol','voleybol','diger')),
  slot_minutes int not null default 60 check (slot_minutes in (60, 90, 120)),
  price numeric(12,2) not null default 0 check (price >= 0),          -- gündüz fiyatı (bir seans)
  peak_price numeric(12,2) check (peak_price >= 0),                   -- akşam / ışıklı fiyat (boşsa yok)
  peak_from smallint not null default 18 check (peak_from between 0 and 23),
  online boolean not null default true,
  active boolean not null default true,
  sort int not null default 0
);
create index on public.fields (venue_id, sort);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  phone text,
  team text check (char_length(team) <= 80),     -- takım adı (ör. "Perşembe Tayfa")
  email text,
  consent_at timestamptz,                          -- aydınlatıldı + WhatsApp ile iletişim izni
  source text not null default 'panel' check (source in ('panel','online')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index on public.customers (venue_id, phone);

-- Abonman: her hafta aynı gün ve saatte aynı saha (ör. her Salı 21:00, 1. saha)
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),   -- 0 = Pazartesi
  start_time time not null,
  minutes int not null check (minutes between 30 and 240),
  price numeric(12,2) not null default 0 check (price >= 0),   -- abonman fiyatı (seans başına)
  starts_on date not null default current_date,
  until date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.subscriptions (venue_id, active);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  deposit numeric(12,2) not null default 0 check (deposit >= 0),  -- istenen kapora
  status text not null default 'planli' check (status in ('talep','planli','geldi','gelmedi','iptal')),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Aynı sahada çakışan rezervasyon olamaz (iptal ve gelmedi hariç)
  constraint no_overlap exclude using gist (
    field_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status in ('talep','planli','geldi'))
);
create index on public.bookings (venue_id, starts_at);
create index on public.bookings (customer_id);
create index on public.bookings (subscription_id);

-- Ödemeler: kapora (rezervasyona bağlı) veya saha ücreti
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  kind text not null default 'ucret' check (kind in ('kapora','ucret')),
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Nakit' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.payments (venue_id, date);
create index on public.payments (customer_id);
create index on public.payments (booking_id);

-- Yetki yardımcıları
create or replace function public.is_venue_user(vid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from venue_users where venue_id = vid and user_id = auth.uid());
$$;
create or replace function public.is_venue_owner(vid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from venue_users where venue_id = vid and user_id = auth.uid() and role = 'owner');
$$;

-- Tesis aboneliği aktif mi (deneme veya ödenmiş dönem)
create or replace function public.venue_active(v public.venues)
returns boolean language sql stable set search_path = public as $$
  select coalesce(v.paid_until > now(), false) or (v.plan = 'trial' and v.trial_ends_at > now());
$$;

-- Bağlantılı kayıtlar aynı tesise ait olmalı (başka tesisin sahasına/müşterisine kayıt açılamaz)
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from customers where id = new.customer_id and venue_id = new.venue_id) then
    raise exception 'Müşteri bu tesise ait değil';
  end if;
  if tg_table_name in ('bookings', 'subscriptions') then
    if not exists (select 1 from fields where id = new.field_id and venue_id = new.venue_id) then
      raise exception 'Saha bu tesise ait değil';
    end if;
  end if;
  if tg_table_name = 'bookings' then
    if new.subscription_id is not null and not exists (select 1 from subscriptions where id = new.subscription_id and venue_id = new.venue_id) then
      raise exception 'Abonman bu tesise ait değil';
    end if;
  end if;
  if tg_table_name = 'payments' then
    if new.booking_id is not null and not exists (select 1 from bookings where id = new.booking_id and venue_id = new.venue_id and customer_id = new.customer_id) then
      raise exception 'Rezervasyon bu müşteriye ait değil';
    end if;
  end if;
  return new;
end $$;
create trigger bookings_refs before insert or update on public.bookings for each row execute function public.check_refs();
create trigger subscriptions_refs before insert or update on public.subscriptions for each row execute function public.check_refs();
create trigger payments_refs before insert or update on public.payments for each row execute function public.check_refs();

-- Satır düzeyinde güvenlik: her tesis yalnızca kendi verisini görür
alter table public.venues enable row level security;
alter table public.venue_users enable row level security;
alter table public.fields enable row level security;
alter table public.customers enable row level security;
alter table public.subscriptions enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;

create policy venues_read on public.venues for select using (public.is_venue_user(id));
create policy vu_read on public.venue_users for select using (user_id = auth.uid() or public.is_venue_user(venue_id));

do $$
declare t text;
begin
  foreach t in array array['fields','subscriptions','bookings','payments'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_venue_user(venue_id)) with check (public.is_venue_user(venue_id))', t);
  end loop;
end $$;
-- Müşteriyi kalıcı silmeyi (KVKK silme talebi) yalnızca işletme sahibi yapabilir
create policy customers_read on public.customers for select using (public.is_venue_user(venue_id));
create policy customers_ins on public.customers for insert with check (public.is_venue_user(venue_id));
create policy customers_upd on public.customers for update using (public.is_venue_user(venue_id)) with check (public.is_venue_user(venue_id));
create policy customers_del on public.customers for delete using (public.is_venue_owner(venue_id));

-- Müşteri bakiyesi: gelinen seansların ücreti + gelinmeyen seansta yanan kapora − tüm ödemeler
create view public.customer_balance with (security_invoker = true) as
select c.id as customer_id, c.venue_id, x.charged, y.paid, x.charged - y.paid as balance
from customers c
cross join lateral (
  select coalesce((select sum(b.price) from bookings b where b.customer_id = c.id and b.status = 'geldi'), 0)
       + coalesce((select sum(p.amount) from payments p join bookings b on b.id = p.booking_id
                   where p.customer_id = c.id and p.kind = 'kapora' and b.status = 'gelmedi'), 0) as charged
) x
cross join lateral (
  select coalesce((select sum(p.amount) from payments p where p.customer_id = c.id), 0) as paid
) y;

-- Türkçe karakterleri sadeleştirip adres kısaltması (slug) üretir
create or replace function public.make_slug(p text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(lower(p), 'çğıöşüâîûİı', 'cgiosuaiuii'), '[^a-z0-9]+', '-', 'g'));
$$;

-- Yeni tesis oluştur (kayıttan sonra)
create or replace function public.create_venue(p_name text, p_kind text)
returns uuid language plpgsql security definer set search_path = public as $$
declare vid uuid; s text;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'tesis'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into venues(name, owner_id, kind, slug)
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'halisaha'), s) returning id into vid;
  insert into venue_users(venue_id, user_id, role) values (vid, auth.uid(), 'owner');
  return vid;
end $$;

-- Tesis ayarları (plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir)
create or replace function public.update_venue(p_id uuid, p_name text, p_kind text, p_days smallint[],
  p_from smallint, p_to smallint, p_booking boolean, p_deposit numeric, p_deposit_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_to <= p_from then raise exception 'Kapanış saati açılıştan sonra olmalı'; end if;
  update venues set name = trim(p_name), kind = p_kind, open_days = p_days, open_from = p_from, open_to = p_to,
    booking_enabled = p_booking, deposit = coalesce(p_deposit, 0), deposit_note = nullif(trim(coalesce(p_deposit_note, '')), '')
  where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'Yetki yok'; end if;
end $$;

-- Abonmanın önümüzdeki haftalarını takvime işler. Dolu haftalar atlanır ve listelenir.
-- security invoker: RLS geçerlidir, kullanıcı yalnızca kendi tesisinin abonmanını doldurabilir.
create or replace function public.fill_subscription(p_sub uuid, p_weeks int)
returns json language plpgsql security invoker set search_path = public as $$
declare s subscriptions; d date; st timestamptz; made int := 0; skipped text[] := '{}'; last date;
begin
  if p_weeks < 1 or p_weeks > 26 then raise exception 'Hafta sayısı 1-26 arası olmalı'; end if;
  select * into s from subscriptions where id = p_sub;
  if not found or not s.active then raise exception 'Abonman bulunamadı'; end if;
  select max((starts_at at time zone 'Europe/Istanbul')::date) into last from bookings where subscription_id = s.id;
  d := greatest(s.starts_on, (now() at time zone 'Europe/Istanbul')::date, coalesce(last + 1, s.starts_on));
  d := d + ((s.weekday - (extract(isodow from d)::int - 1) + 7) % 7);
  for i in 1..p_weeks loop
    exit when s.until is not null and d > s.until;
    st := (d + s.start_time) at time zone 'Europe/Istanbul';
    if st > now() then
      begin
        insert into bookings(venue_id, field_id, customer_id, subscription_id, starts_at, ends_at, price, status)
          values (s.venue_id, s.field_id, s.customer_id, s.id, st, st + make_interval(mins => s.minutes), s.price, 'planli');
        made := made + 1;
      exception when exclusion_violation then
        skipped := skipped || to_char(d, 'YYYY-MM-DD');
      end;
    end if;
    d := d + 7;
  end loop;
  return json_build_object('made', made, 'skipped', skipped);
end $$;

-- Saatine göre seans fiyatı (akşam / ışıklı fiyat)
create or replace function public.field_price(f public.fields, local_start timestamp)
returns numeric language sql immutable as $$
  select case when f.peak_price is not null and extract(hour from local_start) >= f.peak_from then f.peak_price else f.price end;
$$;

-- ===== Online rezervasyon sayfası (giriş yapmamış oyuncular) =====

-- Tesisin herkese açık bilgileri ve online kiralanabilen sahalar
create or replace function public.public_venue(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', v.name, 'kind', v.kind, 'open_days', v.open_days, 'open_from', v.open_from, 'open_to', v.open_to,
    'deposit', v.deposit, 'deposit_note', v.deposit_note, 'active', venue_active(v),
    'fields', coalesce((select json_agg(json_build_object('id', f.id, 'name', f.name, 'sport', f.sport,
                 'slot_minutes', f.slot_minutes, 'price', f.price, 'peak_price', f.peak_price, 'peak_from', f.peak_from)
                 order by f.sort, f.name)
               from fields f where f.venue_id = v.id and f.active and f.online), '[]'::json))
  from venues v where v.slug = p_slug and v.booking_enabled;
$$;

-- Bir sahanın dolu saat aralıkları (kimin olduğu gösterilmez)
create or replace function public.public_busy(p_slug text, p_field uuid, p_from timestamptz, p_to timestamptz)
returns table(starts_at timestamptz, ends_at timestamptz) language sql stable security definer set search_path = public as $$
  select b.starts_at, b.ends_at from bookings b join venues v on v.id = b.venue_id
  where v.slug = p_slug and v.booking_enabled and b.field_id = p_field and b.status in ('talep','planli','geldi')
    and b.starts_at < p_to and b.ends_at > p_from
    and p_to - p_from <= interval '62 days';
$$;

-- Online rezervasyon talebi: tesis kaporayı alıp onaylayınca "planlı" olur
create or replace function public.request_booking(p_slug text, p_field uuid, p_starts timestamptz,
  p_name text, p_phone text, p_team text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare v venues; f fields; cl uuid; local timestamp; ph text; m0 int;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  ph := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(ph) < 10 then return 'eksik'; end if;
  select * into v from venues where slug = p_slug and booking_enabled;
  if not found or not venue_active(v) then return 'kapali'; end if;
  select * into f from fields where id = p_field and venue_id = v.id and active and online;
  if not found then return 'eksik'; end if;
  if p_starts < now() + interval '1 hour' or p_starts > now() + interval '30 days' then return 'tarih'; end if;
  local := p_starts at time zone 'Europe/Istanbul';
  m0 := extract(hour from local)::int * 60 + extract(minute from local)::int;
  if not ((extract(isodow from local)::int - 1) = any(v.open_days))
     or extract(second from local) <> 0 or m0 % 30 <> 0
     or m0 < v.open_from * 60 or m0 + f.slot_minutes > v.open_to * 60 then
    return 'tarih';
  end if;
  -- Kötüye kullanım sınırı: aynı telefondan 24 saatte en fazla 3 bekleyen talep
  if (select count(*) from bookings b join customers x on x.id = b.customer_id
      where b.venue_id = v.id and b.status = 'talep' and b.created_at > now() - interval '24 hours'
        and right(regexp_replace(coalesce(x.phone, ''), '[^0-9]', '', 'g'), 10) = ph) >= 3 then
    return 'limit';
  end if;
  -- Saat doluysa yeni müşteri kaydı da geri alınır (iç blok)
  begin
    select id into cl from customers where venue_id = v.id and right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = ph limit 1;
    if cl is null then
      insert into customers(venue_id, name, phone, team, consent_at, source)
        values (v.id, left(trim(p_name), 100), left(trim(p_phone), 30), nullif(left(trim(coalesce(p_team, '')), 80), ''), now(), 'online')
        returning id into cl;
    else
      update customers set consent_at = coalesce(consent_at, now()),
        team = coalesce(team, nullif(left(trim(coalesce(p_team, '')), 80), '')) where id = cl;
    end if;
    insert into bookings(venue_id, field_id, customer_id, starts_at, ends_at, price, deposit, status)
      values (v.id, f.id, cl, p_starts, p_starts + make_interval(mins => f.slot_minutes), field_price(f, local), v.deposit, 'talep');
  exception when exclusion_violation then
    return 'dolu';
  end;
  return 'ok';
end $$;

grant execute on function public.create_venue(text, text) to authenticated;
grant execute on function public.update_venue(uuid, text, text, smallint[], smallint, smallint, boolean, numeric, text) to authenticated;
grant execute on function public.fill_subscription(uuid, int) to authenticated;
grant execute on function public.public_venue(text) to anon, authenticated;
grant execute on function public.public_busy(text, uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.request_booking(text, uuid, timestamptz, text, text, text, boolean) to anon, authenticated;
revoke execute on function public.is_venue_user(uuid) from public, anon;
revoke execute on function public.is_venue_owner(uuid) from public, anon;
grant execute on function public.is_venue_user(uuid) to authenticated;
grant execute on function public.is_venue_owner(uuid) to authenticated;
revoke execute on function public.create_venue(text, text) from public, anon;
revoke execute on function public.update_venue(uuid, text, text, smallint[], smallint, smallint, boolean, numeric, text) from public, anon;
revoke execute on function public.fill_subscription(uuid, int) from public, anon;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
