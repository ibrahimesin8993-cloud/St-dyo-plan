-- KuaförPlan: kuaför ve berberler için çok kiracılı randevu, personel ve prim takip şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Not: Bu uygulama sağlık verisi (özel nitelikli kişisel veri) İŞLEMEZ; müşteri notlarına sağlık bilgisi yazılmamalıdır.

create extension if not exists btree_gist with schema extensions;

-- Salonlar (kiracılar)
create table public.salons (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'kuafor' check (kind in ('kuafor','berber','unisex')),
  slug text not null unique,
  booking_enabled boolean not null default true,
  work_days smallint[] not null default '{0,1,2,3,4,5}', -- 0 = Pazartesi
  work_start time not null default '09:00',
  work_end time not null default '20:00',
  loyalty_every int not null default 0 check (loyalty_every between 0 and 50), -- 0 = kapalı; ör. 10 → her 10 ziyarette 1 hediye
  loyalty_reward text not null default 'Ücretsiz hizmet' check (char_length(loyalty_reward) <= 80),
  plan text not null default 'trial' check (plan in ('trial','tek','salon','zincir','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Panel kullanıcıları: owner (salon sahibi), calisan (ayarları değiştiremez, primleri göremez)
create table public.salon_users (
  salon_id uuid not null references public.salons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','calisan')),
  primary key (salon_id, user_id)
);

-- Personel (kuaför, berber, kalfa): randevular personele göre verilir
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  phone text,
  commission numeric(5,2) not null default 0 check (commission between 0 and 100), -- hizmet cirosundan prim yüzdesi
  work_days smallint[] not null default '{0,1,2,3,4,5}',
  online boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.staff (salon_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  minutes int not null check (minutes between 10 and 480),
  price numeric(12,2) not null default 0 check (price >= 0),
  online boolean not null default true,
  active boolean not null default true
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  phone text,
  birth_date date,                 -- doğum günü mesajı için (isteğe bağlı)
  consent_at timestamptz,          -- KVKK aydınlatma + iletişim izni alındığı an
  source text not null default 'panel' check (source in ('panel','online')),
  note text,                       -- tercih / renk formülü notu (sağlık bilgisi yazılmaz)
  created_at timestamptz not null default now()
);
create index on public.customers (salon_id, phone);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  staff_id uuid not null references public.staff(id), -- personel silinmez, pasife alınır
  service_id uuid references public.services(id) on delete set null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  reward boolean not null default false, -- sadakat hediyesi olarak verildi (ücretsiz)
  status text not null default 'planli' check (status in ('talep','planli','geldi','gelmedi','iptal')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Aynı personelin çakışan randevusu olamaz (iptal ve gelmedi hariç)
  constraint no_overlap exclude using gist (
    staff_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status in ('talep','planli','geldi'))
);
create index on public.appointments (salon_id, starts_at);
create index on public.appointments (customer_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Kart' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.payments (salon_id, date);

-- Personel ve randevu aynı salona ait olmalı (başka salonun personeline randevu yazılamaz)
create or replace function public.check_appt_refs()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from staff where id = new.staff_id and salon_id = new.salon_id)
     or not exists (select 1 from customers where id = new.customer_id and salon_id = new.salon_id)
     or (new.service_id is not null and not exists (select 1 from services where id = new.service_id and salon_id = new.salon_id)) then
    raise exception 'Kayıtlar aynı salona ait değil';
  end if;
  return new;
end $$;
create trigger appt_refs before insert or update on public.appointments
  for each row execute function public.check_appt_refs();

create or replace function public.check_payment_ref()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from customers where id = new.customer_id and salon_id = new.salon_id) then
    raise exception 'Müşteri bu salona ait değil';
  end if;
  return new;
end $$;
create trigger payment_ref before insert or update on public.payments
  for each row execute function public.check_payment_ref();

-- Yetki yardımcıları
create or replace function public.is_salon_user(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from salon_users where salon_id = sid and user_id = auth.uid());
$$;
create or replace function public.is_salon_owner(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from salon_users where salon_id = sid and user_id = auth.uid() and role = 'owner');
$$;
-- Deneme veya ödenmiş dönem devam ediyor mu?
create or replace function public.salon_active(s public.salons)
returns boolean language sql stable set search_path = public as $$
  select coalesce(s.paid_until > now(), false) or (s.plan = 'trial' and s.trial_ends_at > now());
$$;

-- Satır düzeyinde güvenlik: her salon yalnızca kendi verisini görür
alter table public.salons enable row level security;
alter table public.salon_users enable row level security;
alter table public.staff enable row level security;
alter table public.services enable row level security;
alter table public.customers enable row level security;
alter table public.appointments enable row level security;
alter table public.payments enable row level security;

create policy salons_read on public.salons for select using (public.is_salon_user(id));
create policy su_read on public.salon_users for select using (user_id = auth.uid() or public.is_salon_user(salon_id));

-- Personeli ve hizmetleri herkes görür, yalnızca salon sahibi değiştirir (prim oranı dahil)
create policy staff_read on public.staff for select using (public.is_salon_user(salon_id));
create policy staff_write on public.staff for all using (public.is_salon_owner(salon_id)) with check (public.is_salon_owner(salon_id));
create policy services_read on public.services for select using (public.is_salon_user(salon_id));
create policy services_write on public.services for all using (public.is_salon_owner(salon_id)) with check (public.is_salon_owner(salon_id));

do $$
declare t text;
begin
  foreach t in array array['customers','appointments','payments'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_salon_user(salon_id)) with check (public.is_salon_user(salon_id))', t);
  end loop;
end $$;

-- Türkçe karakterleri sadeleştirip adres kısaltması (slug) üretir
create or replace function public.make_slug(p text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(lower(p), 'çğıöşüâîûİı', 'cgiosuaiuii'), '[^a-z0-9]+', '-', 'g'));
$$;

-- Yeni salon oluştur (kayıttan sonra). İlk personel salon sahibinin kendisidir.
create or replace function public.create_salon(p_name text, p_kind text, p_staff_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid; s text;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'salon'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into salons(name, owner_id, kind, slug)
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'kuafor'), s) returning id into sid;
  insert into salon_users(salon_id, user_id, role) values (sid, auth.uid(), 'owner');
  insert into staff(salon_id, name) values (sid, coalesce(nullif(trim(p_staff_name), ''), 'Usta'));
  return sid;
