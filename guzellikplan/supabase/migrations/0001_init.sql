-- GüzellikPlan: güzellik merkezi, lazer epilasyon ve cilt bakım salonları için çok kiracılı şema
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).

create extension if not exists btree_gist with schema extensions;

-- Merkezler (kiracılar)
create table public.centers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'guzellik' check (kind in ('guzellik','lazer','cilt','diger')),
  slug text not null unique,
  booking_enabled boolean not null default true,
  work_days smallint[] not null default '{0,1,2,3,4,5}', -- 0 = Pazartesi
  work_start time not null default '10:00',
  work_end time not null default '20:00',
  plan text not null default 'trial' check (plan in ('trial','tek','pro','merkez','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Merkez çalışanları: owner (sahip), expert (uzman / estetisyen), assistant (resepsiyon: cilt ve uygulama notlarını göremez)
create table public.center_users (
  center_id uuid not null references public.centers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','expert','assistant')),
  primary key (center_id, user_id)
);

-- Oda / cihaz: aynı odada (veya aynı lazer cihazında) aynı anda iki randevu olamaz
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  active boolean not null default true,
  created_at timestamptz not null default clock_timestamp() -- sıralama için: aynı işlemde eklenenler de ayrışsın
);
create index on public.rooms (center_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null, -- bu hizmetin yapıldığı oda / cihaz
  name text not null check (char_length(name) between 1 and 80),
  minutes int not null check (minutes between 10 and 240),
  price numeric(12,2) not null default 0 check (price >= 0),       -- tek seans ücreti
  package_sessions int check (package_sessions between 2 and 50), -- önerilen paket (ör. 8 seans)
  package_price numeric(12,2) check (package_price >= 0),
  online boolean not null default true,
  active boolean not null default true
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  phone text,
  email text,
  birth_date date,
  consent_at timestamptz,          -- KVKK açık rıza (cilt / sağlık bilgisi işlemek için)
  source text not null default 'panel' check (source in ('panel','online')),
  note text,                       -- idari not (sağlık bilgisi yazılmaz)
  created_at timestamptz not null default now()
);
create index on public.customers (center_id, phone);

-- Seans paketleri (ör. 8 seans lazer). Paket fiyatı satıldığı anda müşterinin borcuna yazılır.
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  name text not null check (char_length(name) between 1 and 100),
  total_sessions int not null check (total_sessions between 1 and 100),
  price numeric(12,2) not null default 0 check (price >= 0),
  sold_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.packages (customer_id);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  room_id uuid not null references public.rooms(id), -- oda silinmez, pasife alınır
  package_id uuid references public.packages(id) on delete set null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price numeric(12,2) not null default 0 check (price >= 0), -- paketten düşen seansta 0
  status text not null default 'planli' check (status in ('talep','planli','geldi','gelmedi','iptal')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Aynı oda / cihazda çakışan randevu olamaz (iptal ve gelmedi hariç)
  constraint no_overlap exclude using gist (
    room_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status in ('talep','planli','geldi'))
);
create index on public.appointments (center_id, starts_at);
create index on public.appointments (customer_id);
create index on public.appointments (package_id);

-- Cilt profili (cilt tipi, alerji, ilaç, hassasiyet): özel nitelikli veri, yalnızca uzman görür
create table public.skin_profiles (
  customer_id uuid primary key references public.customers(id) on delete cascade,
  center_id uuid not null references public.centers(id) on delete cascade,
  skin_type text check (skin_type in ('I','II','III','IV','V','VI')), -- Fitzpatrick
  cautions text check (char_length(cautions) <= 4000),
  updated_at timestamptz not null default now()
);

-- Uygulama notu: bölge, cihaz ayarı, öncesi / sonrası gözlem. Yalnızca uzman görür.
create table public.treatment_notes (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  area text check (char_length(area) <= 100),
  settings text check (char_length(settings) <= 200),
  before_text text check (char_length(before_text) <= 4000),
  after_text text check (char_length(after_text) <= 4000),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (coalesce(before_text, '') <> '' or coalesce(after_text, '') <> '' or coalesce(settings, '') <> '')
);
create index on public.treatment_notes (customer_id, created_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  package_id uuid references public.packages(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Kart' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.payments (center_id, date);

-- Başka merkezin kayıtlarına bağlantı kurulamasın (RLS yalnızca center_id'yi denetler)
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(new);
begin
  if r ? 'customer_id' and r->>'customer_id' is not null
     and not exists (select 1 from customers where id = (r->>'customer_id')::uuid and center_id = new.center_id) then
    raise exception 'Müşteri bu merkeze ait değil';
  end if;
  if r ? 'room_id' and r->>'room_id' is not null
     and not exists (select 1 from rooms where id = (r->>'room_id')::uuid and center_id = new.center_id) then
    raise exception 'Oda bu merkeze ait değil';
  end if;
  if r ? 'service_id' and r->>'service_id' is not null
     and not exists (select 1 from services where id = (r->>'service_id')::uuid and center_id = new.center_id) then
    raise exception 'Hizmet bu merkeze ait değil';
  end if;
  if r ? 'package_id' and r->>'package_id' is not null
     and not exists (select 1 from packages where id = (r->>'package_id')::uuid and center_id = new.center_id
                     and customer_id = (r->>'customer_id')::uuid) then
    raise exception 'Paket bu müşteriye ait değil';
  end if;
  if r ? 'appointment_id' and r->>'appointment_id' is not null
     and not exists (select 1 from appointments where id = (r->>'appointment_id')::uuid and center_id = new.center_id
                     and customer_id = (r->>'customer_id')::uuid) then
    raise exception 'Randevu bu müşteriye ait değil';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['services','packages','appointments','skin_profiles','treatment_notes','payments'] loop
    execute format('create trigger %1$s_refs before insert or update on public.%1$s for each row execute function public.check_refs()', t);
  end loop;
end $$;

-- Yetki yardımcıları
create or replace function public.is_center_user(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from center_users where center_id = cid and user_id = auth.uid());
$$;
create or replace function public.is_center_expert(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from center_users where center_id = cid and user_id = auth.uid() and role in ('owner','expert'));
$$;
create or replace function public.is_center_owner(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from center_users where center_id = cid and user_id = auth.uid() and role = 'owner');
$$;
-- Deneme veya ödenmiş dönem sürüyor mu? (paid_until boşsa ödenmemiş sayılır)
create or replace function public.center_active(c public.centers)
returns boolean language sql stable set search_path = public as $$
  select coalesce(c.paid_until > now(), false) or (c.plan = 'trial' and c.trial_ends_at > now());
$$;

-- Satır düzeyinde güvenlik: her merkez yalnızca kendi verisini görür
alter table public.centers enable row level security;
alter table public.center_users enable row level security;
alter table public.rooms enable row level security;
alter table public.services enable row level security;
alter table public.customers enable row level security;
alter table public.packages enable row level security;
alter table public.appointments enable row level security;
alter table public.skin_profiles enable row level security;
alter table public.treatment_notes enable row level security;
alter table public.payments enable row level security;

create policy centers_read on public.centers for select using (public.is_center_user(id));
create policy cu_read on public.center_users for select using (user_id = auth.uid() or public.is_center_user(center_id));
create policy rooms_read on public.rooms for select using (public.is_center_user(center_id));
create policy rooms_write on public.rooms for all using (public.is_center_owner(center_id)) with check (public.is_center_owner(center_id));

do $$
declare t text;
begin
  foreach t in array array['services','customers','packages','appointments','payments'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_center_user(center_id)) with check (public.is_center_user(center_id))', t);
  end loop;
  foreach t in array array['skin_profiles','treatment_notes'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_center_expert(center_id)) with check (public.is_center_expert(center_id))', t);
  end loop;
end $$;

-- Türkçe karakterleri sadeleştirip adres kısaltması (slug) üretir
create or replace function public.make_slug(p text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(lower(p), 'çğıöşüâîûİı', 'cgiosuaiuii'), '[^a-z0-9]+', '-', 'g'));
$$;

-- Yeni merkez oluştur (kayıttan sonra); odalar / cihazlar satır satır verilir
create or replace function public.create_center(p_name text, p_kind text, p_rooms text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; s text; r text; n int := 0;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  if exists (select 1 from center_users where user_id = auth.uid()) then raise exception 'Zaten bir merkeziniz var'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'merkez'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into centers(name, owner_id, kind, slug)
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'guzellik'), s) returning id into cid;
  insert into center_users(center_id, user_id, role) values (cid, auth.uid(), 'owner');
  foreach r in array coalesce(p_rooms, '{}'::text[]) loop
    if char_length(trim(r)) between 1 and 60 and n < 20 then
      insert into rooms(center_id, name) values (cid, trim(r));
      n := n + 1;
    end if;
  end loop;
  if n = 0 then insert into rooms(center_id, name) values (cid, 'Uygulama odası'); end if;
  return cid;
end $$;

-- Merkez ayarları (plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir)
create or replace function public.update_center(p_id uuid, p_name text, p_kind text, p_days smallint[],
  p_start time, p_end time, p_booking boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_end <= p_start then raise exception 'Bitiş saati başlangıçtan sonra olmalı'; end if;
  update centers set name = trim(p_name), kind = p_kind, work_days = p_days,
    work_start = p_start, work_end = p_end, booking_enabled = p_booking
  where id = p_id and owner_id = auth.uid();
end $$;

-- ===== Online randevu sayfası (giriş yapmamış müşteriler) =====

-- Merkezin herkese açık bilgileri ve online alınabilen hizmetler (odası aktif olanlar)
create or replace function public.public_center(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', c.name, 'kind', c.kind, 'work_days', c.work_days,
    'work_start', c.work_start, 'work_end', c.work_end,
    'active', center_active(c),
    'services', coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name, 'minutes', s.minutes, 'price', s.price,
                   'package_sessions', s.package_sessions, 'package_price', s.package_price) order by s.name)
                 from services s join rooms r on r.id = s.room_id and r.active
                 where s.center_id = c.id and s.active and s.online), '[]'::json))
  from centers c where c.slug = p_slug and c.booking_enabled;
