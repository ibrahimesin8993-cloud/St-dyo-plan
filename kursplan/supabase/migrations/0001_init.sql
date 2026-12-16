-- KursPlan: kurs, etüt merkezi ve özel ders verenler için çok kiracılı öğrenci / grup / yoklama / taksit şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Sağlık gibi özel nitelikli veri tutulmaz. Öğrenciler çoğunlukla çocuk olduğu için veli bilgisi ve veli onayı kaydedilir.

-- Kurs merkezleri (kiracılar)
create table public.centers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'kurs' check (kind in ('kurs','etut','dil','muzik','ozel_ders','diger')),
  slug text not null unique,
  phone text,
  city text,
  booking_enabled boolean not null default true, -- online ön kayıt sayfası açık mı
  plan text not null default 'trial' check (plan in ('trial','tek','pro','kurum','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Merkez çalışanları: owner (sahip), teacher (öğretmen), assistant (sekreter)
create table public.center_users (
  center_id uuid not null references public.centers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','teacher','assistant')),
  primary key (center_id, user_id)
);

-- Sınıf / grup (ör. "8. sınıf LGS Matematik A", "İngilizce A2 akşam") ya da birebir özel ders
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  subject text,                                   -- branş / ders
  teacher text,                                   -- öğretmen adı
  days smallint[] not null default '{}',          -- 0 = Pazartesi
  start_time time not null default '17:00',
  end_time time not null default '18:30',
  capacity int not null default 12 check (capacity between 1 and 200),
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  online boolean not null default true,           -- ön kayıt sayfasında görünsün mü
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  unique (center_id, id)
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  grade text,                                     -- sınıf / seviye (ör. 8. sınıf, A2)
  school text,
  birth_date date,
  phone text,                                     -- öğrencinin kendi telefonu (isteğe bağlı)
  email text,
  parent_name text,
  parent_phone text,                              -- veli telefonu: WhatsApp bildirimleri buraya
  consent_at timestamptz,                         -- KVKK aydınlatma + veli onayı alındığı an
  source text not null default 'panel' check (source in ('panel','online')),
  status text not null default 'aktif' check (status in ('aday','aktif','ayrildi')),
  note text,                                      -- idari not (sağlık bilgisi yazılmaz)
  created_at timestamptz not null default now(),
  unique (center_id, id)
);
create index on public.students (center_id, parent_phone);

-- Öğrencinin gruba kaydı. monthly_fee: bu öğrenciye özel aylık ücret (indirim vb.)
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  student_id uuid not null,
  group_id uuid not null,
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  status text not null default 'aktif' check (status in ('talep','aktif','ayrildi')),
  start_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (student_id, group_id),
  foreign key (center_id, student_id) references public.students(center_id, id) on delete cascade,
  foreign key (center_id, group_id) references public.groups(center_id, id) on delete cascade
);
create index on public.enrollments (group_id, status);

-- Yoklama: grup + öğrenci + gün başına tek kayıt
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  group_id uuid not null,
  student_id uuid not null,
  date date not null,
  status text not null check (status in ('var','yok','izinli','gec')),
  created_at timestamptz not null default now(),
  unique (group_id, student_id, date),
  foreign key (center_id, student_id) references public.students(center_id, id) on delete cascade,
  foreign key (center_id, group_id) references public.groups(center_id, id) on delete cascade
);
create index on public.attendance (center_id, date);
create index on public.attendance (student_id, date);

-- Ders defteri: o gün işlenen konu ve verilen ödev (veliye iletilebilir)
create table public.lesson_logs (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  group_id uuid not null,
  date date not null,
  topic text check (char_length(topic) <= 500),
  homework text check (char_length(homework) <= 1000),
  created_at timestamptz not null default now(),
  unique (group_id, date),
  foreign key (center_id, group_id) references public.groups(center_id, id) on delete cascade
);

