-- KreşPlan: anaokulu, kreş ve gündüz bakımevleri için çok kiracılı çocuk-veli / yoklama / aidat / duyuru şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Sağlık verisi (alerji, ilaç) özel nitelikli kişisel veridir: ayrı tabloda, yalnızca velinin açık rızasıyla
-- tutulur ve yalnızca kurucu/müdür (owner) ile çocuğun öğretmeni (teacher) görür. Büro (staff) göremez.

-- Okullar (kiracılar)
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique,
  phone text,
  city text,
  booking_enabled boolean not null default true,                    -- online ön kayıt sayfası açık mı
  show_fees boolean not null default true,                          -- ön kayıt sayfasında ücret görünsün mü
  work_days smallint[] not null default '{0,1,2,3,4}',              -- 0 = Pazartesi
  due_day smallint not null default 5 check (due_day between 1 and 28), -- aidatın son ödeme günü
  plan text not null default 'trial' check (plan in ('trial','tek','pro','kurum','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Sınıf / grup
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  ages text check (char_length(ages) <= 40),                        -- ör. "25-36 ay"
  teacher text check (char_length(teacher) <= 80),
  capacity int not null default 20 check (capacity between 1 and 100),
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0), -- liste ücreti; çocuğa özel ücret fee_plans'ta
  online boolean not null default true,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  unique (school_id, id)
);

-- Çalışanlar: owner (kurucu / müdür), staff (büro), teacher (öğretmen: para bilgisi göremez).
-- class_id doluysa öğretmen yalnızca o sınıfın çocuklarını görür; boşsa (joker öğretmen) hepsini görür.
create table public.school_users (
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff','teacher')),
  class_id uuid,
  primary key (school_id, user_id),
  foreign key (school_id, class_id) references public.classes(school_id, id)
);

create table public.children (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid,
  name text not null check (char_length(name) between 2 and 100),
  birth_date date,
  start_date date not null default (now() at time zone 'Europe/Istanbul')::date,
  status text not null default 'aktif' check (status in ('aday','aktif','mezun','ayrildi')),
  consent_at timestamptz,                        -- veli aydınlatıldı + WhatsApp iletişim izni
  photo_consent_at timestamptz,                  -- fotoğraf / video paylaşımı için ayrı açık rıza
  source text not null default 'panel' check (source in ('panel','online')),
  note text check (char_length(note) <= 500),    -- idari not (sağlık bilgisi yazılmaz)
  created_at timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete set null (class_id)
);
create index on public.children (school_id, status);
create index on public.children (class_id, status);

-- Veliler ve çocuğu teslim alabilecek kişiler. En küçük "sort" değerli kişiye mesaj gönderilir.
create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  child_id uuid not null,
  name text not null check (char_length(name) between 2 and 100),
  relation text not null default 'Anne' check (char_length(relation) between 1 and 30),
  phone text check (char_length(phone) <= 30),
  email text check (char_length(email) <= 120),
  can_pickup boolean not null default true,      -- çocuğu teslim alabilir mi
  sort int not null default 0,
  created_at timestamptz not null default now(),
  foreign key (school_id, child_id) references public.children(school_id, id) on delete cascade
);
create index on public.guardians (child_id, sort);

-- Sağlık bilgisi: yalnızca velinin açık rızası varsa satır oluşur (KVKK m.6)
create table public.child_health (
  child_id uuid primary key,
  school_id uuid not null references public.schools(id) on delete cascade,
  allergies text check (char_length(allergies) <= 500),
  medication text check (char_length(medication) <= 500),
  emergency text check (char_length(emergency) <= 500),             -- acil durumda yapılacaklar
  consent_at timestamptz not null,
  updated_at timestamptz not null default now(),
  foreign key (school_id, child_id) references public.children(school_id, id) on delete cascade
);

