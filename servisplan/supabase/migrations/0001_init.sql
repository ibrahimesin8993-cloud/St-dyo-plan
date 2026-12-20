-- ServisPlan: oto servis, lastikçi ve oto yıkamalar için çok kiracılı araç, iş emri ve randevu şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).

create extension if not exists btree_gist with schema extensions;

-- Servisler / işletmeler (kiracılar)
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'oto_servis' check (kind in ('oto_servis','lastikci','oto_yikama','karma')),
  slug text not null unique,
  phone text,
  bays smallint not null default 2 check (bays between 1 and 20), -- aynı anda çalışılabilen lift / kanal / yıkama alanı
  booking_enabled boolean not null default true,
  work_days smallint[] not null default '{0,1,2,3,4,5}', -- 0 = Pazartesi
  work_start time not null default '08:30',
  work_end time not null default '18:30',
  plan text not null default 'trial' check (plan in ('trial','tek','pro','zincir','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Çalışanlar: owner (hesap sahibi), usta, danisma (danışma / ön büro)
create table public.shop_users (
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','usta','danisma')),
  primary key (shop_id, user_id)
);

-- Hizmetler (işçilik). interval_km / interval_months doluysa iş emri teslim edilirken sonraki bakım önerilir.
create table public.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  minutes int not null check (minutes between 10 and 600),
  price numeric(12,2) not null default 0 check (price >= 0), -- KDV dahil tahmini ücret
  interval_km int check (interval_km between 500 and 200000),
  interval_months int check (interval_months between 1 and 60),
  online boolean not null default true,
  active boolean not null default true
);

-- Müşteriler (araç sahibi; şahıs veya şirket / filo)
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  phone text,
  email text,
  company boolean not null default false,
  tax_no text check (tax_no is null or tax_no ~ '^[0-9]{10,11}$'), -- fatura için VKN / TCKN (isteğe bağlı)
  consent_at timestamptz,          -- KVKK aydınlatma + WhatsApp hatırlatma izni alındığı an
  source text not null default 'panel' check (source in ('panel','online')),
  note text,
  created_at timestamptz not null default now()
);
create index on public.clients (shop_id, phone);

-- Araçlar (plaka kartı). Plaka boşluksuz büyük harfle saklanır: 34ABC123
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  plate text not null check (plate ~ '^[A-Z0-9]{4,10}$'),
  brand text,
  model text,
  year smallint check (year between 1950 and 2100),
  fuel text check (fuel in ('benzin','dizel','lpg','hibrit','elektrik')),
  vin text check (vin is null or vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),  -- şasi numarası
  km int check (km between 0 and 3000000),
  tire_hotel text,                 -- lastik oteli: depoda saklanan lastikler (ör. "4 kış lastiği, raf B3")
  note text,
  created_at timestamptz not null default now(),
  unique (shop_id, plate)
);
create index on public.vehicles (client_id);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  plate text,                      -- online talepte yazılan plaka (araç kartı başka müşterideyse bağlanmaz)
  service_id uuid references public.services(id) on delete set null,
  bay smallint not null default 1 check (bay between 1 and 20),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  status text not null default 'planli' check (status in ('talep','planli','geldi','gelmedi','iptal')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Aynı lift / alanda çakışan randevu olamaz (iptal ve gelmedi hariç)
  constraint no_overlap exclude using gist (
    shop_id with =, bay with =, tstzrange(starts_at, ends_at) with &&
  ) where (status in ('talep','planli','geldi'))
);
create index on public.appointments (shop_id, starts_at);
create index on public.appointments (client_id);

-- İş emirleri. token: müşteriye gönderilen durum / teklif onay bağlantısı (/d/<token>)
create table public.work_orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  appointment_id uuid unique references public.appointments(id) on delete set null,
  no int not null,
  status text not null default 'acik' check (status in ('acik','islemde','parca','hazir','teslim','iptal')),
  km_in int check (km_in between 0 and 3000000),
  complaint text check (char_length(complaint) <= 2000),  -- müşteri şikâyeti / talep
  notes text check (char_length(notes) <= 5000),          -- yapılan işlemler, usta notu
  discount numeric(12,2) not null default 0 check (discount >= 0),
  token uuid not null unique default gen_random_uuid(),
  approved_at timestamptz,         -- müşteri teklifi bağlantıdan onayladı
  next_km int check (next_km between 0 and 3000000),
  next_date date,
  reminded_at timestamptz,         -- sonraki bakım için hatırlatma gönderildi
  opened_at timestamptz not null default now(),
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, no)
);
create index on public.work_orders (shop_id, status);
create index on public.work_orders (vehicle_id, opened_at desc);
create index on public.work_orders (client_id);