-- Taksitler (vadesi gelen borçlar). Bakiye = vadesi geçmiş taksitler - ödemeler
create table public.installments (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  student_id uuid not null,
  due_date date not null,
  amount numeric(12,2) not null check (amount > 0),
  note text check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  foreign key (center_id, student_id) references public.students(center_id, id) on delete cascade
);
create index on public.installments (center_id, due_date);
create index on public.installments (student_id, due_date);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete cascade,
  student_id uuid not null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Nakit' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default current_date,
  created_at timestamptz not null default now(),
  foreign key (center_id, student_id) references public.students(center_id, id) on delete cascade
);
create index on public.payments (center_id, date);
create index on public.payments (student_id);

-- Yetki yardımcıları
create or replace function public.is_center_user(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from center_users where center_id = cid and user_id = auth.uid());
$$;

-- Abonelik ya da deneme süresi devam ediyor mu? (paid_until boşsa false döner, null değil)
create or replace function public.center_active(c public.centers)
returns boolean language sql stable set search_path = public as $$
  select coalesce(c.paid_until > now(), false) or (c.plan = 'trial' and c.trial_ends_at > now());
$$;

-- Kontenjan kontrolü: bekleyen + aktif kayıt sayısı grubun kontenjanını aşamaz
create or replace function public.check_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare cap int; used int;
begin
  if new.status not in ('talep','aktif') then return new; end if;
  if tg_op = 'UPDATE' and old.status in ('talep','aktif') and old.group_id = new.group_id then return new; end if;
  select capacity into cap from groups where id = new.group_id for update;
  select count(*) into used from enrollments
    where group_id = new.group_id and status in ('talep','aktif') and id <> new.id;
  if used >= cap then
    raise exception 'kontenjan_dolu' using errcode = 'P0001', hint = 'Grubun kontenjanı dolu';
  end if;
  return new;
end $$;
create trigger enrollments_capacity before insert or update on public.enrollments
  for each row execute function public.check_capacity();

-- Satır düzeyinde güvenlik: her merkez yalnızca kendi verisini görür
alter table public.centers enable row level security;
alter table public.center_users enable row level security;
alter table public.groups enable row level security;
alter table public.students enable row level security;
alter table public.enrollments enable row level security;
alter table public.attendance enable row level security;
alter table public.lesson_logs enable row level security;
alter table public.installments enable row level security;
alter table public.payments enable row level security;

create policy centers_read on public.centers for select using (public.is_center_user(id));
create policy cu_read on public.center_users for select using (user_id = auth.uid() or public.is_center_user(center_id));

do $$
declare t text;
begin
  foreach t in array array['groups','students','enrollments','attendance','lesson_logs','installments','payments'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_center_user(center_id)) with check (public.is_center_user(center_id))', t);
  end loop;
end $$;

-- Türkçe karakterleri sadeleştirip adres kısaltması (slug) üretir
create or replace function public.make_slug(p text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(lower(p), 'çğıöşüâîûİı', 'cgiosuaiuii'), '[^a-z0-9]+', '-', 'g'));
$$;

-- Yeni merkez oluştur (kayıttan sonra)
create or replace function public.create_center(p_name text, p_kind text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; s text;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  if exists (select 1 from center_users where user_id = auth.uid()) then raise exception 'Zaten bir merkeze bağlısın'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'kurs'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into centers(name, owner_id, kind, slug)
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'kurs'), s) returning id into cid;
  insert into center_users(center_id, user_id, role) values (cid, auth.uid(), 'owner');
  return cid;
end $$;