-- Günlük yoklama + gün raporu: çocuk ve gün başına tek kayıt
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  child_id uuid not null,
  date date not null,
  status text not null check (status in ('geldi','gelmedi','izinli')),
  in_time time,
  out_time time,
  picked_up_by text,                             -- teslim alan (yalnızca yetkili kişiler)
  meal text check (meal in ('hepsi','yarisi','az','yemedi')),
  nap_min int check (nap_min between 0 and 300),
  note text check (char_length(note) <= 500),    -- etkinlik / gün notu
  created_at timestamptz not null default now(),
  unique (child_id, date),
  constraint out_after_in check (out_time is null or in_time is null or out_time >= in_time),
  foreign key (school_id, child_id) references public.children(school_id, id) on delete cascade
);
create index on public.attendance (school_id, date);

-- Duyurular (class_id boşsa tüm okul) ve velilerin "okudum" işareti
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid,
  title text not null check (char_length(title) between 2 and 120),
  body text not null check (char_length(body) between 2 and 2000),
  event_date date,                               -- gezi, toplantı vb. tarihi
  created_at timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade
);
create index on public.announcements (school_id, created_at desc);

create table public.announcement_reads (
  school_id uuid not null references public.schools(id) on delete cascade,
  announcement_id uuid not null,
  child_id uuid not null,
  read_at timestamptz not null default now(),
  primary key (announcement_id, child_id),
  foreign key (school_id, announcement_id) references public.announcements(school_id, id) on delete cascade,
  foreign key (school_id, child_id) references public.children(school_id, id) on delete cascade
);

-- ===== Yalnızca büronun gördüğü tablolar =====
-- Çocuğa özel aylık ücret (kardeş indirimi vb.)
create table public.fee_plans (
  child_id uuid primary key,
  school_id uuid not null references public.schools(id) on delete cascade,
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  foreign key (school_id, child_id) references public.children(school_id, id) on delete cascade
);

-- Velinin bilgi sayfası (/v/<token>) bağlantısı
create table public.child_links (
  child_id uuid primary key,
  school_id uuid not null references public.schools(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  foreign key (school_id, child_id) references public.children(school_id, id) on delete cascade
);

-- Aidatlar ve ek ücretler. Bakiye = vadesi geçmiş borçlar - ödemeler
create table public.dues (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  child_id uuid not null,
  kind text not null default 'aidat' check (kind in ('aidat','ek')),
  period date not null check (extract(day from period) = 1),        -- ait olduğu ayın ilk günü
  due_date date not null,
  amount numeric(12,2) not null check (amount > 0),
  note text check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  foreign key (school_id, child_id) references public.children(school_id, id) on delete cascade
);
create unique index dues_one_per_month on public.dues (child_id, period) where (kind = 'aidat');
create index on public.dues (school_id, period);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  child_id uuid not null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Nakit' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  created_at timestamptz not null default now(),
  foreign key (school_id, child_id) references public.children(school_id, id) on delete cascade
);
create index on public.payments (school_id, date);
create index on public.payments (child_id);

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
-- Bu sınıfı görebilir mi? Kurucu ve büro hepsini, sınıfa atanmış öğretmen yalnızca kendi sınıfını görür.
create or replace function public.sees_class(sid uuid, cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from school_users where school_id = sid and user_id = auth.uid()
    and (role in ('owner','staff') or class_id is null or class_id = cid));
