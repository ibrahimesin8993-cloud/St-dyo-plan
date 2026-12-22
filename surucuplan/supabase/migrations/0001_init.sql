-- SürücüPlan: sürücü kursları için çok kiracılı kursiyer / direksiyon dersi / sınav / taksit şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Sağlık raporu ve adli sicil gibi özel nitelikli belgelerin İÇERİĞİ TUTULMAZ:
-- yalnızca "belge teslim alındı" tarihi kaydedilir ve bunu sadece büro (owner / staff) görür.

create extension if not exists btree_gist with schema extensions;

-- Sürücü kursları (kiracılar)
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique,
  phone text,
  city text,
  booking_enabled boolean not null default true,                              -- online ön kayıt sayfası açık mı
  work_days smallint[] not null default '{0,1,2,3,4,5,6}',                    -- 0 = Pazartesi
  open_from smallint not null default 8 check (open_from between 7 and 22),   -- takvimin ilk saati
  open_to smallint not null default 20 check (open_to between 8 and 23),      -- takvimin son saati
  extra_price numeric(12,2) not null default 1200 check (extra_price >= 0),   -- ilave direksiyon dersi (1 saat)
  plan text not null default 'trial' check (plan in ('trial','tek','pro','kurum','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  check (open_to > open_from)
);

-- Kurs çalışanları: owner (kurucu), staff (büro), instructor (usta öğretici: ödeme ve evrak göremez)
create table public.school_users (
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff','instructor')),
  primary key (school_id, user_id)
);

-- Kurs paketleri (ör. "B sınıfı manuel"): kayıtta kursiyere kopyalanır
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  license text not null default 'B' check (char_length(license) between 1 and 10),
  drive_hours int not null default 14 check (drive_hours between 0 and 60),   -- zorunlu direksiyon ders saati
  price numeric(12,2) not null default 0 check (price >= 0),
  online boolean not null default true,
  active boolean not null default true,
  sort int not null default 0,
  unique (school_id, id)
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  plate text not null check (char_length(plate) between 2 and 15),
  model text check (char_length(model) <= 60),
  gearbox text not null default 'manuel' check (gearbox in ('manuel','otomatik')),
  inspection_until date,                         -- muayene bitişi
  insurance_until date,                          -- trafik sigortası bitişi
  active boolean not null default true,
  unique (school_id, id),
  unique (school_id, plate)
);

create table public.instructors (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  phone text,
  vehicle_id uuid,                               -- genelde kullandığı araç
  active boolean not null default true,
  sort int not null default 0,
  unique (school_id, id),
  foreign key (school_id, vehicle_id) references public.vehicles(school_id, id) on delete set null (vehicle_id)
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  package_id uuid,
  name text not null check (char_length(name) between 2 and 100),
  phone text,
  email text,
  birth_date date,
  guardian_name text,                            -- 18 yaşından küçükse veli / vasi
  guardian_phone text,
  license text not null default 'B',
  drive_hours int not null default 14 check (drive_hours between 0 and 60),
  term text check (char_length(term) <= 40),     -- dönem / grup (ör. "Ocak 2027")
  status text not null default 'aktif' check (status in ('aday','aktif','mezun','ayrildi')),
  consent_at timestamptz,                        -- KVKK aydınlatma + WhatsApp iletişim izni
  source text not null default 'panel' check (source in ('panel','online')),
  note text check (char_length(note) <= 500),    -- idari not (sağlık / sabıka bilgisi yazılmaz)
  created_at timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, package_id) references public.packages(school_id, id) on delete set null (package_id)
);
create index on public.students (school_id, status);
create index on public.students (school_id, phone);