end $$;

-- Salon ayarları (plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir)
create or replace function public.update_salon(p_id uuid, p_name text, p_kind text, p_days smallint[],
  p_start time, p_end time, p_booking boolean, p_loyalty int, p_reward text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_end <= p_start then raise exception 'Bitiş saati başlangıçtan sonra olmalı'; end if;
  update salons set name = trim(p_name), kind = p_kind, work_days = p_days,
    work_start = p_start, work_end = p_end, booking_enabled = p_booking,
    loyalty_every = coalesce(p_loyalty, 0), loyalty_reward = coalesce(nullif(trim(p_reward), ''), 'Ücretsiz hizmet')
  where id = p_id and owner_id = auth.uid();
end $$;

-- ===== Online randevu sayfası (giriş yapmamış müşteriler) =====

-- Salonun herkese açık bilgileri, online hizmetler ve personel (telefon/prim gösterilmez)
create or replace function public.public_salon(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', s.name, 'kind', s.kind, 'work_days', s.work_days,
    'work_start', s.work_start, 'work_end', s.work_end,
    'active', public.salon_active(s),
    'services', coalesce((select json_agg(json_build_object('id', v.id, 'name', v.name, 'minutes', v.minutes, 'price', v.price) order by v.price)
                 from services v where v.salon_id = s.id and v.active and v.online), '[]'::json),
    'staff', coalesce((select json_agg(json_build_object('id', p.id, 'name', p.name, 'work_days', p.work_days) order by p.created_at)
                 from staff p where p.salon_id = s.id and p.active and p.online), '[]'::json))
  from salons s where s.slug = p_slug and s.booking_enabled;
$$;

-- Dolu saat aralıkları personel bazında (müşterinin kim olduğu gösterilmez)
create or replace function public.public_busy(p_slug text, p_from timestamptz, p_to timestamptz)
returns table(staff_id uuid, starts_at timestamptz, ends_at timestamptz) language sql stable security definer set search_path = public as $$
  select a.staff_id, a.starts_at, a.ends_at from appointments a join salons s on s.id = a.salon_id
  where s.slug = p_slug and s.booking_enabled and a.status in ('talep','planli','geldi')
    and a.starts_at < p_to and a.ends_at > p_from
    and p_to - p_from <= interval '62 days';
$$;

-- Müşterinin online randevu talebi: salon onaylayınca "planlı" olur.
-- p_staff boşsa ("fark etmez") o saatte boş olan ilk personele yazılır.
create or replace function public.request_appointment(p_slug text, p_service uuid, p_staff uuid, p_starts timestamptz,
  p_name text, p_phone text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare s salons; v services; st record; cu uuid; local timestamp; ph text; dow int; placed boolean := false;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  ph := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(ph) < 10 then return 'eksik'; end if;
  select * into s from salons where slug = p_slug and booking_enabled;
  if not found or not public.salon_active(s) then return 'kapali'; end if;
  select * into v from services where id = p_service and salon_id = s.id and active and online;
  if not found then return 'eksik'; end if;
  if p_starts < now() + interval '30 minutes' or p_starts > now() + interval '60 days' then return 'tarih'; end if;
  local := p_starts at time zone 'Europe/Istanbul';
  dow := extract(isodow from local)::int - 1;
  if not (dow = any(s.work_days))
     or local::time < s.work_start or (local + make_interval(mins => v.minutes))::time > s.work_end
     or (local + make_interval(mins => v.minutes))::date <> local::date then
    return 'tarih';
  end if;
  if p_staff is not null and not exists (select 1 from staff where id = p_staff and salon_id = s.id and active and online) then
    return 'eksik';
  end if;
  -- Kötüye kullanım sınırı: aynı telefondan 24 saatte en fazla 3 bekleyen talep
  if (select count(*) from appointments a join customers x on x.id = a.customer_id
      where a.salon_id = s.id and a.status = 'talep' and a.created_at > now() - interval '24 hours'
        and right(regexp_replace(coalesce(x.phone, ''), '[^0-9]', '', 'g'), 10) = ph) >= 3 then
    return 'limit';
  end if;
  -- Müşteri kaydı ve randevu birlikte: hiçbir personel boş değilse müşteri kaydı da geri alınır
  begin
  select id into cu from customers where salon_id = s.id and right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = ph limit 1;
  if cu is null then
    insert into customers(salon_id, name, phone, consent_at, source)
      values (s.id, left(trim(p_name), 100), left(trim(p_phone), 30), now(), 'online')
      returning id into cu;
  else
    update customers set consent_at = coalesce(consent_at, now()) where id = cu;
  end if;
  for st in
    select id from staff
    where salon_id = s.id and active and online and dow = any(work_days)
      and (p_staff is null or id = p_staff)
    order by created_at
  loop
    begin
      insert into appointments(salon_id, customer_id, staff_id, service_id, title, starts_at, ends_at, price, status)
        values (s.id, cu, st.id, v.id, v.name, p_starts, p_starts + make_interval(mins => v.minutes), v.price, 'talep');
      placed := true;
      exit;
    exception when exclusion_violation then
      null; -- bu personel dolu, sıradakini dene
    end;
  end loop;
  if not placed then raise exception 'dolu' using errcode = 'P0D01'; end if;
  exception when sqlstate 'P0D01' then
    return 'dolu';
  end;
  return 'ok';
end $$;

grant execute on function public.create_salon(text, text, text) to authenticated;
grant execute on function public.update_salon(uuid, text, text, smallint[], time, time, boolean, int, text) to authenticated;
grant execute on function public.public_salon(text) to anon, authenticated;
grant execute on function public.public_busy(text, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.request_appointment(text, uuid, uuid, timestamptz, text, text, boolean) to anon, authenticated;
revoke execute on function public.is_salon_user(uuid) from anon;
revoke execute on function public.is_salon_owner(uuid) from anon;
revoke execute on function public.check_appt_refs() from anon, authenticated;
revoke execute on function public.check_payment_ref() from anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
