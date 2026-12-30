-- BüroPlan: mali müşavir ve avukat büroları için çok kiracılı beyanname, duruşma ve ücret takibi şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Ceza dosyaları (KVKK m.6) ve gizli işaretli dosyalar yalnızca büro sahibi ile uzman rolüne açıktır.

create extension if not exists btree_gist with schema extensions;

-- Bürolar (kiracılar)
create table public.offices (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'mm' check (kind in ('mm','avukat','karma')),       -- hangi menülerin görüneceğini belirler
  slug text not null unique,
  phone text check (char_length(phone) <= 30),
  address text check (char_length(address) <= 300),
  about text check (char_length(about) <= 600),
  booking_enabled boolean not null default true,
  work_start time not null default '09:30',
  work_end time not null default '17:30',
  work_days smallint[] not null default '{1,2,3,4,5}' check (work_days <@ '{1,2,3,4,5,6,7}'::smallint[]), -- 1 = Pazartesi
  meeting_min smallint not null default 30 check (meeting_min between 15 and 180),
  notice_hours smallint not null default 12 check (notice_hours between 0 and 336),
  ahead_days smallint not null default 30 check (ahead_days between 1 and 180),
  topics text[] not null default '{}' check (coalesce(array_length(topics, 1), 0) <= 20), -- online görüşme konuları
  fee_day smallint not null default 5 check (fee_day between 1 and 28),          -- aylık ücretin son ödeme günü
  vat_rate numeric(5,2) not null default 20 check (vat_rate between 0 and 50),
  withhold_rate numeric(5,2) not null default 20 check (withhold_rate between 0 and 50),
  payment_note text check (char_length(payment_note) <= 300),                    -- ör. IBAN
  plan text not null default 'trial' check (plan in ('trial','baslangic','pro','sinirsiz','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  check (work_end > work_start)
);

-- Kullanıcılar: owner (büro sahibi), uzman (avukat / mali müşavir), staff (çalışan: gizli dosyaları ve dosya notlarını görmez)
create table public.office_users (
  office_id uuid not null references public.offices(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  role text not null default 'staff' check (role in ('owner','uzman','staff')),
  meets boolean not null default true,                                           -- görüşme kabul eder (online saatler buna göre)
  primary key (office_id, user_id)
);
create table public.office_invites (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  role text not null default 'staff' check (role in ('uzman','staff')),
  token uuid not null unique default gen_random_uuid(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

-- Tatiller: official = resmî tatil (son gün buna denk gelirse kayar); değilse yalnızca büro kapalıdır.
-- Hafta sonları ve sabit resmî tatiller (1 Ocak, 23 Nisan, ...) kodda bellidir; buraya dinî bayramlar ve büro izinleri yazılır.
create table public.days_off (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  starts date not null,
  ends date not null,
  official boolean not null default false,
  check (ends >= starts and ends - starts <= 60)
);
create index on public.days_off (office_id, ends);

-- ===== Beyanname türleri. Son gün: dönem bittikten due_offset ay sonraki ayın due_day günü =====
create table public.duty_types (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  period text not null default 'aylik' check (period in ('aylik','uc_aylik','yillik')),
  due_day smallint not null check (due_day between 1 and 31),
  due_offset smallint not null default 1 check (due_offset between 1 and 12),
  last_offset smallint check (last_offset between 0 and 12),                     -- yılın son dönemi farklıysa (0 = son dönem verilmez)
  who text not null default 'hepsi' check (who in ('hepsi','gercek','tuzel')),   -- yeni müvekkilde kime önerilsin
  suggest boolean not null default false,
  active boolean not null default true,
  sort int not null default 0,
  unique (office_id, name)
);

-- ===== Müvekkil kartı =====
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  kind text not null default 'tuzel' check (kind in ('gercek','tuzel')),
  name text not null check (char_length(name) between 2 and 160),
  contact text check (char_length(contact) <= 100),                              -- şirketse yetkili
  phone text check (char_length(phone) <= 30),
  phone_key text generated always as (nullif(right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10), '')) stored,
  email text check (char_length(email) <= 200),
  tax_no text check (tax_no ~ '^[0-9]{10,11}$'),
  tax_office text check (char_length(tax_office) <= 60),
  since date not null default (now() at time zone 'Europe/Istanbul')::date,      -- hizmetin başladığı gün
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),         -- brüt aylık ücret (KDV ve stopaj hariç)
  withhold boolean not null default false,                                       -- ücretten stopaj keser mi
  fee_upto date,                                                                 -- aylık ücreti yazılan son ay
  docs_upto date,                                                                -- evrak listesi açılan son dönem
  doc_list text[] not null default '{}' check (coalesce(array_length(doc_list, 1), 0) <= 20), -- her ay istenen evrak
  active boolean not null default true,
  share_page boolean not null default true,                                      -- müvekkil sayfası açık mı
  consent_at timestamptz,                                                        -- aydınlatıldı + WhatsApp ile iletişim izni
  source text not null default 'panel' check (source in ('panel','online')),
  note text check (char_length(note) <= 500),
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create index on public.clients (office_id, name);

create table public.client_duties (
  client_id uuid not null references public.clients(id) on delete cascade,
  duty_type_id uuid not null references public.duty_types(id) on delete cascade,
  office_id uuid not null references public.offices(id) on delete cascade,
  primary key (client_id, duty_type_id)
);
create index on public.client_duties (office_id);

create table public.filings (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  duty_type_id uuid references public.duty_types(id) on delete set null,
  name text not null check (char_length(name) between 1 and 60),
  period date not null,                                                          -- dönemin ilk günü
  every text not null default 'aylik' check (every in ('aylik','uc_aylik','yillik')),
  due_on date not null,
  due_fixed boolean not null default false,                                      -- tarih elle değişti (ör. GİB süreyi uzattı)
  status text not null default 'bekliyor' check (status in ('bekliyor','hazir','verildi','yok')),
  amount numeric(14,2) check (amount >= 0),                                      -- müvekkilin ödeyeceği vergi
  pay_on date,
  assignee uuid references auth.users(id) on delete set null,
  filed_at timestamptz,
  told_at timestamptz,                                                           -- tutar müvekkile bildirildi
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (client_id, duty_type_id, period)
);
create index on public.filings (office_id, due_on);

create table public.doc_items (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  period date not null,
  name text not null check (char_length(name) between 1 and 80),
  sent_at timestamptz,                                                           -- müvekkil "gönderdim" dedi
  got_at timestamptz,                                                            -- büro teslim aldı
  unique (client_id, period, name)
);
create index on public.doc_items (office_id, period);

-- ===== Dosyalar (dava, icra, danışmanlık) =====
create table public.matters (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  kind text not null default 'dava' check (kind in ('dava','is','aile','icra','idari','ceza','arabulucu','danisma')),
  title text not null check (char_length(title) between 2 and 120),
  court text check (char_length(court) <= 120),
  file_no text check (char_length(file_no) <= 40),
  opponent text check (char_length(opponent) <= 160),
  stage text not null default 'acik' check (stage in ('acik','karar','istinaf','temyiz','kapandi')),
  recess boolean not null default true,                                          -- adli tatile tabi mi
  restricted boolean not null default false,                                     -- yalnızca büro sahibi ve uzman görür; ceza dosyasında zorunlu
  assignee uuid references auth.users(id) on delete set null,
  opened_on date not null default (now() at time zone 'Europe/Istanbul')::date,
  created_at timestamptz not null default now()
);
create index on public.matters (office_id, stage);
create index on public.matters (client_id);

-- Dosya notları meslek sırrıdır: yalnızca büro sahibi ve uzman
create table public.matter_notes (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  matter_id uuid not null references public.matters(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  author uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.matter_notes (matter_id);

create table public.hearings (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  matter_id uuid not null references public.matters(id) on delete cascade,
  kind text not null default 'durusma' check (kind in ('durusma','kesif','toplanti')),
  starts_at timestamptz not null,
  place text check (char_length(place) <= 160),
  assignee uuid references auth.users(id) on delete set null,
  status text not null default 'planli' check (status in ('planli','yapildi','iptal')),
  result text check (char_length(result) <= 1000),
  told_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.hearings (office_id, starts_at);
create index on public.hearings (matter_id);

-- Süreler ve işler: kind sure = kaçırılamaz yasal süre
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  client_id uuid references public.clients(id) on delete cascade,
  matter_id uuid references public.matters(id) on delete cascade,
  kind text not null default 'is' check (kind in ('sure','is')),
  title text not null check (char_length(title) between 2 and 160),
  due_on date not null,
  basis text check (char_length(basis) <= 300),                                  -- sürenin nasıl hesaplandığı
  assignee uuid references auth.users(id) on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.tasks (office_id, due_on);

-- ===== Görüşmeler =====
create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  client_id uuid references public.clients(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,             -- kiminle
  name text not null check (char_length(name) between 2 and 100),
  phone text check (char_length(phone) <= 30),
  phone_key text generated always as (nullif(right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10), '')) stored,
  topic text check (char_length(topic) <= 80),
  starts_at timestamptz not null,
  minutes smallint not null default 30 check (minutes between 10 and 480),
  ends_at timestamptz not null default now(),
  status text not null default 'onayli' check (status in ('talep','onayli','geldi','gelmedi','iptal')),
  source text not null default 'panel' check (source in ('panel','online')),
  consent_at timestamptz,
  note text check (char_length(note) <= 500),
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  constraint meeting_busy exclude using gist (user_id with =, tstzrange(starts_at, ends_at, '[)') with &&) where (status in ('talep','onayli'))
);
create index on public.meetings (office_id, starts_at);

-- ===== Ücret, masraf ve tahsilat =====
create table public.charges (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  matter_id uuid references public.matters(id) on delete set null,
  kind text not null default 'ucret' check (kind in ('aylik','ucret','masraf','devir')), -- masraf = müvekkil adına ödenen harç vb.
  title text not null check (char_length(title) between 1 and 120),
  period date,                                                                   -- aylık ücretin ayı
  amount numeric(12,2) not null check (amount > 0),                              -- brüt
  vat_rate numeric(5,2) not null default 0 check (vat_rate between 0 and 50),
  withhold_rate numeric(5,2) not null default 0 check (withhold_rate between 0 and 50),
  total numeric(12,2) generated always as (amount + round(amount * vat_rate / 100, 2) - round(amount * withhold_rate / 100, 2)) stored, -- tahsil edilecek
  due_on date not null default (now() at time zone 'Europe/Istanbul')::date,
  receipt_no text check (char_length(receipt_no) <= 40),                         -- kesilen e-SMM numarası
  created_at timestamptz not null default now()
);
create unique index charges_month_uq on public.charges (client_id, period) where kind = 'aylik';
create index on public.charges (office_id, due_on);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  kind text not null default 'odeme' check (kind in ('odeme','avans','iade')),   -- avans = masraf avansı
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Havale' check (method in ('Kart','Nakit','Havale')),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index on public.payments (office_id, date);
create index on public.payments (client_id);

-- ===== Yetki yardımcıları =====
create or replace function public.is_office_user(oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from office_users where office_id = oid and user_id = auth.uid());
$$;
create or replace function public.is_office_owner(oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from office_users where office_id = oid and user_id = auth.uid() and role = 'owner');
$$;
-- Meslek sırrını görebilenler
create or replace function public.is_office_expert(oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from office_users where office_id = oid and user_id = auth.uid() and role in ('owner','uzman'));
$$;
-- Kullanıcı bu dosyaya bağlı kaydı görebilir mi
create or replace function public.matter_ok(mid uuid, oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select mid is null or is_office_expert(oid) or exists (select 1 from matters where id = mid and not restricted);
$$;
-- Abonelik aktif mi (deneme veya ödenmiş dönem)
create or replace function public.office_active(oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(paid_until > now(), false) or (plan = 'trial' and trial_ends_at > now()) from offices where id = oid), false);
$$;
create or replace function public.tr_today()
returns date language sql stable set search_path = public as $$ select (now() at time zone 'Europe/Istanbul')::date; $$;
create or replace function public.tr_date(t timestamptz)
returns date language sql stable set search_path = public as $$ select (t at time zone 'Europe/Istanbul')::date; $$;

-- ===== Tarih kuralları =====
create or replace function public.is_holiday(p_office uuid, d date)
returns boolean language sql stable security definer set search_path = public as $$
  select extract(isodow from d) in (6, 7) or to_char(d, 'MM-DD') in ('01-01','04-23','05-01','05-19','07-15','08-30','10-29')
    or exists (select 1 from days_off where office_id = p_office and official and d between starts and ends);
$$;
-- Son gün tatile denk gelirse tatili izleyen ilk iş günü (VUK m.18, HMK m.93)
create or replace function public.next_workday(p_office uuid, d date)
returns date language plpgsql stable security definer set search_path = public as $$
begin
  while is_holiday(p_office, d) loop d := d + 1; end loop;
  return d;
end $$;
-- Bir dönemin beyanname son günü; o dönem için beyanname yoksa boş
create or replace function public.duty_due(t public.duty_types, p_period date)
returns date language plpgsql stable security definer set search_path = public as $$
declare n int := case t.period when 'aylik' then 1 when 'uc_aylik' then 3 else 12 end; e date; o int; m date;
begin
  e := (p_period + make_interval(months => n - 1))::date; -- dönemin son ayı
  o := case when extract(month from e) = 12 and t.last_offset is not null then t.last_offset else t.due_offset end;
  if o = 0 then return null; end if;
  m := (e + make_interval(months => o))::date;
  return next_workday(t.office_id, m + least(t.due_day, extract(day from (m + interval '1 month' - interval '1 day'))::int) - 1);
end $$;

-- Yasal süre hesabı: tebliğ günü sayılmaz; e-tebligat 5. günün sonunda yapılmış sayılır (7201 m.7/a);
-- hafta/ay/yıl aynı güne denk gelir (HMK m.92); adli tatilde biten süre 7 Eylül'e uzar (HMK m.104); tatile gelirse ilk iş günü.
create or replace function public.calc_deadline(p_office uuid, p_from date, p_n int, p_unit text, p_etebligat boolean, p_recess boolean)
returns json language plpgsql stable security definer set search_path = public as $$
declare s date; r date; d date; ext boolean := false;
begin
  if not is_office_user(p_office) or p_from is null or p_n not between 1 and 1000 or p_unit not in ('gun','hafta','ay','yil') then return null; end if;
  s := p_from + case when p_etebligat then 5 else 0 end;
  r := (s + case p_unit when 'gun' then make_interval(days => p_n) when 'hafta' then make_interval(weeks => p_n) when 'ay' then make_interval(months => p_n) else make_interval(years => p_n) end)::date;
  d := r;
  if p_recess and to_char(d, 'MM-DD') between '07-20' and '08-31' then d := make_date(extract(year from d)::int, 9, 7); ext := true; end if;
  d := next_workday(p_office, d);
  return json_build_object('served', s, 'raw', r, 'due', d, 'recess', ext);
end $$;

-- ===== Tetikleyiciler =====
-- Bir büronun kaydı başka büronun müvekkiline / dosyasına / kullanıcısına bağlanamaz
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
declare n jsonb := to_jsonb(new); f uuid := new.office_id; c uuid := (n->>'client_id')::uuid; k text; v uuid; ok boolean;
begin
  foreach k in array array['client_id','duty_type_id','matter_id','assignee','user_id'] loop
    v := (n->>k)::uuid;
    continue when v is null;
    ok := case k
      when 'client_id' then exists (select 1 from clients where id = v and office_id = f)
      when 'duty_type_id' then exists (select 1 from duty_types where id = v and office_id = f)
      when 'matter_id' then exists (select 1 from matters where id = v and office_id = f and (c is null or client_id = c))
      else exists (select 1 from office_users where user_id = v and office_id = f) end;
    -- Ayrılan kullanıcının eski kayıtları düzenlenebilsin
    if not ok and k in ('assignee','user_id') and tg_op = 'UPDATE' and to_jsonb(old)->>k = n->>k then ok := true; end if;
    if not ok then raise exception 'Bağlantı geçersiz: %', k; end if;
  end loop;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['client_duties','filings','doc_items','matters','matter_notes','hearings','tasks','meetings','charges','payments'] loop
    execute format('create trigger %1$s_refs before insert or update on public.%1$s for each row execute function public.check_refs()', t);
  end loop;
end $$;

-- Ücret ve evrak listesi hangi aydan başlar: geçmiş aylar kendiliğinden yazılmaz, eski borç "devir" olarak girilir
create or replace function public.set_client()
returns trigger language plpgsql security definer set search_path = public as $$
declare m date := date_trunc('month', tr_today())::date;
begin
  if tg_op = 'INSERT' then
    new.fee_upto := (m - interval '1 month')::date; new.docs_upto := (m - interval '2 months')::date;
  elsif (new.active and not old.active) or (new.monthly_fee > 0 and old.monthly_fee = 0) then
    new.fee_upto := greatest(old.fee_upto, (m - interval '1 month')::date);
    if new.active and not old.active then new.docs_upto := greatest(old.docs_upto, (m - interval '2 months')::date); end if;
  end if;
  return new;
end $$;
create trigger clients_set before insert or update on public.clients for each row execute function public.set_client();

create or replace function public.set_filing()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'verildi' then new.filed_at := coalesce(new.filed_at, now()); else new.filed_at := null; new.told_at := null; end if;
  if new.amount is null or new.amount = 0 then new.pay_on := null; new.told_at := null; else new.pay_on := coalesce(new.pay_on, new.due_on); end if;
  if tg_op = 'UPDATE' then
    if new.pay_on = old.due_on and new.due_on <> old.due_on then new.pay_on := new.due_on; end if;
    if new.amount is distinct from old.amount or new.pay_on is distinct from old.pay_on then new.told_at := null; end if; -- tutar değişti, yeniden haber ver
  end if;
  return new;
end $$;
create trigger filings_set before insert or update on public.filings for each row execute function public.set_filing();

-- Ceza dosyası her zaman gizlidir. Dosyayı yalnızca uzman gizli yapabilir / açabilir (RLS ile birlikte).
create or replace function public.set_matter()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'ceza' then new.restricted := true; end if;
  if tg_op = 'UPDATE' then
    -- Müvekkil değişemez: bağlı süre, ücret ve duruşmalar da ona aittir
    if new.client_id <> old.client_id then raise exception 'MUVEKKIL' using errcode = '22023'; end if;
    if new.restricted and not old.restricted then
      update charges set title = case kind when 'masraf' then 'Dosya masrafı' else 'Dosya ücreti' end where matter_id = new.id;
    end if;
  end if;
  return new;
end $$;
create trigger matters_set before insert or update on public.matters for each row execute function public.set_matter();

-- Gizli dosyanın ücret satırında dosya adı görünmez (bakiyeyi çalışan da görür)
create or replace function public.set_charge()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.matter_id is not null and exists (select 1 from matters where id = new.matter_id and restricted) then
    new.title := case new.kind when 'masraf' then 'Dosya masrafı' else 'Dosya ücreti' end;
  end if;
  return new;
end $$;
create trigger charges_set before insert or update on public.charges for each row execute function public.set_charge();

create or replace function public.set_task()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.matter_id is not null then select client_id into new.client_id from matters where id = new.matter_id; end if;
  return new;
end $$;
create trigger a_tasks_set before insert or update on public.tasks for each row execute function public.set_task();

create or replace function public.set_meeting()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.ends_at := new.starts_at + make_interval(mins => new.minutes);
  return new;
end $$;
create trigger meetings_set before insert or update on public.meetings for each row execute function public.set_meeting();

-- ===== Satır düzeyinde güvenlik: her büro yalnızca kendi verisini görür =====
do $$
declare t text;
begin
  foreach t in array array['offices','office_users','office_invites','days_off','duty_types','clients','client_duties','filings','doc_items','matters','matter_notes','hearings','tasks','meetings','charges','payments'] loop
    execute format('alter table public.%s enable row level security', t);
  end loop;
end $$;
create policy offices_read on public.offices for select using (public.is_office_user(id));
create policy ou_read on public.office_users for select using (public.is_office_user(office_id));
create policy oi_read on public.office_invites for select using (public.is_office_owner(office_id));
create policy oi_ins on public.office_invites for insert with check (public.is_office_owner(office_id) and public.office_active(office_id));
create policy oi_del on public.office_invites for delete using (public.is_office_owner(office_id));

-- Deneme bitip ödeme yapılmadıysa yazma veritabanında da reddedilir (salt okunur)
do $$
declare t text; see text; own text;
begin
  -- Büronun her kullanıcısı
  foreach t in array array['clients','client_duties','filings','doc_items','meetings','charges','payments'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_office_user(office_id))', t);
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_office_user(office_id) and public.office_active(office_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_office_user(office_id) and public.office_active(office_id)) with check (public.is_office_user(office_id) and public.office_active(office_id))', t);
    if t not in ('clients','filings') then execute format('create policy %1$s_del on public.%1$s for delete using (public.is_office_user(office_id) and public.office_active(office_id))', t); end if;
  end loop;
  -- Dosyaya bağlı kayıtlar: gizli dosyayı çalışan göremez, yazamaz
  foreach t in array array['hearings','tasks'] loop
    see := 'public.is_office_user(office_id) and public.matter_ok(matter_id, office_id)'; own := see || ' and public.office_active(office_id)';
    execute format('create policy %1$s_read on public.%1$s for select using (%2$s)', t, see);
    execute format('create policy %1$s_ins on public.%1$s for insert with check (%2$s)', t, own);
    execute format('create policy %1$s_upd on public.%1$s for update using (%2$s) with check (%2$s)', t, own);
    execute format('create policy %1$s_del on public.%1$s for delete using (%2$s)', t, own);
  end loop;
  -- Tatil ve beyanname türlerini yalnızca büro sahibi değiştirir
  foreach t in array array['days_off','duty_types'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_office_user(office_id))', t);
    own := 'public.is_office_owner(office_id) and public.office_active(office_id)';
    execute format('create policy %1$s_ins on public.%1$s for insert with check (%2$s)', t, own);
    execute format('create policy %1$s_upd on public.%1$s for update using (%2$s) with check (%2$s)', t, own);
    execute format('create policy %1$s_del on public.%1$s for delete using (%2$s)', t, own);
  end loop;
end $$;
create policy matters_read on public.matters for select using (public.is_office_user(office_id) and (not restricted or public.is_office_expert(office_id)));
create policy matters_ins on public.matters for insert with check (public.is_office_user(office_id) and public.office_active(office_id) and (not restricted or public.is_office_expert(office_id)));
create policy matters_upd on public.matters for update using (public.is_office_user(office_id) and public.office_active(office_id) and (not restricted or public.is_office_expert(office_id)))
  with check (public.is_office_user(office_id) and public.office_active(office_id) and (not restricted or public.is_office_expert(office_id)));
create policy matters_del on public.matters for delete using (public.is_office_expert(office_id) and public.office_active(office_id));
create policy notes_read on public.matter_notes for select using (public.is_office_expert(office_id));
create policy notes_ins on public.matter_notes for insert with check (public.is_office_expert(office_id) and public.office_active(office_id) and author = auth.uid());
create policy notes_del on public.matter_notes for delete using (public.is_office_expert(office_id) and public.office_active(office_id));
-- Müvekkili kalıcı silmeyi (KVKK silme talebi) yalnızca büro sahibi yapabilir; deneme bitse de yapabilir
create policy clients_del on public.clients for delete using (public.is_office_owner(office_id));

-- ===== Görünümler =====
-- Geciken: günü geçen ücretler − bütün ödemeler (ödeme en eski borçtan düşer)
create view public.client_stats with (security_invoker = true) as
select c.id as client_id, c.office_id, c.active, b.billed, p.paid, b.billed - p.paid as balance, greatest(b.due - p.paid, 0) as overdue, f.open_filings, f.next_due, d.missing_docs
from clients c
cross join lateral (select coalesce(sum(x.total), 0) as billed, coalesce(sum(x.total) filter (where x.due_on < tr_today()), 0) as due from charges x where x.client_id = c.id) b
cross join lateral (select coalesce(sum(case when y.kind = 'iade' then -y.amount else y.amount end), 0) as paid from payments y where y.client_id = c.id) p
cross join lateral (select count(*)::int as open_filings, min(z.due_on) as next_due from filings z where z.client_id = c.id and z.status in ('bekliyor','hazir')) f
cross join lateral (select count(*)::int as missing_docs from doc_items i where i.client_id = c.id and i.got_at is null) d;

-- ===== Kendiliğinden oluşan kayıtlar =====
-- Panel açılınca çalışır: 60 gün içinde günü gelecek beyannameler, geçen ayın evrak listesi, bu ayın aylık ücreti.
-- Silinen ücret geri gelmez; elle değiştirilen tarih korunur; tatil eklenince bekleyenlerin son günü yeniden hesaplanır.
create or replace function public.fill_office(p_office uuid)
returns void language plpgsql security definer set search_path = public as $$
declare t0 date := tr_today(); m date := date_trunc('month', tr_today())::date; o offices;
begin
  if not is_office_user(p_office) or not office_active(p_office) then return; end if;
  perform pg_advisory_xact_lock(hashtext('fill' || p_office::text));
  select * into o from offices where id = p_office;
  insert into filings(office_id, client_id, duty_type_id, name, period, every, due_on)
    select p_office, c.id, t.id, t.name, g.p, t.period, g.due
    from client_duties cd join clients c on c.id = cd.client_id and c.active join duty_types t on t.id = cd.duty_type_id and t.active
    cross join lateral (
      select s::date as p, duty_due(t, s::date) as due
      from generate_series(date_trunc(case t.period when 'aylik' then 'month' when 'uc_aylik' then 'quarter' else 'year' end, t0 - interval '24 months'), m,
        case t.period when 'aylik' then interval '1 month' when 'uc_aylik' then interval '3 months' else interval '1 year' end) s
      where s + case t.period when 'aylik' then interval '1 month' when 'uc_aylik' then interval '3 months' else interval '1 year' end > c.since
    ) g
    where cd.office_id = p_office and g.due between t0 and t0 + 60
    on conflict (client_id, duty_type_id, period) do nothing;
  update filings f set due_on = n.due from (select x.id, duty_due(t, x.period) as due from filings x join duty_types t on t.id = x.duty_type_id where x.office_id = p_office and x.status in ('bekliyor','hazir') and not x.due_fixed and x.due_on >= t0) n
    where f.id = n.id and n.due is not null and n.due <> f.due_on;
  insert into doc_items(office_id, client_id, period, name)
    select p_office, c.id, s::date, l from clients c, generate_series(c.docs_upto + interval '1 month', m - interval '1 month', interval '1 month') s, unnest(c.doc_list) l
    where c.office_id = p_office and c.active and s + interval '1 month' > c.since on conflict do nothing;
  update clients set docs_upto = (m - interval '1 month')::date where office_id = p_office and active and docs_upto < m - interval '1 month' and array_length(doc_list, 1) > 0;
  insert into charges(office_id, client_id, kind, title, period, amount, vat_rate, withhold_rate, due_on)
    select p_office, c.id, 'aylik', 'Aylık ücret', s::date, c.monthly_fee, o.vat_rate, case when c.withhold then o.withhold_rate else 0 end, s::date + o.fee_day - 1
    from clients c, generate_series(c.fee_upto + interval '1 month', m, interval '1 month') s
    where c.office_id = p_office and c.active and c.monthly_fee > 0 and s + interval '1 month' > c.since on conflict do nothing;
  update clients set fee_upto = m where office_id = p_office and active and monthly_fee > 0 and fee_upto < m;
end $$;

-- GİB süreyi uzattı: o beyannamenin o dönemdeki bütün bekleyenlerine yeni tarih
create or replace function public.extend_filings(p_office uuid, p_type uuid, p_period date, p_due date)
returns int language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  update filings set due_on = p_due, due_fixed = true where office_id = p_office and duty_type_id = p_type and period = p_period and status in ('bekliyor','hazir');
  get diagnostics n = row_count;
  return n;
end $$;

-- Toplu zam: aylık ücretleri yüzdeyle artırır, 50 ₺'ye yuvarlar. Yazılmış ücretler değişmez. (Yalnızca büro sahibi)
create or replace function public.raise_fees(p_office uuid, p_pct numeric)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_office_owner(p_office) or not office_active(p_office) then raise exception 'Yetki yok'; end if;
  if p_pct is null or p_pct <= 0 or p_pct > 200 then raise exception 'ORAN' using errcode = '22023'; end if;
  update clients set monthly_fee = greatest(round(monthly_fee * (1 + p_pct / 100) / 50) * 50, monthly_fee) where office_id = p_office and active and monthly_fee > 0;
  get diagnostics n = row_count;
  return n;
end $$;

-- Menfaat çatışması uyarısı (Avukatlık K. m.38): ad bir dosyada karşı taraf mı, karşı taraf bizim müvekkilimiz mi?
create or replace function public.norm_name(p text)
returns text language sql immutable set search_path = public as $$
  select trim(regexp_replace(translate(lower(translate(coalesce(p, ''), 'ÇĞIİÖŞÜ', 'cgiiosu')), 'çğıöşüâîû', 'cgiosuaiu'), '[^a-z0-9]+', ' ', 'g'));
$$;
create or replace function public.conflicts(p_office uuid, p_client text, p_opponent text)
returns json language plpgsql stable security definer set search_path = public as $$
declare a text := norm_name(p_client); b text := norm_name(p_opponent); ex boolean := is_office_expert(p_office);
begin
  if not is_office_user(p_office) then return '[]'::json; end if;
  return coalesce((select json_agg(x.t) from (
    select case when m.restricted and not ex then 'gizli bir dosyada karşı taraf görünüyor, büro sahibine sor' else format('"%s" dosyasında karşı taraf: %s', m.title, m.opponent) end as t from matters m
      where m.office_id = p_office and char_length(a) >= 4 and char_length(norm_name(m.opponent)) >= 4 and (' ' || norm_name(m.opponent) || ' ' like '% ' || a || ' %' or ' ' || a || ' ' like '% ' || norm_name(m.opponent) || ' %')
    union all
    select format('karşı taraf müvekkil listende: %s', c.name) from clients c
      where c.office_id = p_office and char_length(b) >= 4 and char_length(norm_name(c.name)) >= 4 and (' ' || norm_name(c.name) || ' ' like '% ' || b || ' %' or ' ' || b || ' ' like '% ' || norm_name(c.name) || ' %')
    limit 5) x), '[]'::json);
end $$;

-- ===== Hesap fonksiyonları =====
create or replace function public.create_office(p_name text, p_kind text, p_person text)
returns uuid language plpgsql security definer set search_path = public as $$
declare oid uuid;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if exists (select 1 from office_users where user_id = auth.uid()) then raise exception 'Zaten bir büron var'; end if;
  insert into offices(name, owner_id, kind, slug)
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'mm'), left(coalesce(nullif(replace(norm_name(p_name), ' ', '-'), ''), 'buro'), 40) || '-' || substr(md5(gen_random_uuid()::text), 1, 4))
    returning id into oid;
  insert into office_users(office_id, user_id, name, role) values (oid, auth.uid(), left(trim(p_person), 60), 'owner');
  insert into days_off(office_id, name, starts, ends, official) values
    (oid, 'Ramazan Bayramı', '2027-03-09', '2027-03-11', true), (oid, 'Kurban Bayramı', '2027-05-16', '2027-05-19', true);
  return oid;
end $$;

-- Ayarlar (plan alanlarını yalnızca yönetici değiştirir, burada kabul edilmez)
create or replace function public.update_office(p_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_office_owner(p_id) or not office_active(p_id) then raise exception 'Yetki yok'; end if;
  update offices set
    name = trim(p->>'name'), kind = p->>'kind', phone = nullif(trim(coalesce(p->>'phone', '')), ''), about = nullif(trim(coalesce(p->>'about', '')), ''), address = nullif(trim(coalesce(p->>'address', '')), ''),
    booking_enabled = (p->>'booking_enabled')::boolean, work_start = (p->>'work_start')::time, work_end = (p->>'work_end')::time,
    work_days = (select coalesce(array_agg(v::smallint order by v::smallint), '{}') from jsonb_array_elements_text(p->'work_days') v),
    topics = (select coalesce(array_agg(left(trim(v), 80)), '{}') from jsonb_array_elements_text(p->'topics') v where trim(v) <> ''),
    meeting_min = (p->>'meeting_min')::int, notice_hours = (p->>'notice_hours')::int, ahead_days = (p->>'ahead_days')::int, fee_day = (p->>'fee_day')::int,
    vat_rate = (p->>'vat_rate')::numeric, withhold_rate = (p->>'withhold_rate')::numeric, payment_note = nullif(trim(coalesce(p->>'payment_note', '')), '')
  where id = p_id;
end $$;

-- Ekip: davet bağlantısıyla katılma
create or replace function public.public_invite(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('office', o.name, 'name', i.name, 'role', i.role) from office_invites i join offices o on o.id = i.office_id where i.token = p_token and i.expires_at > now();
$$;
create or replace function public.accept_invite(p_token uuid)
returns text language plpgsql security definer set search_path = public as $$
declare i office_invites;
begin
  if auth.uid() is null then return 'giris'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if exists (select 1 from office_users where user_id = auth.uid()) then return 'var'; end if;
  delete from office_invites where token = p_token and expires_at > now() returning * into i; -- tek kullanımlık
  if not found then return 'gecersiz'; end if;
  insert into office_users(office_id, user_id, name, role) values (i.office_id, auth.uid(), i.name, i.role);
  return 'ok';
end $$;
create or replace function public.save_member(p_office uuid, p_user uuid, p_name text, p_role text, p_meets boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_office_owner(p_office) or not office_active(p_office) then raise exception 'Yetki yok'; end if;
  update office_users set name = trim(p_name), meets = p_meets, role = case when role = 'owner' then role when p_role in ('uzman','staff') then p_role else role end where office_id = p_office and user_id = p_user;
end $$;
-- İşten ayrılan kişi: erişimi hemen kapanır, sorumlusu olduğu açık işler boşa çıkar (deneme bitse de çalışır)
create or replace function public.remove_member(p_office uuid, p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not is_office_owner(p_office) then raise exception 'Yetki yok'; end if;
  if exists (select 1 from office_users where office_id = p_office and user_id = p_user and role = 'owner') then return 'gecersiz'; end if;
  if exists (select 1 from meetings where office_id = p_office and user_id = p_user and status in ('talep','onayli') and starts_at > now()) then return 'gorusme'; end if;
  delete from office_users where office_id = p_office and user_id = p_user and role <> 'owner';
  if not found then return 'gecersiz'; end if;
  update filings set assignee = null where office_id = p_office and assignee = p_user and status in ('bekliyor','hazir');
  update tasks set assignee = null where office_id = p_office and assignee = p_user and done_at is null;
  update hearings set assignee = null where office_id = p_office and assignee = p_user and status = 'planli';
  update matters set assignee = null where office_id = p_office and assignee = p_user and stage <> 'kapandi';
  return 'ok';
end $$;

-- ===== Online görüşme talebi (giriş yapmamış kişiler) =====
-- Verilen saatte boş olan ilk kişi (iç fonksiyon). Duruşmadan 1 saat önce ile 2 saat sonrası dolu sayılır.
create or replace function public.free_person(o public.offices, p_start timestamptz)
returns uuid language sql stable security definer set search_path = public as $$
  select u.user_id from office_users u where u.office_id = o.id and u.meets
    and not exists (select 1 from meetings x where x.user_id = u.user_id and x.status in ('talep','onayli') and x.starts_at < p_start + make_interval(mins => o.meeting_min) and x.ends_at > p_start)
    and not exists (select 1 from hearings h join matters y on y.id = h.matter_id where coalesce(h.assignee, y.assignee) = u.user_id and h.status = 'planli' and h.starts_at - interval '1 hour' < p_start + make_interval(mins => o.meeting_min) and h.starts_at + interval '2 hours' > p_start)
  order by (u.role = 'owner') desc, u.name limit 1;
$$;
create or replace function public.day_slots(o public.offices, p_day date)
returns table (t time) language sql stable security definer set search_path = public as $$
  select g::time from generate_series(p_day + o.work_start, p_day + o.work_end - make_interval(mins => o.meeting_min), make_interval(mins => greatest(o.meeting_min, 30))) g
  where p_day between tr_today() and tr_today() + o.ahead_days and extract(isodow from p_day)::smallint = any(o.work_days)
    and to_char(p_day, 'MM-DD') not in ('01-01','04-23','05-01','05-19','07-15','08-30','10-29') and not exists (select 1 from days_off d where d.office_id = o.id and p_day between d.starts and d.ends)
    and g at time zone 'Europe/Istanbul' > now() + make_interval(hours => o.notice_hours)
    and free_person(o, g at time zone 'Europe/Istanbul') is not null;
$$;
create or replace function public.public_office(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', o.name, 'kind', o.kind, 'phone', o.phone, 'about', o.about, 'address', o.address, 'active', office_active(o.id), 'today', tr_today(), 'ahead_days', o.ahead_days, 'meeting_min', o.meeting_min, 'work_days', o.work_days, 'topics', o.topics)
  from offices o where o.slug = p_slug and o.booking_enabled;
$$;
-- Boş saatler. Kimin nerede olduğu bilinmez.
create or replace function public.public_slots(p_slug text, p_day date)
returns json language sql stable security definer set search_path = public as $$
  select coalesce((select json_agg(to_char(d.t, 'HH24:MI') order by d.t) from day_slots(o, p_day) d), '[]'::json) from offices o where o.slug = p_slug and o.booking_enabled and office_active(o.id);
$$;
create or replace function public.request_meeting(p_slug text, p_topic text, p_day date, p_time time, p_name text, p_phone text, p_consent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare o offices; ph text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); st timestamptz := (p_day + p_time) at time zone 'Europe/Istanbul'; u uuid; tok uuid;
begin
  if not coalesce(p_consent, false) then return json_build_object('s', 'riza_yok'); end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(ph) < 10 then return json_build_object('s', 'eksik'); end if;
  if p_day is null or p_time is null then return json_build_object('s', 'saat'); end if;
  select * into o from offices where slug = p_slug and booking_enabled;
  if not found or not office_active(o.id) then return json_build_object('s', 'kapali'); end if;
  perform pg_advisory_xact_lock(hashtext(o.id::text)); -- aynı anda gelen iki istek aynı saati alamasın
  -- Kötüye kullanım sınırı: bir telefonun en fazla 2 açık talebi; büroya günde en çok 30 online istek
  if (select count(*) from meetings where office_id = o.id and phone_key = ph and source = 'online' and status = 'talep' and starts_at > now()) >= 2
     or (select count(*) from meetings where office_id = o.id and source = 'online' and created_at > now() - interval '24 hours') >= 30 then return json_build_object('s', 'limit'); end if;
  if not exists (select 1 from day_slots(o, p_day) d where d.t = p_time) then return json_build_object('s', 'dolu'); end if;
  u := free_person(o, st);
  insert into meetings(office_id, user_id, name, phone, topic, starts_at, minutes, status, source, consent_at)
    values (o.id, u, left(trim(p_name), 100), left(trim(p_phone), 30), (select x from unnest(o.topics) x where x = p_topic limit 1), st, o.meeting_min, 'talep', 'online', now()) returning token into tok;
  return json_build_object('s', 'ok', 'token', tok);
exception when exclusion_violation then return json_build_object('s', 'dolu');
end $$;
create or replace function public.public_meeting(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('office', o.name, 'phone', o.phone, 'address', o.address, 'slug', case when o.booking_enabled and office_active(o.id) then o.slug end, 'topic', m.topic, 'starts_at', m.starts_at, 'minutes', m.minutes, 'status', m.status, 'past', m.starts_at < now())
  from meetings m join offices o on o.id = m.office_id where m.token = p_token and m.starts_at > now() - interval '30 days';
$$;
create or replace function public.cancel_meeting(p_token uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  update meetings set status = 'iptal' where token = p_token and status in ('talep','onayli') and starts_at > now();
  return case when found then 'ok' else 'gecersiz' end;
end $$;

-- ===== Müvekkilin sayfası (giriş yok, gizli bağlantı) =====
-- Vergi numarası, telefon, not, dosya adı, karşı taraf ve gizli dosyalar dönmez.
create or replace function public.public_client(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('office', o.name, 'phone', o.phone, 'address', o.address, 'payment_note', o.payment_note, 'name', c.name, 'active', office_active(o.id), 'slug', case when o.booking_enabled and office_active(o.id) then o.slug end,
    'docs', coalesce((select json_agg(json_build_object('id', d.id, 'period', d.period, 'name', d.name, 'sent', d.sent_at is not null, 'got', d.got_at is not null) order by d.period, d.name) from doc_items d
      where d.client_id = c.id and (d.got_at is null or d.period >= (date_trunc('month', tr_today()) - interval '1 month')::date)), '[]'::json),
    'taxes', coalesce((select json_agg(json_build_object('name', f.name, 'period', f.period, 'every', f.every, 'amount', f.amount, 'pay_on', f.pay_on) order by f.pay_on, f.name) from filings f where f.client_id = c.id and f.status = 'verildi' and f.amount > 0 and f.pay_on >= tr_today() - 7), '[]'::json),
    'hearings', coalesce((select json_agg(json_build_object('kind', h.kind, 'starts_at', h.starts_at, 'place', h.place) order by h.starts_at) from hearings h join matters m on m.id = h.matter_id
      where m.client_id = c.id and not m.restricted and h.status = 'planli' and h.starts_at > now() - interval '6 hours'), '[]'::json),
    'charges', coalesce((select json_agg(json_build_object('title', x.title, 'period', x.period, 'total', x.total, 'due_on', x.due_on) order by x.due_on desc) from (select * from charges y where y.client_id = c.id order by y.due_on desc limit 6) x), '[]'::json),
    'balance', s.balance, 'overdue', s.overdue)
  from clients c join offices o on o.id = c.office_id join client_stats s on s.client_id = c.id where c.token = p_token and c.active and c.share_page;
$$;
create or replace function public.mark_docs(p_token uuid, p_ids uuid[])
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update doc_items d set sent_at = now() from clients c where c.id = d.client_id and c.token = p_token and c.active and c.share_page and office_active(c.office_id) and d.id = any(p_ids) and d.got_at is null and d.sent_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- ===== Yetkiler =====
-- Supabase yeni fonksiyonları herkese açar: önce hepsini kapat, sonra yalnızca gerekenleri aç
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_office_user(uuid), public.is_office_owner(uuid), public.is_office_expert(uuid), public.matter_ok(uuid, uuid), public.office_active(uuid), public.tr_today(), public.tr_date(timestamptz),
  public.create_office(text, text, text), public.update_office(uuid, jsonb), public.accept_invite(uuid), public.save_member(uuid, uuid, text, text, boolean), public.remove_member(uuid, uuid),
  public.fill_office(uuid), public.extend_filings(uuid, uuid, date, date), public.raise_fees(uuid, numeric), public.calc_deadline(uuid, date, int, text, boolean, boolean), public.conflicts(uuid, text, text) to authenticated;
grant execute on function public.public_invite(uuid), public.public_office(text), public.public_slots(text, date), public.request_meeting(text, text, date, time, text, text, boolean),
  public.public_meeting(uuid), public.cancel_meeting(uuid), public.public_client(uuid), public.mark_docs(uuid, uuid[]) to anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