-- Kursiyerin kendi bilgi sayfası (/d/<token>) bağlantısı. Ayrı tabloda: usta öğretici göremez.
create table public.student_links (
  student_id uuid primary key,
  school_id uuid not null references public.schools(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade
);

-- Teslim alınan evrak (yalnızca türü ve tarihi; belgenin kendisi ya da içeriği saklanmaz)
create table public.documents (
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  kind text not null check (kind in ('kimlik','ogrenim','foto','saglik','sabika','muvafakat')),
  received_on date not null default current_date,
  primary key (student_id, kind),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade
);

-- Direksiyon dersleri: her satır 1 ders saati (50 dk ders, 10 dk ara)
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  instructor_id uuid not null,
  vehicle_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at = starts_at + interval '50 minutes'),   -- tetikleyici doldurur
  kind text not null default 'egitim' check (kind in ('egitim','ilave')),     -- ilave: ayrıca ücretli
  night boolean not null default false,                                       -- gece uygulaması
  price numeric(12,2) not null default 0 check (price >= 0),                  -- yalnızca ilave derste
  status text not null default 'planli' check (status in ('planli','geldi','gelmedi','iptal')),
  note text check (char_length(note) <= 500),                                 -- ör. "park çalışıldı"
  created_at timestamptz not null default now(),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade,
  foreign key (school_id, instructor_id) references public.instructors(school_id, id),
  foreign key (school_id, vehicle_id) references public.vehicles(school_id, id) on delete set null (vehicle_id),
  -- Aynı anda aynı usta öğretici, araç ya da kursiyer iki derste olamaz (iptal ve gelmedi hariç)
  constraint no_overlap_instructor exclude using gist (instructor_id with =, tstzrange(starts_at, ends_at) with &&) where (status in ('planli','geldi')),
  constraint no_overlap_vehicle exclude using gist (vehicle_id with =, tstzrange(starts_at, ends_at) with &&) where (status in ('planli','geldi')),
  constraint no_overlap_student exclude using gist (student_id with =, tstzrange(starts_at, ends_at) with &&) where (status in ('planli','geldi'))
);
create index on public.lessons (school_id, starts_at);
create index on public.lessons (student_id, starts_at);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  kind text not null check (kind in ('teorik','direksiyon')),
  date date not null,
  time time,
  place text check (char_length(place) <= 120),
  result text not null default 'bekliyor' check (result in ('bekliyor','gecti','kaldi','girmedi')),
  created_at timestamptz not null default now(),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade
);
create index on public.exams (school_id, date);
create index on public.exams (student_id);
-- Bir kursiyerin aynı türde tek bekleyen sınavı olabilir
create unique index exams_one_pending on public.exams (student_id, kind) where (result = 'bekliyor');

-- Taksitler (peşinat dahil) ve ödemeler
create table public.installments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  due_date date not null,
  amount numeric(12,2) not null check (amount > 0),
  note text check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade
);
create index on public.installments (school_id, due_date);
create index on public.installments (student_id, due_date);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Nakit' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default current_date,
  created_at timestamptz not null default now(),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade
);
create index on public.payments (school_id, date);
create index on public.payments (student_id);

-- ===== Yetki yardımcıları =====
create or replace function public.is_school_user(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from school_users where school_id = sid and user_id = auth.uid());
$$;
create or replace function public.is_school_office(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from school_users where school_id = sid and user_id = auth.uid() and role in ('owner','staff'));
$$;
create or replace function public.is_school_owner(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from school_users where school_id = sid and user_id = auth.uid() and role = 'owner');
$$;
-- Abonelik ya da deneme süresi devam ediyor mu? (paid_until boşsa false döner, null değil)
create or replace function public.school_active(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(paid_until > now(), false) or (plan = 'trial' and trial_ends_at > now()) from schools where id = sid), false);
$$;

-- Ders kuralları: 07:00-23:00 arası ve bir kursiyere günde en fazla 2 direksiyon dersi
create or replace function public.check_lesson()
returns trigger language plpgsql security definer set search_path = public as $$
declare l timestamp := new.starts_at at time zone 'Europe/Istanbul'; used int;
begin
  new.ends_at := new.starts_at + interval '50 minutes';
  if new.status not in ('planli','geldi') then return new; end if;
  if l::time < '07:00' or l::time > '22:10' then
    raise exception 'saat_siniri' using errcode = 'DL002';
  end if;
  perform 1 from students where id = new.student_id for update; -- aynı anda iki kayıt sınırı aşamasın
  select count(*) into used from lessons
    where student_id = new.student_id and id <> new.id and status in ('planli','geldi')
      and (starts_at at time zone 'Europe/Istanbul')::date = l::date;
  if used >= 2 then
    raise exception 'gunluk_sinir' using errcode = 'DL001';
  end if;
  return new;