-- İş emri kalemleri: parça ve işçilik. Birim fiyat KDV hariçtir.
create table public.work_order_lines (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  order_id uuid not null references public.work_orders(id) on delete cascade,
  kind text not null default 'parca' check (kind in ('parca','iscilik')),
  name text not null check (char_length(name) between 1 and 120),
  part_no text,
  qty numeric(10,2) not null default 1 check (qty > 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  vat smallint not null default 20 check (vat in (0,1,10,20)),
  created_at timestamptz not null default now()
);
create index on public.work_order_lines (order_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  order_id uuid references public.work_orders(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Kart' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);
create index on public.payments (shop_id, date);
create index on public.payments (client_id);

-- Başka işletmenin kayıtlarına bağlantı kurulamasın (RLS yalnızca shop_id'yi denetler)
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(new);
begin
  if r ? 'client_id' and r->>'client_id' is not null
     and not exists (select 1 from clients where id = (r->>'client_id')::uuid and shop_id = new.shop_id) then
    raise exception 'Müşteri bu işletmeye ait değil';
  end if;
  if r ? 'vehicle_id' and r->>'vehicle_id' is not null
     and not exists (select 1 from vehicles where id = (r->>'vehicle_id')::uuid and shop_id = new.shop_id) then
    raise exception 'Araç bu işletmeye ait değil';
  end if;
  if r ? 'service_id' and r->>'service_id' is not null
     and not exists (select 1 from services where id = (r->>'service_id')::uuid and shop_id = new.shop_id) then
    raise exception 'Hizmet bu işletmeye ait değil';
  end if;
  if r ? 'appointment_id' and r->>'appointment_id' is not null
     and not exists (select 1 from appointments where id = (r->>'appointment_id')::uuid and shop_id = new.shop_id) then
    raise exception 'Randevu bu işletmeye ait değil';
  end if;
  if r ? 'order_id' and r->>'order_id' is not null
     and not exists (select 1 from work_orders where id = (r->>'order_id')::uuid and shop_id = new.shop_id) then
    raise exception 'İş emri bu işletmeye ait değil';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['vehicles','appointments','work_orders','work_order_lines','payments'] loop
    execute format('create trigger %1$s_refs before insert or update on public.%1$s for each row execute function public.check_refs()', t);
  end loop;
end $$;

-- İş emri numarası: her işletmede 1'den başlayarak artar
create or replace function public.work_order_no()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('wo' || new.shop_id::text));
  select coalesce(max(no), 0) + 1 into new.no from work_orders where shop_id = new.shop_id;
  return new;
end $$;
create trigger work_orders_no before insert on public.work_orders
  for each row execute function public.work_order_no();

-- Teslimde: teslim zamanı ve aracın kilometresi güncellenir; no ve token değiştirilemez
create or replace function public.work_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.no := old.no;
    new.token := old.token;
  end if;
  if new.status = 'teslim' and new.delivered_at is null then new.delivered_at := now(); end if;
  if new.status <> 'teslim' then new.delivered_at := null; end if;
  if new.km_in is not null then
    update vehicles set km = greatest(coalesce(km, 0), new.km_in) where id = new.vehicle_id;
  end if;
  return new;
end $$;
create trigger work_orders_status before insert or update on public.work_orders
  for each row execute function public.work_order_status();

-- Yetki yardımcıları
create or replace function public.is_shop_user(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from shop_users where shop_id = sid and user_id = auth.uid());
$$;
-- Deneme veya ödenmiş dönem sürüyor mu? (paid_until boşsa ödenmemiş sayılır)
create or replace function public.shop_active(s public.shops)
returns boolean language sql stable set search_path = public as $$
  select coalesce(s.paid_until > now(), false) or (s.plan = 'trial' and s.trial_ends_at > now());
$$;

-- Satır düzeyinde güvenlik: her işletme yalnızca kendi verisini görür
alter table public.shops enable row level security;
alter table public.shop_users enable row level security;
alter table public.services enable row level security;
alter table public.clients enable row level security;
alter table public.vehicles enable row level security;
alter table public.appointments enable row level security;
alter table public.work_orders enable row level security;
alter table public.work_order_lines enable row level security;
alter table public.payments enable row level security;

create policy shops_read on public.shops for select using (public.is_shop_user(id));
create policy su_read on public.shop_users for select using (user_id = auth.uid() or public.is_shop_user(shop_id));

do $$
declare t text;
begin
  foreach t in array array['services','clients','vehicles','appointments','work_orders','work_order_lines','payments'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_shop_user(shop_id)) with check (public.is_shop_user(shop_id))', t);
  end loop;
end $$;

-- İş emri tutarları (security_invoker: RLS geçerli kalır)
create view public.work_order_totals with (security_invoker = true) as
  select o.id, o.shop_id, o.client_id, o.vehicle_id, o.status, o.no, o.opened_at, o.delivered_at, o.discount,
    coalesce(sum(l.qty * l.unit_price) filter (where l.kind = 'parca'), 0)::numeric(12,2) as parts,
    coalesce(sum(l.qty * l.unit_price) filter (where l.kind = 'iscilik'), 0)::numeric(12,2) as labor,
    coalesce(sum(l.qty * l.unit_price * l.vat / 100.0), 0)::numeric(12,2) as vat,
    greatest(coalesce(sum(l.qty * l.unit_price * (1 + l.vat / 100.0)), 0) - o.discount, 0)::numeric(12,2) as total
  from public.work_orders o left join public.work_order_lines l on l.order_id = o.id
  group by o.id;

-- Her aracın son teslim edilen iş emrindeki sonraki bakım bilgisi (hatırlatma listesi)
create view public.maintenance_due with (security_invoker = true) as
  select distinct on (o.vehicle_id) o.id as order_id, o.shop_id, o.client_id, o.vehicle_id,
    o.next_date, o.next_km, o.reminded_at, o.delivered_at
  from public.work_orders o
  where o.status = 'teslim'
  order by o.vehicle_id, o.delivered_at desc nulls last, o.no desc;

-- Türkçe karakterleri sadeleştirip adres kısaltması (slug) üretir
create or replace function public.make_slug(p text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(lower(p), 'çğıöşüâîûİı', 'cgiosuaiuii'), '[^a-z0-9]+', '-', 'g'));
$$;

-- Plakayı sadeleştirir: "34 abc 123" → "34ABC123"
create or replace function public.norm_plate(p text)
returns text language sql immutable as $$
  select upper(regexp_replace(translate(coalesce(p, ''), 'ıiİçğöşüÇĞÖŞÜ', 'IIICGOSUCGOSU'), '[^A-Za-z0-9]', '', 'g'));
$$;

-- Yeni işletme oluştur (kayıttan sonra)
create or replace function public.create_shop(p_name text, p_kind text, p_bays int)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid; s text;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  if exists (select 1 from shop_users where user_id = auth.uid()) then raise exception 'Zaten bir işletmen var'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'servis'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into shops(name, owner_id, kind, slug, bays)
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'oto_servis'), s, least(greatest(coalesce(p_bays, 2), 1), 20))
    returning id into sid;
  insert into shop_users(shop_id, user_id, role) values (sid, auth.uid(), 'owner');
  return sid;