$$;
create or replace function public.sees_child(sid uuid, p_child uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.sees_class(sid, (select class_id from children where id = p_child and school_id = sid));
$$;
-- Sağlık bilgisini görebilir mi? (kurucu/müdür ve çocuğun öğretmeni; büro değil)
create or replace function public.sees_health(sid uuid, p_child uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.sees_child(sid, p_child)
    and exists (select 1 from school_users where school_id = sid and user_id = auth.uid() and role in ('owner','teacher'));
$$;
-- Abonelik ya da deneme süresi devam ediyor mu? (paid_until boşsa false döner, null değil)
create or replace function public.school_active(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(paid_until > now(), false) or (plan = 'trial' and trial_ends_at > now()) from schools where id = sid), false);
$$;

-- ===== Kurallar =====
-- Kontenjan: bir sınıftaki aktif çocuk sayısı kontenjanı aşamaz
create or replace function public.check_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare cap int; used int;
begin
  if new.status <> 'aktif' or new.class_id is null then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'aktif' and old.class_id is not distinct from new.class_id then return new; end if;
  select capacity into cap from classes where id = new.class_id for update; -- aynı anda iki kayıt sınırı aşamasın
  select count(*) into used from children where class_id = new.class_id and status = 'aktif' and id <> new.id;
  if used >= cap then raise exception 'kontenjan_dolu' using errcode = 'KR001'; end if;
  return new;
end $$;
create trigger children_capacity before insert or update on public.children
  for each row execute function public.check_capacity();

-- Her yeni çocuğa veli sayfası bağlantısı ve sınıfın liste ücreti
create or replace function public.make_child_rows()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into child_links(child_id, school_id) values (new.id, new.school_id);
  insert into fee_plans(child_id, school_id, monthly_fee)
    values (new.id, new.school_id, coalesce((select monthly_fee from classes where id = new.class_id and school_id = new.school_id), 0));
  return new;
end $$;
create trigger children_rows after insert on public.children for each row execute function public.make_child_rows();

-- Yoklama: ileri tarihe "geldi" yazılamaz, gelmeyen çocukta gün raporu olmaz,
-- çocuk yalnızca teslim yetkisi verilmiş kişiye teslim edilebilir.
create or replace function public.check_attendance()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'geldi' and new.date > (now() at time zone 'Europe/Istanbul')::date then
    raise exception 'ileri_tarih' using errcode = 'KR002';
  end if;
  if new.status <> 'geldi' then
    new.in_time := null; new.out_time := null; new.picked_up_by := null; new.meal := null; new.nap_min := null;
  end if;
  if new.picked_up_by is not null and (tg_op = 'INSERT' or new.picked_up_by is distinct from old.picked_up_by)
    and not exists (select 1 from guardians where child_id = new.child_id and can_pickup and name = new.picked_up_by) then
    raise exception 'teslim_yetkisi_yok' using errcode = 'KR003';
  end if;
  return new;
end $$;
create trigger attendance_rules before insert or update on public.attendance
  for each row execute function public.check_attendance();

-- ===== Satır düzeyinde güvenlik =====
-- Okuma: kendi okulu (öğretmen: kendi sınıfı). Yazma: ayrıca abonelik aktif olmalı (deneme bitince veritabanı da salt okunur).
do $$
declare t text;
begin
  foreach t in array array['schools','school_users','classes','children','guardians','child_health','attendance','announcements',
      'announcement_reads','fee_plans','child_links','dues','payments'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  -- Yalnızca büro okur
  foreach t in array array['fee_plans','child_links','dues','payments'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_school_office(school_id))', t);
  end loop;
  -- Büro yazar
  foreach t in array array['classes','children','guardians','fee_plans','child_links','dues','payments'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_school_office(school_id) and public.school_active(school_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_school_office(school_id) and public.school_active(school_id)) with check (public.is_school_office(school_id) and public.school_active(school_id))', t);
  end loop;
  -- Büro siler
  foreach t in array array['guardians','attendance','announcements','dues','payments'] loop
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_school_office(school_id) and public.school_active(school_id))', t);
  end loop;
end $$;
create policy schools_read on public.schools for select using (public.is_school_user(id));
create policy su_read on public.school_users for select using (user_id = auth.uid() or public.is_school_office(school_id));
create policy classes_read on public.classes for select using (public.is_school_user(school_id));
create policy children_read on public.children for select using (public.sees_class(school_id, class_id));
create policy guardians_read on public.guardians for select using (public.sees_child(school_id, child_id));
-- Yoklama ve gün raporunu öğretmen de yazar, silmez
create policy attendance_read on public.attendance for select using (public.sees_child(school_id, child_id));
create policy attendance_ins on public.attendance for insert with check (public.sees_child(school_id, child_id) and public.school_active(school_id));
create policy attendance_upd on public.attendance for update using (public.sees_child(school_id, child_id) and public.school_active(school_id))
  with check (public.sees_child(school_id, child_id) and public.school_active(school_id));
-- Duyuru: öğretmen okul duyurularını ve kendi sınıfınınkileri görür, yalnızca sınıf duyurusu yazabilir
create policy announcements_read on public.announcements for select using (
  (class_id is null and public.is_school_user(school_id)) or public.sees_class(school_id, class_id));
create policy announcements_ins on public.announcements for insert with check (public.school_active(school_id)
  and (public.is_school_office(school_id) or (class_id is not null and public.sees_class(school_id, class_id))));
create policy reads_read on public.announcement_reads for select using (public.sees_child(school_id, child_id));
-- Sağlık bilgisi. Rıza geri alınırsa silme, deneme bitmiş olsa da çalışır.
create policy health_read on public.child_health for select using (public.sees_health(school_id, child_id));
create policy health_ins on public.child_health for insert with check (public.sees_health(school_id, child_id) and public.school_active(school_id));
create policy health_upd on public.child_health for update using (public.sees_health(school_id, child_id) and public.school_active(school_id))
  with check (public.sees_health(school_id, child_id) and public.school_active(school_id));
create policy health_del on public.child_health for delete using (public.sees_health(school_id, child_id));
-- Çocuğu kalıcı silmeyi (KVKK silme talebi) yalnızca kurucu/müdür yapar; deneme bitmiş olsa da yapabilir
create policy children_del on public.children for delete using (public.is_school_owner(school_id));

-- Çocuk listesi: sınıf, mesaj gidecek veli ve bakiye. RLS geçerlidir (security_invoker):
-- öğretmen aidat ve ödeme satırlarını okuyamadığı için bakiye sütunları ona 0 gelir.
create view public.child_summary with (security_invoker = true) as
select c.id as child_id, c.school_id, c.class_id, c.name, c.birth_date, c.status, c.created_at,
  g.name as guardian_name, g.phone as guardian_phone,
  d.total, d.late, p.paid, d.late - p.paid as overdue, d.total - p.paid as balance
from children c
left join lateral (select name, phone from guardians where child_id = c.id order by sort, created_at limit 1) g on true
cross join lateral (
  select coalesce(sum(amount), 0) as total,
    coalesce(sum(amount) filter (where due_date < (now() at time zone 'Europe/Istanbul')::date), 0) as late
  from dues where child_id = c.id) d
cross join lateral (select coalesce(sum(amount), 0) as paid from payments where child_id = c.id) p;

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
  if exists (select 1 from school_users where user_id = auth.uid()) then raise exception 'Zaten bir okula bağlısın'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'okul'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into schools(name, owner_id, slug, city, phone)
    values (trim(p_name), auth.uid(), s, nullif(left(trim(coalesce(p_city, '')), 60), ''), nullif(left(trim(coalesce(p_phone, '')), 30), ''))
    returning id into sid;
  insert into school_users(school_id, user_id, role) values (sid, auth.uid(), 'owner');
  return sid;
end $$;

-- Plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir
create or replace function public.update_school(p_id uuid, p_name text, p_city text, p_phone text, p_days smallint[],
  p_due_day smallint, p_fees boolean, p_booking boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update schools set name = trim(p_name), city = nullif(left(trim(coalesce(p_city, '')), 60), ''),
    phone = nullif(left(trim(coalesce(p_phone, '')), 30), ''), work_days = p_days, due_day = p_due_day,
    show_fees = p_fees, booking_enabled = p_booking
  where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'Yetki yok'; end if;
end $$;

-- Ayın aidatlarını oluşturur: ücreti olan her aktif çocuk için bir satır. Tekrar çalıştırmak çift kayıt yapmaz.
-- O aydan sonra başlayacak çocuklar atlanır. security invoker: RLS geçerlidir.
create or replace function public.generate_dues(p_school uuid, p_month date)
returns int language plpgsql security invoker set search_path = public as $$
declare m date := date_trunc('month', p_month)::date; n int; dd int;
begin
  if not is_school_office(p_school) then raise exception 'Yetki yok'; end if;
  if m is null or m < date_trunc('month', now())::date - interval '12 months' or m > date_trunc('month', now())::date + interval '12 months' then
    raise exception 'Ay geçersiz';
  end if;
  select due_day into dd from schools where id = p_school;
  insert into dues(school_id, child_id, period, due_date, amount)
    select c.school_id, c.id, m, greatest(m + (dd - 1), c.start_date), f.monthly_fee
    from children c join fee_plans f on f.child_id = c.id
    where c.school_id = p_school and c.status = 'aktif' and f.monthly_fee > 0 and c.start_date < (m + interval '1 month')::date
  on conflict (child_id, period) where (kind = 'aidat') do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- ===== Giriş yapmadan kullanılan sayfalar =====

-- Okulun herkese açık bilgileri ve ön kayda açık sınıflar (çocuk bilgisi dönmez, yalnızca boş yer sayısı)
create or replace function public.public_school(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', s.name, 'phone', s.phone, 'city', s.city, 'active', school_active(s.id),
    'classes', coalesce((select json_agg(json_build_object('id', c.id, 'name', c.name, 'ages', c.ages,
        'monthly_fee', case when s.show_fees then c.monthly_fee end,
        'seats_left', greatest(c.capacity - (select count(*) from children x where x.class_id = c.id and x.status = 'aktif'), 0)) order by c.sort, c.name)
      from classes c where c.school_id = s.id and c.active and c.online), '[]'::json))
  from schools s where s.slug = p_slug and s.booking_enabled;
$$;

-- Online ön kayıt: çocuk "aday" olarak düşer, okul veliyi arayıp kaydı tamamlar. Sınıf doluysa sıraya yazılır.
create or replace function public.request_registration(p_slug text, p_class uuid, p_child text, p_birth date,
  p_guardian text, p_relation text, p_phone text, p_email text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare s schools; c classes; ph text; cid uuid;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  ph := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
  if char_length(trim(coalesce(p_child, ''))) < 2 or char_length(trim(coalesce(p_guardian, ''))) < 2 or char_length(ph) < 10
    or p_birth is null or p_birth > current_date or p_birth < current_date - interval '8 years' then return 'eksik'; end if;
  select * into s from schools where slug = p_slug and booking_enabled;
  if not found or not school_active(s.id) then return 'kapali'; end if;
  select * into c from classes where id = p_class and school_id = s.id and active and online;
  if not found then return 'eksik'; end if;
  perform pg_advisory_xact_lock(hashtext(s.id::text || ph)); -- aynı numaradan eşzamanlı istekler sınırı aşamasın
  if exists (select 1 from children x join guardians g on g.child_id = x.id where x.school_id = s.id and x.status = 'aday'
      and lower(x.name) = lower(trim(p_child)) and right(regexp_replace(coalesce(g.phone, ''), '[^0-9]', '', 'g'), 10) = ph) then
    return 'zaten';
  end if;
  -- Kötüye kullanım sınırı: aynı telefondan 24 saatte en fazla 3 başvuru
  if (select count(distinct x.id) from children x join guardians g on g.child_id = x.id
      where x.school_id = s.id and x.source = 'online' and x.created_at > now() - interval '24 hours'
        and right(regexp_replace(coalesce(g.phone, ''), '[^0-9]', '', 'g'), 10) = ph) >= 3 then
    return 'limit';
  end if;
  insert into children(school_id, class_id, name, birth_date, status, consent_at, source)
    values (s.id, c.id, left(trim(p_child), 100), p_birth, 'aday', now(), 'online') returning id into cid;
  insert into guardians(school_id, child_id, name, relation, phone, email)
    values (s.id, cid, left(trim(p_guardian), 100), coalesce(nullif(left(trim(coalesce(p_relation, '')), 30), ''), 'Veli'),
            left(trim(p_phone), 30), nullif(left(trim(coalesce(p_email, '')), 120), ''));
  return 'ok';
end $$;

-- Velinin bilgi sayfası: tahmin edilemez bağlantı ile yalnızca kendi çocuğu.
-- Telefon, teslim alacak kişiler, sağlık bilgisi ve idari not dönmez.
create or replace function public.public_child(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', c.name, 'class', k.name, 'teacher', k.teacher, 'school', s.name, 'school_phone', s.phone,
    'days', coalesce((select json_agg(json_build_object('date', a.date, 'status', a.status, 'in_time', a.in_time, 'out_time', a.out_time,
        'picked_up_by', a.picked_up_by, 'meal', a.meal, 'nap_min', a.nap_min, 'note', a.note) order by a.date desc)
      from (select * from attendance where child_id = c.id and date > (now() at time zone 'Europe/Istanbul')::date - 14 order by date desc) a), '[]'::json),
    'announcements', coalesce((select json_agg(json_build_object('id', n.id, 'title', n.title, 'body', n.body, 'event_date', n.event_date,
        'created_at', n.created_at, 'read', exists (select 1 from announcement_reads r where r.announcement_id = n.id and r.child_id = c.id)) order by n.created_at desc)
      from (select * from announcements where school_id = s.id and (class_id is null or class_id = c.class_id)
        and created_at > now() - interval '60 days' order by created_at desc limit 20) n), '[]'::json),
    'paid', (select coalesce(sum(amount), 0) from payments where child_id = c.id),
    'dues', coalesce((select json_agg(json_build_object('period', d.period, 'due_date', d.due_date, 'amount', d.amount, 'kind', d.kind, 'note', d.note) order by d.due_date, d.created_at)
      from dues d where d.child_id = c.id), '[]'::json))
  from child_links l join children c on c.id = l.child_id join schools s on s.id = c.school_id
    left join classes k on k.id = c.class_id
  where l.token = p_token and school_active(s.id) and c.status = 'aktif';
$$;

-- Veli duyuruyu okuduğunu işaretler (yalnızca kendi okulunun ve sınıfının duyurusu)
create or replace function public.ack_announcement(p_token uuid, p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare c children;
begin
  select x.* into c from child_links l join children x on x.id = l.child_id
    where l.token = p_token and x.status = 'aktif' and school_active(x.school_id);
  if not found or not exists (select 1 from announcements where id = p_id and school_id = c.school_id
      and (class_id is null or class_id = c.class_id)) then return false; end if;
  insert into announcement_reads(school_id, announcement_id, child_id) values (c.school_id, p_id, c.id) on conflict do nothing;
  return true;
end $$;

-- ===== Yetkiler =====
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_school_user(uuid), public.is_school_office(uuid), public.is_school_owner(uuid), public.school_active(uuid),
  public.sees_class(uuid, uuid), public.sees_child(uuid, uuid), public.sees_health(uuid, uuid) to authenticated;
grant execute on function public.create_school(text, text, text) to authenticated;
grant execute on function public.update_school(uuid, text, text, text, smallint[], smallint, boolean, boolean) to authenticated;
grant execute on function public.generate_dues(uuid, date) to authenticated;
grant execute on function public.public_school(text), public.public_child(uuid), public.ack_announcement(uuid, uuid),
  public.request_registration(text, uuid, text, date, text, text, text, text, boolean) to anon, authenticated;
-- Tetikleyici fonksiyonları doğrudan çağrılamaz (Supabase varsayılan yetkileri authenticated'a verebilir)
revoke execute on function public.check_capacity(), public.make_child_rows(), public.check_attendance() from authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