$$;

-- Bir hizmetin odasındaki dolu saat aralıkları (kimin olduğu gösterilmez)
create or replace function public.public_busy(p_slug text, p_service uuid, p_from timestamptz, p_to timestamptz)
returns table(starts_at timestamptz, ends_at timestamptz) language sql stable security definer set search_path = public as $$
  select a.starts_at, a.ends_at from appointments a
    join services s on s.room_id = a.room_id
    join centers c on c.id = s.center_id
  where c.slug = p_slug and c.booking_enabled and s.id = p_service
    and a.status in ('talep','planli','geldi')
    and a.starts_at < p_to and a.ends_at > p_from
    and p_to - p_from <= interval '62 days';
$$;

-- Müşterinin online randevu talebi: merkez onaylayınca "planlı" olur
create or replace function public.request_appointment(p_slug text, p_service uuid, p_starts timestamptz,
  p_name text, p_phone text, p_email text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare c centers; s services; cl uuid; local timestamp; ph text;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  ph := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(ph) < 10 then return 'eksik'; end if;
  select * into c from centers where slug = p_slug and booking_enabled;
  if not found or not center_active(c) then return 'kapali'; end if;
  select s2.* into s from services s2 join rooms r on r.id = s2.room_id and r.active
    where s2.id = p_service and s2.center_id = c.id and s2.active and s2.online;
  if not found then return 'eksik'; end if;
  if p_starts < now() + interval '1 hour' or p_starts > now() + interval '60 days' then return 'tarih'; end if;
  local := p_starts at time zone 'Europe/Istanbul';
  if not ((extract(isodow from local)::int - 1) = any(c.work_days))
     or local::time < c.work_start or (local + make_interval(mins => s.minutes))::time > c.work_end
     or (local + make_interval(mins => s.minutes))::date <> local::date then
    return 'tarih';
  end if;
  -- Kötüye kullanım sınırı: aynı telefondan 24 saatte en fazla 3 bekleyen talep
  if (select count(*) from appointments a join customers x on x.id = a.customer_id
      where a.center_id = c.id and a.status = 'talep' and a.created_at > now() - interval '24 hours'
        and right(regexp_replace(coalesce(x.phone, ''), '[^0-9]', '', 'g'), 10) = ph) >= 3 then
    return 'limit';
  end if;
  -- Saat doluysa yeni müşteri kaydı da geri alınsın diye tek blokta
  begin
    select id into cl from customers where center_id = c.id
      and right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = ph limit 1;
    if cl is null then
      insert into customers(center_id, name, phone, email, consent_at, source)
        values (c.id, left(trim(p_name), 100), left(trim(p_phone), 30), nullif(left(trim(coalesce(p_email, '')), 120), ''), now(), 'online')
        returning id into cl;
    else
      update customers set consent_at = coalesce(consent_at, now()) where id = cl;
    end if;
    insert into appointments(center_id, customer_id, service_id, room_id, title, starts_at, ends_at, price, status)
      values (c.id, cl, s.id, s.room_id, s.name, p_starts, p_starts + make_interval(mins => s.minutes), s.price, 'talep');
  exception when exclusion_violation then
    return 'dolu';
  end;
  return 'ok';
end $$;

revoke execute on function public.create_center(text, text, text[]) from public, anon;
revoke execute on function public.update_center(uuid, text, text, smallint[], time, time, boolean) from public, anon;
grant execute on function public.create_center(text, text, text[]) to authenticated;
grant execute on function public.update_center(uuid, text, text, smallint[], time, time, boolean) to authenticated;
grant execute on function public.public_center(text) to anon, authenticated;
grant execute on function public.public_busy(text, uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.request_appointment(text, uuid, timestamptz, text, text, text, boolean) to anon, authenticated;
revoke execute on function public.is_center_user(uuid) from public, anon;
revoke execute on function public.is_center_expert(uuid) from public, anon;
revoke execute on function public.is_center_owner(uuid) from public, anon;
grant execute on function public.is_center_user(uuid) to authenticated;
grant execute on function public.is_center_expert(uuid) to authenticated;
grant execute on function public.is_center_owner(uuid) to authenticated;
revoke execute on function public.check_refs() from public, anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