end $$;

-- İşletme ayarları (plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir)
create or replace function public.update_shop(p_id uuid, p_name text, p_kind text, p_phone text, p_bays int,
  p_days smallint[], p_start time, p_end time, p_booking boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_end <= p_start then raise exception 'Bitiş saati başlangıçtan sonra olmalı'; end if;
  update shops set name = trim(p_name), kind = p_kind, phone = nullif(trim(coalesce(p_phone, '')), ''),
    bays = least(greatest(coalesce(p_bays, 1), 1), 20),
    work_days = p_days, work_start = p_start, work_end = p_end, booking_enabled = p_booking
  where id = p_id and owner_id = auth.uid();
end $$;

-- ===== Online randevu sayfası (giriş yapmamış müşteriler) =====

-- İşletmenin herkese açık bilgileri ve online alınabilen hizmetler
create or replace function public.public_shop(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', s.name, 'kind', s.kind, 'phone', s.phone, 'bays', s.bays, 'work_days', s.work_days,
    'work_start', s.work_start, 'work_end', s.work_end,
    'active', shop_active(s),
    'services', coalesce((select json_agg(json_build_object('id', v.id, 'name', v.name, 'minutes', v.minutes, 'price', v.price) order by v.price)
                 from services v where v.shop_id = s.id and v.active and v.online), '[]'::json))
  from shops s where s.slug = p_slug and s.booking_enabled;
$$;

-- Dolu saat aralıkları ve hangi alanda oldukları (kimin / hangi aracın olduğu gösterilmez)
create or replace function public.public_busy(p_slug text, p_from timestamptz, p_to timestamptz)
returns table(starts_at timestamptz, ends_at timestamptz, bay smallint) language sql stable security definer set search_path = public as $$
  select a.starts_at, a.ends_at, a.bay from appointments a join shops s on s.id = a.shop_id
  where s.slug = p_slug and s.booking_enabled and a.status in ('talep','planli','geldi')
    and a.bay <= s.bays and a.starts_at < p_to and a.ends_at > p_from
    and p_to - p_from <= interval '62 days';
$$;

-- Online randevu talebi: işletme onaylayınca "planlı" olur. Boş ilk alana yerleşir.
create or replace function public.request_appointment(p_slug text, p_service uuid, p_starts timestamptz,
  p_name text, p_phone text, p_email text, p_plate text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare s shops; v services; cl uuid; vh uuid; vh_client uuid; local timestamp; ph text; pl text; b int; ok boolean := false;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  ph := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
  pl := norm_plate(p_plate);
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(ph) < 10 or pl !~ '^[A-Z0-9]{4,10}$' then
    return 'eksik';
  end if;
  select * into s from shops where slug = p_slug and booking_enabled;
  if not found or not shop_active(s) then return 'kapali'; end if;
  select * into v from services where id = p_service and shop_id = s.id and active and online;
  if not found then return 'eksik'; end if;
  if p_starts < now() + interval '1 hour' or p_starts > now() + interval '60 days' then return 'tarih'; end if;
  local := p_starts at time zone 'Europe/Istanbul';
  if not ((extract(isodow from local)::int - 1) = any(s.work_days))
     or local::time < s.work_start or (local + make_interval(mins => v.minutes))::time > s.work_end
     or (local + make_interval(mins => v.minutes))::date <> local::date then
    return 'tarih';
  end if;
  -- Kötüye kullanım sınırı: aynı telefondan 24 saatte en fazla 3 bekleyen talep
  if (select count(*) from appointments a join clients x on x.id = a.client_id
      where a.shop_id = s.id and a.status = 'talep' and a.created_at > now() - interval '24 hours'
        and right(regexp_replace(coalesce(x.phone, ''), '[^0-9]', '', 'g'), 10) = ph) >= 3 then
    return 'limit';
  end if;
  -- Saat doluysa yeni müşteri / araç kaydı da geri alınsın diye tek blokta
  begin
    select id into cl from clients where shop_id = s.id
      and right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = ph order by created_at limit 1;
    if cl is null then
      insert into clients(shop_id, name, phone, email, consent_at, source)
        values (s.id, left(trim(p_name), 100), left(trim(p_phone), 30), nullif(left(trim(coalesce(p_email, '')), 120), ''), now(), 'online')
        returning id into cl;
    else
      update clients set consent_at = coalesce(consent_at, now()) where id = cl;
    end if;
    -- Plaka başka bir müşterinin kartındaysa ona bağlanmaz (yalnızca yazılan plaka saklanır)
    select id, client_id into vh, vh_client from vehicles where shop_id = s.id and plate = pl;
    if vh is null then
      insert into vehicles(shop_id, client_id, plate) values (s.id, cl, pl) returning id into vh;
    elsif vh_client <> cl then
      vh := null;
    end if;
    for b in 1..s.bays loop
      begin
        insert into appointments(shop_id, client_id, vehicle_id, plate, service_id, bay, title, starts_at, ends_at, price, status)
          values (s.id, cl, vh, pl, v.id, b, v.name, p_starts, p_starts + make_interval(mins => v.minutes), v.price, 'talep');
        ok := true;
        exit;
      exception when exclusion_violation then
        null;
      end;
    end loop;
    if not ok then raise sqlstate 'SPDOL'; end if;
  exception when sqlstate 'SPDOL' then
    return 'dolu';
  end;
  return 'ok';
end $$;

-- ===== Müşteriye gönderilen iş emri bağlantısı (/d/<token>) =====

-- Aracın durumu, kalemler ve tutar. Müşterinin adı / telefonu dönmez.
create or replace function public.public_work_order(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'shop', s.name, 'shop_phone', s.phone, 'active', shop_active(s),
    'no', o.no, 'status', o.status, 'plate', v.plate, 'brand', v.brand, 'model', v.model,
    'km_in', o.km_in, 'complaint', o.complaint, 'notes', o.notes,
    'opened_at', o.opened_at, 'delivered_at', o.delivered_at, 'approved_at', o.approved_at,
    'next_km', o.next_km, 'next_date', o.next_date,
    'discount', o.discount, 'parts', t.parts, 'labor', t.labor, 'vat', t.vat, 'total', t.total,
    'lines', coalesce((select json_agg(json_build_object('kind', l.kind, 'name', l.name, 'qty', l.qty,
                'unit_price', l.unit_price, 'vat', l.vat) order by l.kind desc, l.created_at)
              from work_order_lines l where l.order_id = o.id), '[]'::json))
  from work_orders o
    join shops s on s.id = o.shop_id
    join vehicles v on v.id = o.vehicle_id
    cross join lateral (
      select coalesce(sum(l.qty * l.unit_price) filter (where l.kind = 'parca'), 0)::numeric(12,2) as parts,
             coalesce(sum(l.qty * l.unit_price) filter (where l.kind = 'iscilik'), 0)::numeric(12,2) as labor,
             coalesce(sum(l.qty * l.unit_price * l.vat / 100.0), 0)::numeric(12,2) as vat,
             greatest(coalesce(sum(l.qty * l.unit_price * (1 + l.vat / 100.0)), 0) - o.discount, 0)::numeric(12,2) as total
      from work_order_lines l where l.order_id = o.id) t
  where o.token = p_token and o.status <> 'iptal';
$$;

-- Müşteri teklifi (kalemleri ve tutarı) bağlantıdan onaylar
create or replace function public.approve_work_order(p_token uuid)
returns text language plpgsql security definer set search_path = public as $$
declare o work_orders; s shops;
begin
  select * into o from work_orders where token = p_token;
  if not found or o.status in ('teslim','iptal') then return 'yok'; end if;
  select * into s from shops where id = o.shop_id;
  if not shop_active(s) then return 'kapali'; end if;
  if not exists (select 1 from work_order_lines where order_id = o.id) then return 'bos'; end if;
  update work_orders set approved_at = coalesce(approved_at, now()) where id = o.id;
  return 'ok';
end $$;

revoke execute on function public.create_shop(text, text, int) from public, anon;
revoke execute on function public.update_shop(uuid, text, text, text, int, smallint[], time, time, boolean) from public, anon;
grant execute on function public.create_shop(text, text, int) to authenticated;
grant execute on function public.update_shop(uuid, text, text, text, int, smallint[], time, time, boolean) to authenticated;
grant execute on function public.public_shop(text) to anon, authenticated;
grant execute on function public.public_busy(text, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.request_appointment(text, uuid, timestamptz, text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.public_work_order(uuid) to anon, authenticated;
grant execute on function public.approve_work_order(uuid) to anon, authenticated;
revoke execute on function public.is_shop_user(uuid) from public, anon;
grant execute on function public.is_shop_user(uuid) to authenticated;
revoke execute on function public.check_refs() from public, anon, authenticated;
revoke execute on function public.work_order_no() from public, anon, authenticated;
revoke execute on function public.work_order_status() from public, anon, authenticated;
revoke execute on function public.shop_active(public.shops) from public, anon;
grant execute on function public.shop_active(public.shops) to authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
