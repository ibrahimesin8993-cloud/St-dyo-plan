-- VetPlan: veteriner klinikleri ve pet kuaförler için çok kiracılı hasta (hayvan) takip şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).

create extension if not exists btree_gist with schema extensions;

-- Klinikler / pet kuaförler (kiracılar)
create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'veteriner' check (kind in ('veteriner','pet_kuafor','karma')),
  slug text not null unique,
  phone text,
  booking_enabled boolean not null default true,
  work_days smallint[] not null default '{0,1,2,3,4,5}', -- 0 = Pazartesi
  work_start time not null default '09:00',
  work_end time not null default '19:00',
  plan text not null default 'trial' check (plan in ('trial','tek','klinik','hastane','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Çalışanlar: owner (hesap sahibi), vet (veteriner hekim), assistant (resepsiyon / kuaför: muayene notlarını göremez)
create table public.clinic_users (
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','vet','assistant')),
  primary key (clinic_id, user_id)
);

-- Hizmetler. lane: hangi takvimde yer kaplar (hekim muayenesi ile kuaför aynı anda olabilir).
-- vaccine_days doluysa bu bir aşı hizmetidir: randevu "geldi" olunca aşı kaydı ve sonraki doz tarihi oluşur.
create table public.services (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  lane text not null default 'hekim' check (lane in ('hekim','kuafor')),
  minutes int not null check (minutes between 5 and 480),
  price numeric(12,2) not null default 0 check (price >= 0),
  vaccine_days int check (vaccine_days between 7 and 1095),
  online boolean not null default true,
  active boolean not null default true
);

-- Hayvan sahipleri
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  phone text,
  email text,
  address text,
  consent_at timestamptz,          -- KVKK aydınlatma + hatırlatma için iletişim izni alındığı an
  source text not null default 'panel' check (source in ('panel','online')),
  note text,
  created_at timestamptz not null default now()
);
create index on public.clients (clinic_id, phone);

-- Hayvanlar (hasta kartı)
create table public.pets (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  species text not null default 'kedi' check (species in ('kedi','kopek','kus','tavsan','kemirgen','surungen','diger')),
  breed text,
  sex text check (sex in ('disi','erkek')),
  neutered boolean not null default false,
  birth_date date,
  color text,
  microchip text check (microchip is null or microchip ~ '^[0-9]{9,15}$'),
  note text,                       -- alerji, huy (ör. "ısırabilir") gibi uyarılar
  deceased boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.pets (client_id);
create index on public.pets (clinic_id, microchip);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  pet_id uuid references public.pets(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  lane text not null default 'hekim' check (lane in ('hekim','kuafor')),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  status text not null default 'planli' check (status in ('talep','planli','geldi','gelmedi','iptal')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Aynı klinikte aynı takvimde (hekim / kuaför) çakışan randevu olamaz (iptal ve gelmedi hariç)
  constraint no_overlap exclude using gist (
    clinic_id with =, lane with =, tstzrange(starts_at, ends_at) with &&
  ) where (status in ('talep','planli','geldi'))
);
create index on public.appointments (clinic_id, starts_at);
create index on public.appointments (client_id);
create index on public.appointments (pet_id);

-- Aşı kayıtları ve sonraki doz tarihi (hatırlatma listesi buradan çıkar)
create table public.vaccinations (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  appointment_id uuid unique references public.appointments(id) on delete set null,
  vaccine text not null check (char_length(vaccine) between 1 and 80),
  given_on date not null default current_date,
  next_due date,
  lot text,                        -- seri / lot numarası
  reminded_at timestamptz,         -- sonraki doz için sahibine hatırlatma gönderildi
  created_at timestamptz not null default now(),
  check (next_due is null or next_due > given_on)
);
create index on public.vaccinations (clinic_id, next_due);
create index on public.vaccinations (pet_id, given_on desc);

-- Muayene notları: klinik kayıt. Yalnızca hekimler (owner/vet) görür.
create table public.exam_notes (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  date date not null default current_date,
  weight numeric(6,2) check (weight > 0 and weight < 1000),        -- kg
  temperature numeric(3,1) check (temperature between 30 and 45),  -- °C
  complaint text,                  -- şikâyet / anamnez
  findings text,                   -- bulgular
  diagnosis text,                  -- tanı
  treatment text,                  -- tedavi / reçete
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (char_length(coalesce(complaint,'') || coalesce(findings,'') || coalesce(diagnosis,'') || coalesce(treatment,'')) <= 20000)
);
create index on public.exam_notes (pet_id, date desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Kart' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);
create index on public.payments (clinic_id, date);

-- Başka kliniğin kayıtlarına bağlantı kurulamasın (RLS yalnızca clinic_id'yi denetler)
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(new);
begin
  if r ? 'client_id' and r->>'client_id' is not null
     and not exists (select 1 from clients where id = (r->>'client_id')::uuid and clinic_id = new.clinic_id) then
    raise exception 'Hayvan sahibi bu kliniğe ait değil';
  end if;
  if r ? 'pet_id' and r->>'pet_id' is not null
     and not exists (select 1 from pets where id = (r->>'pet_id')::uuid and clinic_id = new.clinic_id
                     and client_id = (r->>'client_id')::uuid) then
    raise exception 'Hayvan bu sahibe ait değil';
  end if;
  if r ? 'service_id' and r->>'service_id' is not null
     and not exists (select 1 from services where id = (r->>'service_id')::uuid and clinic_id = new.clinic_id) then
    raise exception 'Hizmet bu kliniğe ait değil';
  end if;
  if r ? 'appointment_id' and r->>'appointment_id' is not null
     and not exists (select 1 from appointments where id = (r->>'appointment_id')::uuid and clinic_id = new.clinic_id
                     and client_id = (r->>'client_id')::uuid) then
    raise exception 'Randevu bu sahibe ait değil';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['pets','appointments','vaccinations','exam_notes','payments'] loop
    execute format('create trigger %1$s_refs before insert or update on public.%1$s for each row execute function public.check_refs()', t);
  end loop;
end $$;

-- Hayvan başka bir sahibe aktarılırsa geçmiş kayıtları da onunla gitsin
create or replace function public.pet_owner_moved()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.client_id <> old.client_id then
    update appointments set client_id = new.client_id where pet_id = new.id;
    update vaccinations set client_id = new.client_id where pet_id = new.id;
    update exam_notes set client_id = new.client_id where pet_id = new.id;
  end if;
  return new;
end $$;
create trigger pets_owner_moved after update of client_id on public.pets
  for each row execute function public.pet_owner_moved();

-- Yetki yardımcıları
create or replace function public.is_clinic_user(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from clinic_users where clinic_id = cid and user_id = auth.uid());
$$;
create or replace function public.is_clinic_vet(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from clinic_users where clinic_id = cid and user_id = auth.uid() and role in ('owner','vet'));
$$;
-- Deneme veya ödenmiş dönem sürüyor mu? (paid_until boşsa ödenmemiş sayılır)
create or replace function public.clinic_active(c public.clinics)
returns boolean language sql stable set search_path = public as $$
  select coalesce(c.paid_until > now(), false) or (c.plan = 'trial' and c.trial_ends_at > now());
$$;

-- Satır düzeyinde güvenlik: her klinik yalnızca kendi verisini görür
alter table public.clinics enable row level security;
alter table public.clinic_users enable row level security;
alter table public.services enable row level security;
alter table public.clients enable row level security;
alter table public.pets enable row level security;
alter table public.appointments enable row level security;
alter table public.vaccinations enable row level security;
alter table public.exam_notes enable row level security;
alter table public.payments enable row level security;

create policy clinics_read on public.clinics for select using (public.is_clinic_user(id));
create policy cu_read on public.clinic_users for select using (user_id = auth.uid() or public.is_clinic_user(clinic_id));

do $$
declare t text;
begin
  foreach t in array array['services','clients','pets','appointments','vaccinations','payments'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_clinic_user(clinic_id)) with check (public.is_clinic_user(clinic_id))', t);
  end loop;
  execute 'create policy exam_notes_all on public.exam_notes for all using (public.is_clinic_vet(clinic_id)) with check (public.is_clinic_vet(clinic_id))';
end $$;

-- Her hayvanın her aşısından yalnızca son uygulanan kayıt (hatırlatma listesi). security_invoker: RLS geçerli kalır.
create view public.vaccine_due with (security_invoker = true) as
  select distinct on (v.pet_id, lower(v.vaccine)) v.*
  from public.vaccinations v join public.pets p on p.id = v.pet_id and not p.deceased
  order by v.pet_id, lower(v.vaccine), v.given_on desc, v.created_at desc;

-- Türkçe karakterleri sadeleştirip adres kısaltması (slug) üretir
create or replace function public.make_slug(p text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(lower(p), 'çğıöşüâîûİı', 'cgiosuaiuii'), '[^a-z0-9]+', '-', 'g'));
$$;

-- Yeni klinik oluştur (kayıttan sonra)
create or replace function public.create_clinic(p_name text, p_kind text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; s text;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  if exists (select 1 from clinic_users where user_id = auth.uid()) then raise exception 'Zaten bir kliniğin var'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'klinik'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into clinics(name, owner_id, kind, slug)
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'veteriner'), s) returning id into cid;
  insert into clinic_users(clinic_id, user_id, role) values (cid, auth.uid(), 'owner');
  return cid;
end $$;

-- Klinik ayarları (plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir)
create or replace function public.update_clinic(p_id uuid, p_name text, p_kind text, p_phone text, p_days smallint[],
  p_start time, p_end time, p_booking boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_end <= p_start then raise exception 'Bitiş saati başlangıçtan sonra olmalı'; end if;
  update clinics set name = trim(p_name), kind = p_kind, phone = nullif(trim(coalesce(p_phone, '')), ''),
    work_days = p_days, work_start = p_start, work_end = p_end, booking_enabled = p_booking
  where id = p_id and owner_id = auth.uid();
end $$;

-- ===== Online randevu sayfası (giriş yapmamış hayvan sahipleri) =====

-- Kliniğin herkese açık bilgileri ve online alınabilen hizmetler
create or replace function public.public_clinic(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', c.name, 'kind', c.kind, 'phone', c.phone, 'work_days', c.work_days,
    'work_start', c.work_start, 'work_end', c.work_end,
    'active', clinic_active(c),
    'services', coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name, 'minutes', s.minutes, 'price', s.price, 'lane', s.lane) order by s.lane, s.price)
                 from services s where s.clinic_id = c.id and s.active and s.online), '[]'::json))
  from clinics c where c.slug = p_slug and c.booking_enabled;
