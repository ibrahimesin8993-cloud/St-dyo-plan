-- DanışanPlan: diyetisyen, psikolog ve fizyoterapistler için çok kiracılı danışan takip şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).

create extension if not exists btree_gist with schema extensions;

-- Muayenehaneler / danışmanlık ofisleri (kiracılar)
create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  profession text not null default 'diyetisyen' check (profession in ('diyetisyen','psikolog','fizyoterapist','diger')),
  slug text not null unique,
  booking_enabled boolean not null default true,
  work_days smallint[] not null default '{0,1,2,3,4}', -- 0 = Pazartesi
  work_start time not null default '09:00',
  work_end time not null default '18:00',
  plan text not null default 'trial' check (plan in ('trial','tek','pro','klinik','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Ofis çalışanları: owner (sahip uzman), expert (uzman), assistant (sekreter: sağlık verilerini göremez)
create table public.clinic_users (
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','expert','assistant')),
  primary key (clinic_id, user_id)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  minutes int not null check (minutes between 10 and 240),
  price numeric(12,2) not null default 0 check (price >= 0),
  online boolean not null default true,
  active boolean not null default true
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  phone text,
  email text,
  birth_date date,
  consent_at timestamptz,          -- KVKK açık rıza alındığı an (sağlık verisi için zorunlu)
  source text not null default 'panel' check (source in ('panel','online')),
  note text,                       -- idari not (sağlık bilgisi yazılmaz)
  created_at timestamptz not null default now()
);
create index on public.clients (clinic_id, phone);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  status text not null default 'planli' check (status in ('talep','planli','geldi','gelmedi','iptal')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Aynı ofiste çakışan randevu olamaz (iptal ve gelmedi hariç)
  constraint no_overlap exclude using gist (
    clinic_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status in ('talep','planli','geldi'))
);
create index on public.appointments (clinic_id, starts_at);
create index on public.appointments (client_id);

-- Seans notları: özel nitelikli kişisel veri. Yalnızca uzmanlar görür.
create table public.session_notes (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  body text not null check (char_length(body) between 1 and 20000),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.session_notes (client_id, created_at desc);

-- Ölçümler (kilo, bel, yağ oranı vb.): yalnızca uzmanlar görür.
create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  date date not null default current_date,
  weight numeric(5,1) check (weight between 1 and 400),
  waist numeric(5,1) check (waist between 1 and 300),
  fat numeric(4,1) check (fat between 1 and 80),
  note text,
  created_at timestamptz not null default now()
);
create index on public.measurements (client_id, date);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Kart' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.payments (clinic_id, date);

-- Yetki yardımcıları
create or replace function public.is_clinic_user(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from clinic_users where clinic_id = cid and user_id = auth.uid());
$$;
create or replace function public.is_clinic_expert(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from clinic_users where clinic_id = cid and user_id = auth.uid() and role in ('owner','expert'));
$$;

-- Satır düzeyinde güvenlik: her ofis yalnızca kendi verisini görür
alter table public.clinics enable row level security;
alter table public.clinic_users enable row level security;
alter table public.services enable row level security;
alter table public.clients enable row level security;
alter table public.appointments enable row level security;
alter table public.session_notes enable row level security;
alter table public.measurements enable row level security;
alter table public.payments enable row level security;

create policy clinics_read on public.clinics for select using (public.is_clinic_user(id));
create policy cu_read on public.clinic_users for select using (user_id = auth.uid() or public.is_clinic_user(clinic_id));

do $$
declare t text;
begin
  foreach t in array array['services','clients','appointments','payments'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_clinic_user(clinic_id)) with check (public.is_clinic_user(clinic_id))', t);
  end loop;
  foreach t in array array['session_notes','measurements'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_clinic_expert(clinic_id)) with check (public.is_clinic_expert(clinic_id))', t);
  end loop;
end $$;

-- Türkçe karakterleri sadeleştirip adres kısaltması (slug) üretir
create or replace function public.make_slug(p text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(lower(p), 'çğıöşüâîûİı', 'cgiosuaiuii'), '[^a-z0-9]+', '-', 'g'));
$$;

-- Yeni ofis oluştur (kayıttan sonra)
create or replace function public.create_clinic(p_name text, p_profession text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; s text;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'ofis'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into clinics(name, owner_id, profession, slug)
    values (trim(p_name), auth.uid(), coalesce(p_profession, 'diyetisyen'), s) returning id into cid;
  insert into clinic_users(clinic_id, user_id, role) values (cid, auth.uid(), 'owner');
  return cid;
end $$;

-- Ofis ayarları (plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir)
create or replace function public.update_clinic(p_id uuid, p_name text, p_profession text, p_days smallint[],
  p_start time, p_end time, p_booking boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_end <= p_start then raise exception 'Bitiş saati başlangıçtan sonra olmalı'; end if;
  update clinics set name = trim(p_name), profession = p_profession, work_days = p_days,
    work_start = p_start, work_end = p_end, booking_enabled = p_booking
  where id = p_id and owner_id = auth.uid();
end $$;

-- ===== Online randevu sayfası (giriş yapmamış danışanlar) =====

-- Ofisin herkese açık bilgileri ve online alınabilen hizmetler
create or replace function public.public_clinic(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', c.name, 'profession', c.profession, 'work_days', c.work_days,
    'work_start', c.work_start, 'work_end', c.work_end,
    'active', coalesce(c.paid_until > now(), false) or (c.plan = 'trial' and c.trial_ends_at > now()),
    'services', coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name, 'minutes', s.minutes, 'price', s.price) order by s.price)
                 from services s where s.clinic_id = c.id and s.active and s.online), '[]'::json))
  from clinics c where c.slug = p_slug and c.booking_enabled;