end $$;
create trigger lessons_rules before insert or update on public.lessons
  for each row execute function public.check_lesson();

-- Her yeni kursiyere bilgi sayfası bağlantısı üret
create or replace function public.make_student_link()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into student_links(student_id, school_id) values (new.id, new.school_id);
  return new;
end $$;
create trigger students_link after insert on public.students for each row execute function public.make_student_link();

-- ===== Satır düzeyinde güvenlik =====
-- Okuma: kendi kursu. Yazma: kendi kursu + abonelik aktif (deneme bitince veritabanı da salt okunur).
do $$
declare t text;
begin
  foreach t in array array['schools','school_users','packages','vehicles','instructors','students','student_links','documents','lessons','exams','installments','payments'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  -- Herkes okur, büro yazar
  foreach t in array array['packages','vehicles','instructors','students','exams'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_school_user(school_id))', t);
  end loop;
  -- Yalnızca büro okur
  foreach t in array array['student_links','documents','installments','payments'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_school_office(school_id))', t);
  end loop;
  foreach t in array array['packages','vehicles','instructors','students','exams','student_links','documents','installments','payments'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_school_office(school_id) and public.school_active(school_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_school_office(school_id) and public.school_active(school_id)) with check (public.is_school_office(school_id) and public.school_active(school_id))', t);
  end loop;
  foreach t in array array['packages','vehicles','instructors','exams','documents','lessons','installments','payments'] loop
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_school_office(school_id) and public.school_active(school_id))', t);
  end loop;
end $$;
create policy schools_read on public.schools for select using (public.is_school_user(id));
create policy su_read on public.school_users for select using (user_id = auth.uid() or public.is_school_user(school_id));
-- Usta öğretici ders ekleyebilir ve durumunu işaretleyebilir, silemez
create policy lessons_read on public.lessons for select using (public.is_school_user(school_id));
create policy lessons_ins on public.lessons for insert with check (public.is_school_user(school_id) and public.school_active(school_id));
create policy lessons_upd on public.lessons for update using (public.is_school_user(school_id) and public.school_active(school_id))
  with check (public.is_school_user(school_id) and public.school_active(school_id));
-- Kursiyeri kalıcı silmeyi (KVKK silme talebi) yalnızca kurucu yapar; deneme bitmiş olsa da yapabilir
create policy students_del on public.students for delete using (public.is_school_owner(school_id));

-- Kursiyer özeti: ders saatleri, sınav hakları, bakiye. RLS geçerlidir (security_invoker):
-- usta öğretici taksit, ödeme ve evrak satırlarını okuyamadığı için bu sütunlar ona dolu gelmez.
create view public.student_summary with (security_invoker = true) as
select s.id as student_id, s.school_id,
  l.done, l.planned, l.night, l.extra_done,
  e.theory_passed, e.drive_passed, e.theory_used, e.drive_used,
  d.docs, i.total + l.extra_charge as total, i.due + l.extra_charge as due, p.paid,
  i.due + l.extra_charge - p.paid as overdue
from students s
cross join lateral (
  select count(*) filter (where status = 'geldi' and kind = 'egitim')::int as done,
    count(*) filter (where status = 'planli')::int as planned,
    count(*) filter (where status = 'geldi' and night)::int as night,
    count(*) filter (where status = 'geldi' and kind = 'ilave')::int as extra_done,
    coalesce(sum(price) filter (where status = 'geldi' and kind = 'ilave'), 0) as extra_charge
  from lessons where student_id = s.id) l
cross join lateral (
  select coalesce(bool_or(result = 'gecti') filter (where kind = 'teorik'), false) as theory_passed,
    coalesce(bool_or(result = 'gecti') filter (where kind = 'direksiyon'), false) as drive_passed,
    count(*) filter (where kind = 'teorik' and result <> 'bekliyor')::int as theory_used,
    count(*) filter (where kind = 'direksiyon' and result <> 'bekliyor')::int as drive_used
  from exams where student_id = s.id) e
cross join lateral (select count(*)::int as docs from documents where student_id = s.id) d
cross join lateral (
  select coalesce(sum(amount), 0) as total,
    coalesce(sum(amount) filter (where due_date <= (now() at time zone 'Europe/Istanbul')::date), 0) as due
  from installments where student_id = s.id) i
cross join lateral (select coalesce(sum(amount), 0) as paid from payments where student_id = s.id) p;

-- ===== Kurulum ve ayarlar =====
-- Türkçe karakterleri sadeleştirip adres kısaltması (slug) üretir
create or replace function public.make_slug(p text)
returns text language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(
    translate(lower(p), 'çğıöşüâîûİı', 'cgiosuaiuii'), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.create_school(p_name text, p_city text, p_phone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid; s text;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  if exists (select 1 from school_users where user_id = auth.uid()) then raise exception 'Zaten bir kursa bağlısın'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'kurs'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into schools(name, owner_id, slug, city, phone)
    values (trim(p_name), auth.uid(), s, nullif(left(trim(coalesce(p_city, '')), 60), ''), nullif(left(trim(coalesce(p_phone, '')), 30), ''))
    returning id into sid;
  insert into school_users(school_id, user_id, role) values (sid, auth.uid(), 'owner');
  return sid;
end $$;

-- Plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir
create or replace function public.update_school(p_id uuid, p_name text, p_city text, p_phone text, p_days smallint[],
  p_from smallint, p_to smallint, p_extra numeric, p_booking boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update schools set name = trim(p_name), city = nullif(left(trim(coalesce(p_city, '')), 60), ''),
    phone = nullif(left(trim(coalesce(p_phone, '')), 30), ''), work_days = p_days, open_from = p_from, open_to = p_to,
    extra_price = coalesce(p_extra, 0), booking_enabled = p_booking
  where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'Yetki yok'; end if;
end $$;

-- Toplu ders planı: seçilen günlerde aynı saatte, p_count ders bitene kadar yerleştirir.
-- Dolu günler atlanır ve listelenir. security invoker: RLS geçerlidir.
create or replace function public.plan_lessons(p_student uuid, p_instructor uuid, p_vehicle uuid, p_days smallint[],
  p_time time, p_per_day int, p_count int, p_from date, p_night boolean)
returns json language plpgsql security invoker set search_path = public as $$
declare st students; d date; ts timestamptz; made int := 0; skipped text[] := '{}'; last date; ok boolean;
begin
  if p_count is null or p_count < 1 or p_count > 40 or p_per_day is null or p_per_day not in (1, 2) or coalesce(cardinality(p_days), 0) = 0 then
    raise exception 'Gün, günlük ders ve toplam ders sayısını kontrol et';
  end if;
  select * into st from students where id = p_student;
  if not found then raise exception 'Kursiyer bulunamadı'; end if;
  d := greatest(p_from, (now() at time zone 'Europe/Istanbul')::date);
  for i in 0..120 loop
    exit when made >= p_count;
    if (extract(isodow from d)::int - 1) = any(p_days) then
      ok := true;
      for j in 0..p_per_day - 1 loop
        exit when made >= p_count;
        ts := (d + p_time + make_interval(hours => j)) at time zone 'Europe/Istanbul';
        if ts > now() then
          begin
            insert into lessons(school_id, student_id, instructor_id, vehicle_id, starts_at, night)
              values (st.school_id, st.id, p_instructor, p_vehicle, ts, coalesce(p_night, false));
            made := made + 1; last := d;
          exception when exclusion_violation or sqlstate 'DL001' then
            ok := false;
          end;
        end if;
      end loop;
      if not ok then skipped := skipped || to_char(d, 'YYYY-MM-DD'); end if;
    end if;
    d := d + 1;
  end loop;
  return json_build_object('made', made, 'skipped', skipped, 'last', last);
end $$;

-- ===== Giriş yapmadan kullanılan sayfalar =====

-- Kursun herkese açık bilgileri ve ön kayda açık paketler
create or replace function public.public_school(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', s.name, 'phone', s.phone, 'city', s.city, 'active', school_active(s.id),
    'packages', coalesce((select json_agg(json_build_object('id', p.id, 'name', p.name, 'license', p.license,
        'drive_hours', p.drive_hours, 'price', p.price) order by p.sort, p.name)
      from packages p where p.school_id = s.id and p.active and p.online), '[]'::json))
  from schools s where s.slug = p_slug and s.booking_enabled;
$$;

-- Online ön kayıt: kursiyer "aday" olarak düşer, büro arayıp kaydı tamamlar
create or replace function public.request_registration(p_slug text, p_package uuid, p_name text, p_phone text,
  p_email text, p_guardian text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare s schools; p packages; ph text;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  ph := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(ph) < 10 then return 'eksik'; end if;
  select * into s from schools where slug = p_slug and booking_enabled;
  if not found or not school_active(s.id) then return 'kapali'; end if;
  select * into p from packages where id = p_package and school_id = s.id and active and online;
  if not found then return 'eksik'; end if;
  perform pg_advisory_xact_lock(hashtext(s.id::text || ph)); -- aynı numaradan eşzamanlı istekler sınırı aşamasın
  if exists (select 1 from students where school_id = s.id and status = 'aday' and package_id = p.id
      and lower(name) = lower(trim(p_name)) and right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = ph) then
    return 'zaten';
  end if;
  -- Kötüye kullanım sınırı: aynı telefondan 24 saatte en fazla 3 başvuru
  if (select count(*) from students where school_id = s.id and source = 'online' and created_at > now() - interval '24 hours'
      and right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = ph) >= 3 then
    return 'limit';
  end if;
  insert into students(school_id, package_id, name, phone, email, guardian_name, license, drive_hours, status, consent_at, source)
    values (s.id, p.id, left(trim(p_name), 100), left(trim(p_phone), 30), nullif(left(trim(coalesce(p_email, '')), 120), ''),
            nullif(left(trim(coalesce(p_guardian, '')), 100), ''), p.license, p.drive_hours, 'aday', now(), 'online');
  return 'ok';
end $$;

-- Kursiyerin kendi bilgi sayfası: tahmin edilemez bağlantı ile yalnızca kendi kaydı.
-- Telefon, e-posta, doğum tarihi, veli ve not alanları dönmez.
create or replace function public.public_student(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', st.name, 'license', st.license, 'status', st.status, 'drive_hours', st.drive_hours,
    'school', s.name, 'school_phone', s.phone,
    'minor', coalesce(st.birth_date > (now() at time zone 'Europe/Istanbul')::date - interval '18 years', st.guardian_name is not null),
    'done', x.done, 'total', x.total, 'paid', x.paid, 'overdue', x.overdue,
    'docs', coalesce((select json_agg(d.kind) from documents d where d.student_id = st.id), '[]'::json),
    'lessons', coalesce((select json_agg(json_build_object('starts_at', l.starts_at, 'ends_at', l.ends_at, 'status', l.status,
        'instructor', i.name, 'plate', v.plate) order by l.starts_at)
      from lessons l join instructors i on i.id = l.instructor_id left join vehicles v on v.id = l.vehicle_id
      where l.student_id = st.id and l.status = 'planli' and l.ends_at > now()), '[]'::json),
    'exams', coalesce((select json_agg(json_build_object('kind', e.kind, 'date', e.date, 'time', e.time, 'place', e.place, 'result', e.result) order by e.date)
      from exams e where e.student_id = st.id), '[]'::json),
    'installments', coalesce((select json_agg(json_build_object('due_date', n.due_date, 'amount', n.amount) order by n.due_date)
      from installments n where n.student_id = st.id), '[]'::json))
  from student_links k join students st on st.id = k.student_id join schools s on s.id = st.school_id
    join student_summary x on x.student_id = st.id
  where k.token = p_token and school_active(s.id) and st.status <> 'ayrildi';
$$;

-- ===== Yetkiler =====
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_school_user(uuid), public.is_school_office(uuid), public.is_school_owner(uuid), public.school_active(uuid) to authenticated;
grant execute on function public.create_school(text, text, text) to authenticated;
grant execute on function public.update_school(uuid, text, text, text, smallint[], smallint, smallint, numeric, boolean) to authenticated;
grant execute on function public.plan_lessons(uuid, uuid, uuid, smallint[], time, int, int, date, boolean) to authenticated;
grant execute on function public.public_school(text), public.public_student(uuid),
  public.request_registration(text, uuid, text, text, text, text, boolean) to anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