$$;

-- Seçilen hizmetin takvimindeki dolu saat aralıkları (kimin olduğu gösterilmez)
create or replace function public.public_busy(p_slug text, p_service uuid, p_from timestamptz, p_to timestamptz)
returns table(starts_at timestamptz, ends_at timestamptz) language sql stable security definer set search_path = public as $$
  select a.starts_at, a.ends_at from appointments a
    join clinics c on c.id = a.clinic_id
    join services s on s.id = p_service and s.clinic_id = c.id
  where c.slug = p_slug and c.booking_enabled and a.lane = s.lane and a.status in ('talep','planli','geldi')
    and a.starts_at < p_to and a.ends_at > p_from
    and p_to - p_from <= interval '62 days';
$$;

-- Online randevu talebi: klinik onaylayınca "planlı" olur. Sahip ve hayvan yoksa oluşturulur.
create or replace function public.request_appointment(p_slug text, p_service uuid, p_starts timestamptz,
  p_name text, p_phone text, p_email text, p_pet text, p_species text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare c clinics; s services; cl uuid; pt uuid; local timestamp; ph text; pn text;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  ph := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
  pn := left(trim(coalesce(p_pet, '')), 60);
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(ph) < 10 or pn = ''
     or coalesce(p_species, '') not in ('kedi','kopek','kus','tavsan','kemirgen','surungen','diger') then
    return 'eksik';
  end if;
  select * into c from clinics where slug = p_slug and booking_enabled;
  if not found or not clinic_active(c) then return 'kapali'; end if;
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
  -- Saat doluysa yeni sahip / hayvan kaydı da geri alınsın diye tek blokta
  begin
    select id into cl from clients where clinic_id = c.id
      and right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = ph order by created_at limit 1;
    if cl is null then
      insert into clients(clinic_id, name, phone, email, consent_at, source)
        values (c.id, left(trim(p_name), 100), left(trim(p_phone), 30), nullif(left(trim(coalesce(p_email, '')), 120), ''), now(), 'online')
        returning id into cl;
    else
      update clients set consent_at = coalesce(consent_at, now()) where id = cl;
    end if;
    select id into pt from pets where client_id = cl and lower(name) = lower(pn) and not deceased order by created_at limit 1;
    if pt is null then
      insert into pets(clinic_id, client_id, name, species) values (c.id, cl, pn, p_species) returning id into pt;
    end if;
    insert into appointments(clinic_id, client_id, pet_id, service_id, lane, title, starts_at, ends_at, price, status)
      values (c.id, cl, pt, s.id, s.lane, s.name, p_starts, p_starts + make_interval(mins => s.minutes), s.price, 'talep');
  exception when exclusion_violation then
    return 'dolu';
  end;
  return 'ok';
end $$;

revoke execute on function public.create_clinic(text, text) from public, anon;
revoke execute on function public.update_clinic(uuid, text, text, text, smallint[], time, time, boolean) from public, anon;
grant execute on function public.create_clinic(text, text) to authenticated;
grant execute on function public.update_clinic(uuid, text, text, text, smallint[], time, time, boolean) to authenticated;
grant execute on function public.public_clinic(text) to anon, authenticated;
grant execute on function public.public_busy(text, uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.request_appointment(text, uuid, timestamptz, text, text, text, text, text, boolean) to anon, authenticated;
revoke execute on function public.is_clinic_user(uuid) from public, anon;
revoke execute on function public.is_clinic_vet(uuid) from public, anon;
grant execute on function public.is_clinic_user(uuid) to authenticated;
grant execute on function public.is_clinic_vet(uuid) to authenticated;
revoke execute on function public.check_refs() from public, anon, authenticated;
revoke execute on function public.pet_owner_moved() from public, anon, authenticated;
revoke execute on function public.clinic_active(public.clinics) from public, anon;
grant execute on function public.clinic_active(public.clinics) to authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