$$;

-- Dolu saat aralıkları (kimin olduğu gösterilmez)
create or replace function public.public_busy(p_slug text, p_from timestamptz, p_to timestamptz)
returns table(starts_at timestamptz, ends_at timestamptz) language sql stable security definer set search_path = public as $$
  select a.starts_at, a.ends_at from appointments a join clinics c on c.id = a.clinic_id
  where c.slug = p_slug and c.booking_enabled and a.status in ('talep','planli','geldi')
    and a.starts_at < p_to and a.ends_at > p_from
    and p_to - p_from <= interval '62 days';
$$;

-- Danışanın online randevu talebi: ofis onaylayınca "planlı" olur
create or replace function public.request_appointment(p_slug text, p_service uuid, p_starts timestamptz,
  p_name text, p_phone text, p_email text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare c clinics; s services; cl uuid; local timestamp; ph text;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  ph := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(ph) < 10 then return 'eksik'; end if;
  select * into c from clinics where slug = p_slug and booking_enabled;
  if not found or not (coalesce(c.paid_until > now(), false) or (c.plan = 'trial' and c.trial_ends_at > now())) then return 'kapali'; end if;
  select * into s from services where id = p_service and clinic_id = c.id and active and online;
  if not found then return 'eksik'; end if;
  if p_starts < now() + interval '1 hour' or p_starts > now() + interval '60 days' then return 'tarih'; end if;
  local := p_starts at time zone 'Europe/Istanbul';
  if not ((extract(isodow from local)::int - 1) = any(c.work_days))
     or local::time < c.work_start or (local + make_interval(mins => s.minutes))::time > c.work_end
     or (local + make_interval(mins => s.minutes))::date <> local::date then
    return 'tarih';
  end if;
  -- Kötüye kullanım sınırı: aynı telefondan 24 saatte en fazla 3 bekleyen talep
  if (select count(*) from appointments a join clients x on x.id = a.client_id
      where a.clinic_id = c.id and a.status = 'talep' and a.created_at > now() - interval '24 hours'
        and right(regexp_replace(coalesce(x.phone, ''), '[^0-9]', '', 'g'), 10) = ph) >= 3 then
    return 'limit';
  end if;
  select id into cl from clients where clinic_id = c.id and right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = ph limit 1;
  if cl is null then
    insert into clients(clinic_id, name, phone, email, consent_at, source)
      values (c.id, left(trim(p_name), 100), left(trim(p_phone), 30), nullif(left(trim(coalesce(p_email, '')), 120), ''), now(), 'online')
      returning id into cl;
  else
    update clients set consent_at = coalesce(consent_at, now()) where id = cl;
  end if;
  begin
    insert into appointments(clinic_id, client_id, service_id, title, starts_at, ends_at, price, status)
      values (c.id, cl, s.id, s.name, p_starts, p_starts + make_interval(mins => s.minutes), s.price, 'talep');
  exception when exclusion_violation then
    return 'dolu';
  end;
  return 'ok';
end $$;

grant execute on function public.create_clinic(text, text) to authenticated;
grant execute on function public.update_clinic(uuid, text, text, smallint[], time, time, boolean) to authenticated;
grant execute on function public.public_clinic(text) to anon, authenticated;
grant execute on function public.public_busy(text, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.request_appointment(text, uuid, timestamptz, text, text, text, boolean) to anon, authenticated;
revoke execute on function public.is_clinic_user(uuid) from anon;
revoke execute on function public.is_clinic_expert(uuid) from anon;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