-- Merkez ayarları (plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir)
create or replace function public.update_center(p_id uuid, p_name text, p_kind text, p_phone text, p_city text, p_booking boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update centers set name = trim(p_name), kind = p_kind, phone = nullif(left(trim(coalesce(p_phone, '')), 30), ''),
    city = nullif(left(trim(coalesce(p_city, '')), 60), ''), booking_enabled = p_booking
  where id = p_id and owner_id = auth.uid();
end $$;

-- ===== Online ön kayıt sayfası (giriş yapmamış veliler) =====

-- Merkezin herkese açık bilgileri ve ön kayda açık gruplar (öğrenci adları gösterilmez, yalnızca boş yer sayısı)
create or replace function public.public_center(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', c.name, 'kind', c.kind, 'phone', c.phone, 'city', c.city,
    'active', public.center_active(c),
    'groups', coalesce((select json_agg(json_build_object(
        'id', g.id, 'name', g.name, 'subject', g.subject, 'teacher', g.teacher, 'days', g.days,
        'start_time', g.start_time, 'end_time', g.end_time, 'monthly_fee', g.monthly_fee,
        'seats_left', greatest(g.capacity - (select count(*) from enrollments e where e.group_id = g.id and e.status in ('talep','aktif')), 0)
      ) order by g.name)
      from groups g where g.center_id = c.id and g.active and g.online), '[]'::json))
  from centers c where c.slug = p_slug and c.booking_enabled;
$$;

-- Velinin ön kayıt talebi: merkez onaylayınca kayıt "aktif" olur
create or replace function public.request_enrollment(p_slug text, p_group uuid, p_student text, p_grade text,
  p_parent text, p_phone text, p_email text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare c centers; g groups; st uuid; ph text;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  ph := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
  if char_length(trim(coalesce(p_student, ''))) < 2 or char_length(trim(coalesce(p_parent, ''))) < 2 or char_length(ph) < 10 then
    return 'eksik';
  end if;
  select * into c from centers where slug = p_slug and booking_enabled;
  if not found or not public.center_active(c) then return 'kapali'; end if;
  select * into g from groups where id = p_group and center_id = c.id and active and online;
  if not found then return 'eksik'; end if;
  -- Kötüye kullanım sınırı: aynı telefondan 24 saatte en fazla 3 bekleyen talep
  if (select count(*) from enrollments e join students x on x.id = e.student_id
      where e.center_id = c.id and e.status = 'talep' and e.created_at > now() - interval '24 hours'
        and right(regexp_replace(coalesce(x.parent_phone, ''), '[^0-9]', '', 'g'), 10) = ph) >= 3 then
    return 'limit';
  end if;
  select id into st from students
    where center_id = c.id and lower(name) = lower(trim(p_student))
      and right(regexp_replace(coalesce(parent_phone, ''), '[^0-9]', '', 'g'), 10) = ph
    limit 1;
  -- Öğrenci kaydı ve grup kaydı birlikte: grup doluysa öğrenci de oluşturulmaz
  begin
    if st is null then
      insert into students(center_id, name, grade, parent_name, parent_phone, email, consent_at, source, status)
        values (c.id, left(trim(p_student), 100), nullif(left(trim(coalesce(p_grade, '')), 40), ''), left(trim(p_parent), 100),
                left(trim(p_phone), 30), nullif(left(trim(coalesce(p_email, '')), 120), ''), now(), 'online', 'aday')
        returning id into st;
    else
      if exists (select 1 from enrollments where student_id = st and group_id = g.id) then return 'zaten'; end if;
      update students set consent_at = coalesce(consent_at, now()) where id = st;
    end if;
    insert into enrollments(center_id, student_id, group_id, monthly_fee, status)
      values (c.id, st, g.id, g.monthly_fee, 'talep');
  exception when raise_exception then
    return 'dolu';
  end;
  return 'ok';
end $$;

grant execute on function public.create_center(text, text) to authenticated;
grant execute on function public.update_center(uuid, text, text, text, text, boolean) to authenticated;
grant execute on function public.public_center(text) to anon, authenticated;
grant execute on function public.request_enrollment(text, uuid, text, text, text, text, text, boolean) to anon, authenticated;
revoke execute on function public.is_center_user(uuid) from anon;
revoke execute on function public.check_capacity() from public, anon, authenticated;
revoke execute on function public.create_center(text, text) from public, anon;
revoke execute on function public.update_center(uuid, text, text, text, text, boolean) from public, anon;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
