-- UstaPlan: tesisat, klima, elektrik ve tadilat firmaları için çok kiracılı teklif, iş emri, malzeme ve garanti şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Özel nitelikli (sağlık vb.) kişisel veri işlenmez. Kapı kodu / anahtar notu ayrı alanda durur; ekibe yalnızca iş günü görünür.

create extension if not exists btree_gist with schema extensions;

-- Firmalar (kiracılar)
create table public.firms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'tesisat' check (kind in ('tesisat','klima','elektrik','tadilat')),
  slug text not null unique,
  phone text check (char_length(phone) <= 30),
  about text check (char_length(about) <= 600),                                 -- online sayfada görünen kısa tanıtım
  office text check (char_length(office) <= 300),                               -- teklifte görünen firma adresi
  tax_info text check (char_length(tax_info) <= 100),                           -- teklifte görünen vergi dairesi / no
  districts text check (char_length(districts) <= 600),                         -- hizmet verilen ilçeler, virgülle (boş = her yer)
  booking_enabled boolean not null default true,
  auto_confirm boolean not null default false,                                  -- online talep kendiliğinden onaylansın mı
  work_start time not null default '09:00',
  work_end time not null default '18:00',
  work_days smallint[] not null default '{1,2,3,4,5,6}' check (work_days <@ '{1,2,3,4,5,6,7}'::smallint[]), -- 1 = Pazartesi (online talep için)
  travel_min smallint not null default 30 check (travel_min between 0 and 240), -- iki iş arasında yol payı
  notice_hours smallint not null default 3 check (notice_hours between 0 and 168), -- online en geç kaç saat önce
  ahead_days smallint not null default 30 check (ahead_days between 1 and 120),
  cancel_hours smallint not null default 3 check (cancel_hours between 0 and 168), -- müşteri en geç kaç saat önce kendisi iptal edebilir
  quote_days smallint not null default 15 check (quote_days between 1 and 180), -- teklif kaç gün geçerli
  warranty_months smallint not null default 12 check (warranty_months between 0 and 120), -- varsayılan işçilik garantisi
  vat smallint not null default 0 check (vat in (0,1,10,20)),                   -- teklifte varsayılan KDV (0 = fiyatlara dahil)
  quote_terms text check (char_length(quote_terms) <= 1000),                    -- teklifin altındaki şartlar
  payment_note text check (char_length(payment_note) <= 300),                   -- ör. IBAN
  quote_no int not null default 0,                                              -- son teklif numarası
  plan text not null default 'trial' check (plan in ('trial','baslangic','pro','sinirsiz','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  check (work_end > work_start)
);

-- Kullanıcılar: owner (firma sahibi), staff (ofis çalışanı: ayar, hizmet, ekip ve kalıcı silme yapamaz). Ustalar giriş yapmaz, bağlantıyla çalışır.
create table public.firm_users (
  firm_id uuid not null references public.firms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff')),
  primary key (firm_id, user_id)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  members text check (char_length(members) <= 200),                              -- ör. Mehmet Usta, Ali
  phone text check (char_length(phone) <= 30),
  online boolean not null default true,                                          -- online taleplere açık mı
  active boolean not null default true,
  sort int not null default 0,
  token uuid not null unique default gen_random_uuid(),                          -- ekibin telefonundaki günlük iş sayfası
  created_at timestamptz not null default now(),
  unique (firm_id, name)
);

-- İzin ve tatil: ekip boşsa bütün firma kapalı
create table public.leaves (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  starts date not null,
  ends date not null,
  note text check (char_length(note) <= 100),
  check (ends >= starts and ends - starts <= 366)
);
create index on public.leaves (firm_id, ends);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  pricing text not null default 'sabit' check (pricing in ('sabit','baslayan','kesif')), -- sabit fiyat, "...'den başlar" ya da keşif
  price numeric(12,2) not null default 0 check (price >= 0),
  minutes smallint not null default 60 check (minutes between 15 and 720),
  warranty_months smallint not null default 0 check (warranty_months between 0 and 120),
  checklist text[] not null default '{}' check (coalesce(array_length(checklist, 1), 0) <= 40),
  info text check (char_length(info) <= 200),
  online boolean not null default true,
  active boolean not null default true,
  sort int not null default 0,
  unique (firm_id, name)
);

-- Malzeme listesi. Stok ayrı tutulmaz, hareketlerden hesaplanır (material_stock görünümü).
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  unit text not null default 'adet' check (char_length(unit) between 1 and 12),
  cost numeric(12,2) not null default 0 check (cost >= 0),                       -- alış
  price numeric(12,2) not null default 0 check (price >= 0),                     -- satış
  min_stock numeric(10,2) not null default 0 check (min_stock >= 0),
  warranty_months smallint not null default 0 check (warranty_months between 0 and 120), -- ürün garantisi
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (firm_id, name)
);
create table public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  qty numeric(10,2) not null check (qty <> 0),                                   -- alım +, sayım düzeltmesi / fire −
  note text check (char_length(note) <= 100),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  created_at timestamptz not null default now()
);
create index on public.stock_moves (material_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  phone text check (char_length(phone) <= 30),
  phone_key text generated always as (nullif(right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10), '')) stored, -- 05xx / +905xx aynı sayılır
  company text check (char_length(company) <= 100),
  email text check (char_length(email) <= 200),
  consent_at timestamptz,                          -- aydınlatıldı + WhatsApp ile iletişim izni
  source text not null default 'panel' check (source in ('panel','online')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create unique index customers_phone_uq on public.customers (firm_id, phone_key);

-- Adres kartı: bir müşterinin evi, dükkânı, yazlığı ayrı ayrı
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  label text not null default 'Ev' check (char_length(label) between 1 and 40),
  district text check (char_length(district) <= 60),
  address text not null check (char_length(address) between 5 and 300),
  entry_note text check (char_length(entry_note) <= 300),                        -- kapı kodu, anahtar kimde: ekip yalnızca iş günü görür
  note text check (char_length(note) <= 300),                                    -- ör. vana mutfak dolabının altında
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.addresses (customer_id);
create index on public.addresses (firm_id);

-- Müşterideki cihaz (klima, kombi, hidrofor) ve bakım aralığı
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  address_id uuid not null references public.addresses(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),                -- ör. Salon kliması, 12.000 BTU
  serial text check (char_length(serial) <= 60),
  every_months smallint check (every_months between 1 and 60),                   -- boş = bakım hatırlatması yok
  last_done date not null default (now() at time zone 'Europe/Istanbul')::date,  -- sistem dışındaki son bakım ya da montaj
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.devices (customer_id);
create index on public.devices (firm_id);

-- ===== Teklif =====
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  address_id uuid not null references public.addresses(id) on delete cascade,
  no int not null default 0,                                                     -- firma içinde sıra (tetikleyici yazar)
  title text not null check (char_length(title) between 1 and 100),
  status text not null default 'taslak' check (status in ('taslak','gonderildi','onaylandi','reddedildi')),
  vat smallint not null default 0 check (vat in (0,1,10,20)),                    -- 0 = fiyatlara KDV dahil
  discount numeric(12,2) not null default 0 check (discount >= 0),
  valid_until date not null,
  warranty_months smallint not null default 0 check (warranty_months between 0 and 120),
  days smallint not null default 1 check (days between 1 and 60),                -- tahmini iş süresi
  note text check (char_length(note) <= 1000),                                   -- müşteri görür
  sent_at timestamptz,
  answered_at timestamptz,
  answer_name text check (char_length(answer_name) <= 100),                      -- bağlantıdan onaylayan kişinin yazdığı ad
  answer_note text check (char_length(answer_note) <= 300),
  answered_by text check (answered_by in ('musteri','firma')),
  token uuid not null unique default gen_random_uuid(),                          -- müşterinin teklif sayfası
  created_at timestamptz not null default now(),
  unique (firm_id, no)
);
create index on public.quotes (customer_id);

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  quote_id uuid not null references public.quotes(id) on delete cascade,
  kind text not null default 'iscilik' check (kind in ('iscilik','malzeme')),
  material_id uuid references public.materials(id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  qty numeric(10,2) not null default 1 check (qty > 0),
  unit text not null default 'iş' check (char_length(unit) between 1 and 12),
  price numeric(12,2) not null default 0 check (price >= 0),                     -- birim fiyat
  cost numeric(12,2) not null default 0 check (cost >= 0),                       -- birim maliyet: müşteriye ve ekibe hiç gösterilmez
  warranty_months smallint not null default 0 check (warranty_months between 0 and 120), -- ürün garantisi
  sort int not null default 0
);
create index on public.quote_items (quote_id);
create index on public.quote_items (firm_id);

-- ===== İş emri =====
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  address_id uuid not null references public.addresses(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,                   -- boş = ekip atanmadı
  service_id uuid references public.services(id) on delete set null,
  quote_id uuid unique references public.quotes(id) on delete set null,          -- bir tekliften bir iş çıkar
  device_id uuid references public.devices(id) on delete set null,
  warranty_of uuid references public.jobs(id) on delete set null,                -- garanti kapsamında gidilen iş
  title text not null check (char_length(title) between 1 and 100),
  starts_at timestamptz not null,
  minutes smallint not null default 60 check (minutes between 15 and 720),       -- günde çalışılan süre
  days smallint not null default 1 check (days between 1 and 60),                -- kaç takvim günü sürer
  last_day date not null default current_date,                                   -- tetikleyici yazar
  busy_until timestamptz not null default now(),                                 -- son günün bitişi + yol payı (tetikleyici yazar)
  status text not null default 'planli' check (status in ('talep','planli','basladi','bitti','iptal')),
  source text not null default 'telefon' check (source in ('telefon','online','teklif','garanti')),
  vat smallint not null default 0 check (vat in (0,1,10,20)),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  warranty_months smallint not null default 0 check (warranty_months between 0 and 120), -- işçilik garantisi, iş bitince başlar
  checklist text[] not null default '{}' check (coalesce(array_length(checklist, 1), 0) <= 40),
  done smallint[] not null default '{}' check (coalesce(array_length(done, 1), 0) <= 40), -- tamamlanan maddelerin sırası (1'den)
  note text check (char_length(note) <= 500),                                    -- arıza tarifi / iş notu (ekip görür)
  report text check (char_length(report) <= 500),                                -- ekibin yazdığı "ne yapıldı" (müşteri görür)
  cancelled_by text check (cancelled_by in ('musteri','firma')),
  started_at timestamptz,
  finished_at timestamptz,
  rating smallint check (rating between 1 and 5),
  rating_note text check (char_length(rating_note) <= 300),
  claim_at timestamptz,                                                          -- müşterinin garanti talebi
  claim_note text check (char_length(claim_note) <= 300),
  token uuid not null unique default gen_random_uuid(),                          -- müşterinin bu işe ait sayfası
  created_at timestamptz not null default now(),
  check (warranty_of is null or warranty_of <> id),
  -- Aynı ekip aynı anda iki işte olamaz (yol payı dahil; çok günlük işte aradaki günler de dolu sayılır)
  constraint team_busy exclude using gist (team_id with =, tstzrange(starts_at, busy_until, '[)') with &&)
    where (team_id is not null and status in ('talep','planli','basladi'))
);
create index on public.jobs (firm_id, starts_at);
create index on public.jobs (firm_id, last_day);
create index on public.jobs (customer_id);
create index on public.jobs (address_id);
create index on public.jobs (device_id);
create index on public.jobs (warranty_of);

create table public.job_items (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  kind text not null default 'iscilik' check (kind in ('iscilik','malzeme')),
  material_id uuid references public.materials(id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  qty numeric(10,2) not null default 1 check (qty > 0),
  unit text not null default 'iş' check (char_length(unit) between 1 and 12),
  price numeric(12,2) not null default 0 check (price >= 0),
  cost numeric(12,2) not null default 0 check (cost >= 0),
  warranty_months smallint not null default 0 check (warranty_months between 0 and 120),
  serial text check (char_length(serial) <= 60),
  by_team boolean not null default false,                                        -- sahada ekip ekledi
  sort int not null default 0
);
create index on public.job_items (job_id);
create index on public.job_items (material_id);
create index on public.job_items (firm_id);
create unique index one_team_item on public.job_items (job_id, material_id) where (by_team);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  quote_id uuid references public.quotes(id) on delete set null,                 -- kapora: teklif işe dönünce işin hesabına geçer
  job_id uuid references public.jobs(id) on delete set null,
  kind text not null default 'odeme' check (kind in ('odeme','iade')),
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Nakit' check (method in ('Kart','Nakit','Havale')),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  team_id uuid references public.teams(id) on delete set null,                   -- parayı yerinde alan ekip
  handed_at timestamptz,                                                         -- ekip parayı ofise teslim etti
  created_at timestamptz not null default now()
);
create index on public.payments (firm_id, date);
create index on public.payments (customer_id);
create index on public.payments (job_id);
create unique index one_team_payment on public.payments (job_id) where (team_id is not null); -- ekip bir iş için tek tahsilat yazar

-- ===== Yetki yardımcıları =====
create or replace function public.is_firm_user(fid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from firm_users where firm_id = fid and user_id = auth.uid());
$$;
create or replace function public.is_firm_owner(fid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from firm_users where firm_id = fid and user_id = auth.uid() and role = 'owner');
$$;
-- Abonelik aktif mi (deneme veya ödenmiş dönem)
create or replace function public.firm_active(fid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(paid_until > now(), false) or (plan = 'trial' and trial_ends_at > now()) from firms where id = fid), false);
$$;
create or replace function public.tr_today()
returns date language sql stable set search_path = public as $$ select (now() at time zone 'Europe/Istanbul')::date; $$;
create or replace function public.tr_date(t timestamptz)
returns date language sql stable set search_path = public as $$ select (t at time zone 'Europe/Istanbul')::date; $$;
-- Ara toplam, indirim ve KDV'den genel toplam
create or replace function public.grand(p_sub numeric, p_discount numeric, p_vat int)
returns numeric language sql immutable set search_path = public as $$ select round(greatest(coalesce(p_sub, 0) - p_discount, 0) * (100 + p_vat) / 100, 2); $$;
-- Ekip bu günlerde izinli mi; firma tatili yalnızca başlangıç gününe bakar (uzun iş araya giren bayramda sürer)
create or replace function public.on_leave(p_firm uuid, p_team uuid, p_from date, p_to date)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from leaves where firm_id = p_firm and ((team_id is null and p_from between starts and ends) or (team_id = p_team and starts <= p_to and ends >= p_from)));
$$;

-- ===== Tetikleyiciler =====
-- Bir firmanın kaydı başka firmanın müşterisine / adresine / ekibine / malzemesine bağlanamaz
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
declare n jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end; f uuid := new.firm_id; c uuid := (n->>'customer_id')::uuid; k text; v uuid; ok boolean;
begin
  foreach k in array array['customer_id','address_id','team_id','service_id','material_id','device_id','quote_id','job_id','warranty_of'] loop
    v := (n->>k)::uuid;
    continue when v is null or (tg_op = 'UPDATE' and n->>k = o->>k and n->>'firm_id' = o->>'firm_id' and n->>'customer_id' is not distinct from o->>'customer_id');
    ok := case k
      when 'customer_id' then exists (select 1 from customers where id = v and firm_id = f)
      when 'address_id' then exists (select 1 from addresses where id = v and customer_id = c and firm_id = f)
      when 'team_id' then exists (select 1 from teams where id = v and firm_id = f)
      when 'service_id' then exists (select 1 from services where id = v and firm_id = f)
      when 'material_id' then exists (select 1 from materials where id = v and firm_id = f)
      when 'device_id' then exists (select 1 from devices where id = v and customer_id = c and firm_id = f)
      when 'quote_id' then exists (select 1 from quotes where id = v and firm_id = f and (c is null or customer_id = c))
      else exists (select 1 from jobs where id = v and firm_id = f and (c is null or customer_id = c)) end;
    if not ok then raise exception 'Bağlantı geçersiz: %', k; end if;
  end loop;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['leaves','stock_moves','addresses','devices','quotes','quote_items','jobs','job_items','payments'] loop
    execute format('create trigger %1$s_refs before insert or update on public.%1$s for each row execute function public.check_refs()', t);
  end loop;
end $$;

-- Teklif numarası, durum saatleri ve onaylanan teklifin kilidi
create or replace function public.set_quote()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update firms set quote_no = quote_no + 1 where id = new.firm_id returning quote_no into new.no;
  else
    new.no := old.no;
    if old.status = 'onaylandi' then
      if new.status <> 'onaylandi' and exists (select 1 from jobs where quote_id = old.id) then raise exception 'ISE_DONDU' using errcode = '22023'; end if;
      if new.status = 'onaylandi' and (new.title, new.vat, new.discount, new.customer_id, new.warranty_months, new.note) is distinct from (old.title, old.vat, old.discount, old.customer_id, old.warranty_months, old.note) then
        raise exception 'KILITLI' using errcode = '22023';
      end if;
    end if;
  end if;
  if new.status = 'taslak' then new.sent_at := null; else new.sent_at := coalesce(new.sent_at, now()); end if;
  if new.status in ('onaylandi','reddedildi') then
    new.answered_at := coalesce(new.answered_at, now()); new.answered_by := coalesce(new.answered_by, 'firma');
  else
    new.answered_at := null; new.answered_by := null; new.answer_name := null; new.answer_note := null;
  end if;
  return new;
end $$;
create trigger quotes_set before insert or update on public.quotes for each row execute function public.set_quote();

create or replace function public.lock_items()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from quotes where status = 'onaylandi' and id = case when tg_op = 'DELETE' then old.quote_id else new.quote_id end)
     and not (tg_op = 'UPDATE' and new.material_id is null and (to_jsonb(new) - 'material_id') = (to_jsonb(old) - 'material_id')) then -- malzeme kartı silinince bağ kopabilir
    raise exception 'KILITLI' using errcode = '22023';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger quote_items_lock before insert or update or delete on public.quote_items for each row execute function public.lock_items();

-- Meşgul aralığı, izin günü ve durum saatleri
create or replace function public.set_job()
returns trigger language plpgsql security definer set search_path = public as $$
declare gap int;
begin
  if tg_op = 'INSERT' or new.starts_at <> old.starts_at or new.minutes <> old.minutes or new.days <> old.days or new.team_id is distinct from old.team_id then
    select travel_min into gap from firms where id = new.firm_id;
    new.last_day := tr_date(new.starts_at) + new.days - 1;
    new.busy_until := new.starts_at + make_interval(days => new.days - 1, mins => new.minutes + coalesce(gap, 0));
    if new.team_id is not null and new.status in ('talep','planli') and on_leave(new.firm_id, new.team_id, tr_date(new.starts_at), new.last_day) then
      raise exception 'IZINLI' using errcode = '22023';
    end if;
  else
    new.busy_until := old.busy_until; new.last_day := old.last_day;
  end if;
  if new.status in ('talep','planli') then new.started_at := null; end if;
  if new.status in ('basladi','bitti') then new.started_at := coalesce(new.started_at, now()); end if;
  if new.status = 'bitti' then new.finished_at := coalesce(new.finished_at, now());
  else new.finished_at := null; new.rating := null; new.rating_note := null; new.claim_at := null; new.claim_note := null; end if;
  if new.status <> 'iptal' then new.cancelled_by := null; end if;
  return new;
end $$;
create trigger jobs_set before insert or update on public.jobs for each row execute function public.set_job();

-- ===== Satır düzeyinde güvenlik: her firma yalnızca kendi verisini görür =====
alter table public.firms enable row level security;
alter table public.firm_users enable row level security;
alter table public.teams enable row level security;
alter table public.leaves enable row level security;
alter table public.services enable row level security;
alter table public.materials enable row level security;
alter table public.stock_moves enable row level security;
alter table public.customers enable row level security;
alter table public.addresses enable row level security;
alter table public.devices enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
alter table public.jobs enable row level security;
alter table public.job_items enable row level security;
alter table public.payments enable row level security;

create policy firms_read on public.firms for select using (public.is_firm_user(id));
create policy fu_read on public.firm_users for select using (public.is_firm_user(firm_id));

-- Deneme bitip ödeme yapılmadıysa yazma veritabanında da reddedilir (salt okunur)
do $$
declare t text;
begin
  foreach t in array array['teams','leaves','services','materials','stock_moves','customers','addresses','devices','quotes','quote_items','jobs','job_items','payments'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_firm_user(firm_id))', t);
  end loop;
  foreach t in array array['leaves','materials','stock_moves','customers','addresses','devices','quotes','quote_items','jobs','job_items','payments'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_firm_user(firm_id) and public.firm_active(firm_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_firm_user(firm_id) and public.firm_active(firm_id)) with check (public.is_firm_user(firm_id) and public.firm_active(firm_id))', t);
  end loop;
  -- Adres, cihaz ve malzeme kartı silinmez, kapatılır (geçmiş işler ve stok kaybolmasın)
  foreach t in array array['leaves','stock_moves','quote_items','jobs','job_items','payments'] loop
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_firm_user(firm_id) and public.firm_active(firm_id))', t);
  end loop;
  -- Ekip ve hizmet fiyatlarını yalnızca firma sahibi değiştirir
  foreach t in array array['teams','services'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_firm_owner(firm_id) and public.firm_active(firm_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_firm_owner(firm_id) and public.firm_active(firm_id)) with check (public.is_firm_owner(firm_id) and public.firm_active(firm_id))', t);
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_firm_owner(firm_id) and public.firm_active(firm_id))', t);
  end loop;
end $$;
-- Onaylanan teklif silinemez
create policy quotes_del on public.quotes for delete using (public.is_firm_user(firm_id) and public.firm_active(firm_id) and status <> 'onaylandi');
-- Müşteriyi kalıcı silmeyi (KVKK silme talebi) yalnızca firma sahibi yapabilir; deneme bitse de yapabilir
create policy customers_del on public.customers for delete using (public.is_firm_owner(firm_id));

-- ===== Görünümler =====
create view public.quote_totals with (security_invoker = true) as
select q.id as quote_id, q.firm_id, coalesce(i.sub, 0) as sub, grand(i.sub, q.discount, q.vat) as total, coalesce(i.cost, 0) as cost,
  coalesce((select sum(case when p.kind = 'iade' then -p.amount else p.amount end) from payments p where p.quote_id = q.id), 0) as paid,
  (select j.id from jobs j where j.quote_id = q.id) as job_id
from quotes q left join lateral (select sum(round(x.qty * x.price, 2)) as sub, sum(round(x.qty * x.cost, 2)) as cost from quote_items x where x.quote_id = q.id) i on true;

create view public.job_totals with (security_invoker = true) as
select j.id as job_id, j.firm_id, j.customer_id, j.status, tr_date(j.finished_at) as finished_day, coalesce(i.sub, 0) as sub, grand(i.sub, j.discount, j.vat) as total, coalesce(i.cost, 0) as cost,
  coalesce((select sum(case when p.kind = 'iade' then -p.amount else p.amount end) from payments p where p.job_id = j.id), 0) as paid
from jobs j left join lateral (select sum(round(x.qty * x.price, 2)) as sub, sum(round(x.qty * x.cost, 2)) as cost from job_items x where x.job_id = j.id) i on true;

-- Müşteri özeti. Bakiye: biten işlerin tutarı − (ödenen − iade). Planlı iş ve teklif borç sayılmaz.
create view public.customer_stats with (security_invoker = true) as
select c.id as customer_id, c.firm_id, j.jobs, j.last_job, j.next_job, j.rating, t.billed, p.paid, t.billed - p.paid as balance,
  (select count(*)::int from quotes q where q.customer_id = c.id and q.status = 'gonderildi' and q.valid_until >= tr_today()) as open_quotes
from customers c
cross join lateral (
  select count(*) filter (where x.status = 'bitti')::int as jobs, max(x.finished_at) filter (where x.status = 'bitti') as last_job,
    min(x.starts_at) filter (where x.status in ('talep','planli') and x.starts_at > now()) as next_job, round(avg(x.rating), 1) as rating
  from jobs x where x.customer_id = c.id
) j
cross join lateral (select coalesce(sum(x.total), 0) as billed from job_totals x where x.customer_id = c.id and x.status = 'bitti') t
cross join lateral (select coalesce(sum(case when y.kind = 'iade' then -y.amount else y.amount end), 0) as paid from payments y where y.customer_id = c.id) p;

-- Stok = girişler − başlayan ve biten işlerde kullanılan. Ayrılan = planlı işlerde yazılı olan.
create view public.material_stock with (security_invoker = true) as
select m.id as material_id, m.firm_id, s.stock, s.reserved, s.stock - s.reserved as free, greatest(m.min_stock - (s.stock - s.reserved), 0) as missing
from materials m cross join lateral (
  select coalesce((select sum(v.qty) from stock_moves v where v.material_id = m.id), 0)
      - coalesce((select sum(i.qty) from job_items i join jobs j on j.id = i.job_id where i.material_id = m.id and j.status in ('basladi','bitti')), 0) as stock,
    coalesce((select sum(i.qty) from job_items i join jobs j on j.id = i.job_id where i.material_id = m.id and j.status = 'planli'), 0) as reserved
) s;

-- Garantiler: işçilik (işin kendisi) ve garantisi olan ürünler; işin bittiği gün başlar
create view public.warranties with (security_invoker = true) as
select j.id as job_id, null::uuid as item_id, j.firm_id, j.customer_id, j.address_id, 'iscilik' as kind, j.title as name, null::text as serial, tr_date(j.finished_at) as starts, j.warranty_months as months,
  (tr_date(j.finished_at) + make_interval(months => j.warranty_months))::date as until
from jobs j where j.status = 'bitti' and j.warranty_months > 0
union all
select j.id, i.id, j.firm_id, j.customer_id, j.address_id, 'urun', i.name, i.serial, tr_date(j.finished_at), i.warranty_months, (tr_date(j.finished_at) + make_interval(months => i.warranty_months))::date
from jobs j join job_items i on i.job_id = j.id where j.status = 'bitti' and i.warranty_months > 0;

-- Bakım zamanı: son bakım (elle yazılan ya da bu cihaza bağlı biten son iş) + aralık
create view public.device_due with (security_invoker = true) as
select d.id as device_id, d.firm_id, d.customer_id, d.active, l.last_done, (l.last_done + make_interval(months => d.every_months))::date as due,
  exists (select 1 from jobs j where j.device_id = d.id and j.status in ('talep','planli','basladi')) as planned
from devices d cross join lateral (
  select greatest(d.last_done, (select max(tr_date(j.finished_at)) from jobs j where j.device_id = d.id and j.status = 'bitti')) as last_done
) l;

-- ===== Teklif ve iş emri kaydı =====
-- Teklifi kalemleriyle tek seferde kaydeder
create or replace function public.save_quote(p_id uuid, p_firm uuid, p jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare qid uuid := p_id;
begin
  if jsonb_array_length(coalesce(p->'items', '[]')) not between 1 and 100 then raise exception 'KALEM' using errcode = '22023'; end if;
  if qid is null then
    insert into quotes(firm_id, customer_id, address_id, title, vat, discount, valid_until, warranty_months, days, note)
      values (p_firm, (p->>'customer_id')::uuid, (p->>'address_id')::uuid, p->>'title', (p->>'vat')::int, (p->>'discount')::numeric, (p->>'valid_until')::date, (p->>'warranty_months')::int, (p->>'days')::int,
        nullif(trim(coalesce(p->>'note', '')), '')) returning id into qid;
  else
    update quotes set title = p->>'title', vat = (p->>'vat')::int, discount = (p->>'discount')::numeric, valid_until = (p->>'valid_until')::date, warranty_months = (p->>'warranty_months')::int,
      days = (p->>'days')::int, note = nullif(trim(coalesce(p->>'note', '')), '') where id = qid and firm_id = p_firm and status <> 'onaylandi';
    if not found then raise exception 'KILITLI' using errcode = '22023'; end if;
    delete from quote_items where quote_id = qid;
  end if;
  insert into quote_items(firm_id, quote_id, kind, material_id, name, qty, unit, price, cost, warranty_months, sort)
    select p_firm, qid, i->>'kind', (i->>'material_id')::uuid, i->>'name', (i->>'qty')::numeric, i->>'unit', (i->>'price')::numeric, (i->>'cost')::numeric, (i->>'warranty_months')::int, n
    from jsonb_array_elements(p->'items') with ordinality x(i, n);
  return qid;
end $$;

-- Onaylanan teklifi iş emrine çevirir: kalemler, KDV, indirim, garanti ve kapora aynen geçer; işçilik kalemleri ekibin kontrol listesi olur
create or replace function public.quote_to_job(p_quote uuid, p_team uuid, p_start timestamptz, p_minutes int, p_days int, p_note text)
returns uuid language plpgsql security invoker set search_path = public as $$
declare q quotes; jid uuid;
begin
  select * into q from quotes where id = p_quote for update;
  if not found or q.status <> 'onaylandi' then raise exception 'ONAYSIZ' using errcode = '22023'; end if;
  insert into jobs(firm_id, customer_id, address_id, team_id, quote_id, title, starts_at, minutes, days, source, vat, discount, warranty_months, checklist, note)
    values (q.firm_id, q.customer_id, q.address_id, p_team, q.id, q.title, p_start, p_minutes, p_days, 'teklif', q.vat, q.discount, q.warranty_months,
      coalesce((select array_agg(x.name order by x.sort) from (select name, sort from quote_items where quote_id = q.id and kind = 'iscilik' order by sort limit 40) x), '{}'), nullif(trim(coalesce(p_note, '')), ''))
    returning id into jid;
  insert into job_items(firm_id, job_id, kind, material_id, name, qty, unit, price, cost, warranty_months, sort)
    select firm_id, jid, kind, material_id, name, qty, unit, price, cost, warranty_months, sort from quote_items where quote_id = q.id;
  update payments set job_id = jid where quote_id = q.id and job_id is null;
  return jid;
end $$;

-- İş kalemlerini kaydeder. p_known: formda görünen kalemler; o sırada ekibin sahada eklediği kalem silinmez.
create or replace function public.save_items(p_job uuid, p_known uuid[], p jsonb)
returns void language plpgsql security invoker set search_path = public as $$
declare j jobs;
begin
  select * into j from jobs where id = p_job for update;
  if not found or jsonb_array_length(coalesce(p->'items', '[]')) > 100 then raise exception 'İş bulunamadı'; end if;
  delete from job_items where job_id = j.id and id = any(p_known) and id not in (select (i->>'id')::uuid from jsonb_array_elements(p->'items') i where i->>'id' is not null);
  update job_items t set kind = i->>'kind', material_id = (i->>'material_id')::uuid, name = i->>'name', qty = (i->>'qty')::numeric, unit = i->>'unit', price = (i->>'price')::numeric, cost = (i->>'cost')::numeric,
      warranty_months = (i->>'warranty_months')::int, serial = nullif(trim(coalesce(i->>'serial', '')), ''), sort = n
    from jsonb_array_elements(p->'items') with ordinality x(i, n) where t.job_id = j.id and t.id = (i->>'id')::uuid;
  insert into job_items(firm_id, job_id, kind, material_id, name, qty, unit, price, cost, warranty_months, serial, sort)
    select j.firm_id, j.id, i->>'kind', (i->>'material_id')::uuid, i->>'name', (i->>'qty')::numeric, i->>'unit', (i->>'price')::numeric, (i->>'cost')::numeric, (i->>'warranty_months')::int, nullif(trim(coalesce(i->>'serial', '')), ''), n
    from jsonb_array_elements(p->'items') with ordinality x(i, n) where i->>'id' is null;
  update jobs set vat = (p->>'vat')::int, discount = (p->>'discount')::numeric, warranty_months = (p->>'warranty_months')::int where id = j.id;
end $$;

-- ===== Hesap fonksiyonları =====
create or replace function public.make_slug(p text)
returns text language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(translate(lower(translate(p, 'ÇĞIİÖŞÜ', 'cgiiosu')), 'çğıöşüâîû', 'cgiosuaiu'), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.create_firm(p_name text, p_kind text)
returns uuid language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if exists (select 1 from firm_users where user_id = auth.uid()) then raise exception 'Zaten bir firman var'; end if;
  insert into firms(name, owner_id, kind, slug)
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'tesisat'), left(coalesce(nullif(make_slug(p_name), ''), 'usta'), 40) || '-' || substr(md5(gen_random_uuid()::text), 1, 4))
    returning id into fid;
  insert into firm_users(firm_id, user_id, role) values (fid, auth.uid(), 'owner');
  return fid;
end $$;

-- Ayarlar (plan alanlarını yalnızca yönetici değiştirir, burada kabul edilmez)
create or replace function public.update_firm(p_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_firm_owner(p_id) or not firm_active(p_id) then raise exception 'Yetki yok'; end if;
  update firms set
    name = trim(p->>'name'), kind = p->>'kind', phone = nullif(trim(coalesce(p->>'phone', '')), ''), about = nullif(trim(coalesce(p->>'about', '')), ''),
    office = nullif(trim(coalesce(p->>'office', '')), ''), tax_info = nullif(trim(coalesce(p->>'tax_info', '')), ''),
    districts = nullif(trim(coalesce(p->>'districts', '')), ''), booking_enabled = (p->>'booking_enabled')::boolean, auto_confirm = (p->>'auto_confirm')::boolean,
    work_start = (p->>'work_start')::time, work_end = (p->>'work_end')::time, work_days = (select coalesce(array_agg(v::smallint order by v::smallint), '{}') from jsonb_array_elements_text(p->'work_days') v),
    travel_min = (p->>'travel_min')::int, notice_hours = (p->>'notice_hours')::int, ahead_days = (p->>'ahead_days')::int, cancel_hours = (p->>'cancel_hours')::int,
    quote_days = (p->>'quote_days')::int, warranty_months = (p->>'warranty_months')::int, vat = (p->>'vat')::int, quote_terms = nullif(trim(coalesce(p->>'quote_terms', '')), ''),
    payment_note = nullif(trim(coalesce(p->>'payment_note', '')), '')
  where id = p_id;
end $$;

-- ===== Müşterinin teklif sayfası (giriş yok, gizli bağlantı) =====
-- Maliyet, iç notlar ve açık adres dönmez. Taslak görünmez.
create or replace function public.public_quote(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('firm', f.name, 'phone', f.phone, 'office', f.office, 'tax_info', f.tax_info, 'terms', f.quote_terms, 'no', q.no, 'title', q.title, 'customer', c.name, 'district', a.district,
    'date', tr_date(q.sent_at), 'valid_until', q.valid_until, 'expired', q.valid_until < tr_today(), 'status', q.status, 'days', q.days, 'warranty_months', q.warranty_months, 'note', q.note, 'vat', q.vat, 'discount', q.discount,
    'sub', t.sub, 'total', t.total, 'paid', t.paid, 'payment_note', case when q.status = 'onaylandi' then f.payment_note end, 'answered_at', q.answered_at, 'answer_name', q.answer_name,
    'can_answer', q.status = 'gonderildi' and q.valid_until >= tr_today() and firm_active(f.id),
    'job', (select j.token from jobs j where j.quote_id = q.id),
    'items', (select json_agg(json_build_object('kind', i.kind, 'name', i.name, 'qty', i.qty, 'unit', i.unit, 'price', i.price, 'warranty_months', i.warranty_months) order by i.sort) from quote_items i where i.quote_id = q.id))
  from quotes q join firms f on f.id = q.firm_id join customers c on c.id = q.customer_id join addresses a on a.id = q.address_id join quote_totals t on t.quote_id = q.id
  where q.token = p_token and q.status <> 'taslak' and (q.status = 'onaylandi' or q.valid_until > tr_today() - 60);
$$;

-- p_total: müşterinin ekranda gördüğü toplam. Teklif o arada değiştiyse onay kabul edilmez.
create or replace function public.answer_quote(p_token uuid, p_ok boolean, p_total numeric, p_name text, p_note text)
returns text language plpgsql security definer set search_path = public as $$
declare q quotes;
begin
  select * into q from quotes where token = p_token for update;
  if not found or q.status <> 'gonderildi' or p_ok is null or not firm_active(q.firm_id) then return 'gecersiz'; end if;
  if q.valid_until < tr_today() then return 'suresi'; end if;
  if p_ok and char_length(trim(coalesce(p_name, ''))) < 2 then return 'eksik'; end if;
  if p_ok and (select total from quote_totals where quote_id = q.id) is distinct from p_total then return 'degisti'; end if;
  update quotes set status = case when p_ok then 'onaylandi' else 'reddedildi' end, answered_by = 'musteri', answer_name = nullif(left(trim(coalesce(p_name, '')), 100), ''), answer_note = nullif(left(trim(coalesce(p_note, '')), 300), '') where id = q.id;
  return 'ok';
end $$;

-- ===== Online talep (giriş yapmamış müşteriler) =====

-- Verilen saatte boş bir ekip (iç fonksiyon): online'a açık, izinli değil, yol payıyla birlikte boş; o gün işi en az olan önce
create or replace function public.free_team(f public.firms, p_start timestamptz, p_minutes int)
returns uuid language sql stable security definer set search_path = public as $$
  select t.id from teams t
  where t.firm_id = f.id and t.active and t.online and not on_leave(f.id, t.id, tr_date(p_start), tr_date(p_start))
    and not exists (select 1 from jobs j where j.team_id = t.id and j.status in ('talep','planli','basladi')
      and j.starts_at < p_start + make_interval(mins => p_minutes + f.travel_min) and j.busy_until > p_start)
  order by (select count(*) from jobs j where j.team_id = t.id and j.status in ('talep','planli','basladi') and tr_date(p_start) between tr_date(j.starts_at) and j.last_day), t.sort, t.name limit 1;
$$;

-- Bir günün boş saatleri (iç fonksiyon): iş mesai içinde bitmeli
create or replace function public.day_slots(f public.firms, p_day date, p_minutes int)
returns table (t time) language sql stable security definer set search_path = public as $$
  select g::time from generate_series(p_day + f.work_start, p_day + f.work_end - make_interval(mins => p_minutes), interval '30 minutes') g
  where p_day between tr_today() and tr_today() + f.ahead_days and extract(isodow from p_day)::smallint = any(f.work_days)
    and g at time zone 'Europe/Istanbul' > now() + make_interval(hours => f.notice_hours)
    and free_team(f, g at time zone 'Europe/Istanbul', p_minutes) is not null;
$$;

create or replace function public.public_firm(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', f.name, 'kind', f.kind, 'phone', f.phone, 'about', f.about, 'active', firm_active(f.id), 'today', tr_today(), 'ahead_days', f.ahead_days,
    'work_days', f.work_days, 'cancel_hours', f.cancel_hours, 'auto_confirm', f.auto_confirm,
    'districts', coalesce((select json_agg(trim(d) order by n) from unnest(string_to_array(f.districts, ',')) with ordinality u(d, n) where trim(d) <> ''), '[]'::json),
    'services', coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name, 'pricing', s.pricing, 'price', s.price, 'minutes', s.minutes, 'info', s.info, 'warranty_months', s.warranty_months) order by s.sort, s.name)
      from services s where s.firm_id = f.id and s.active and s.online and (s.price > 0 or s.pricing = 'kesif')), '[]'::json))
  from firms f where f.slug = p_slug and f.booking_enabled;
$$;

-- Boş saatler. Hangi ekibin nerede olduğu bilinmez.
create or replace function public.public_slots(p_slug text, p_service uuid, p_day date)
returns json language sql stable security definer set search_path = public as $$
  select coalesce((select json_agg(to_char(d.t, 'HH24:MI') order by d.t) from day_slots(f, p_day, s.minutes) d), '[]'::json)
  from firms f join services s on s.firm_id = f.id and s.id = p_service and s.active and s.online and (s.price > 0 or s.pricing = 'kesif')
  where f.slug = p_slug and f.booking_enabled and firm_active(f.id);
$$;

create or replace function public.request_job(p_slug text, p_service uuid, p_day date, p_time time, p_price numeric,
  p_name text, p_phone text, p_district text, p_address text, p_note text, p_consent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare f firms; s services; k text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); st timestamptz := (p_day + p_time) at time zone 'Europe/Istanbul';
  tm uuid; cid uuid; aid uuid; jid uuid; tok uuid; dist text := nullif(trim(coalesce(p_district, '')), '');
begin
  if not coalesce(p_consent, false) then return json_build_object('s', 'riza_yok'); end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(k) < 10 or char_length(trim(coalesce(p_address, ''))) < 10 or char_length(trim(coalesce(p_note, ''))) < 5 then return json_build_object('s', 'eksik'); end if;
  if p_day is null or p_time is null then return json_build_object('s', 'saat'); end if;
  select * into f from firms where slug = p_slug and booking_enabled;
  if not found or not firm_active(f.id) then return json_build_object('s', 'kapali'); end if;
  select * into s from services where id = p_service and firm_id = f.id and active and online and (price > 0 or pricing = 'kesif');
  if not found then return json_build_object('s', 'kapali'); end if;
  if f.districts is not null and not exists (select 1 from unnest(string_to_array(f.districts, ',')) d where trim(d) = dist) then return json_build_object('s', 'ilce'); end if;
  if s.price is distinct from p_price then return json_build_object('s', 'fiyat'); end if;
  perform pg_advisory_xact_lock(hashtext(f.id::text)); -- aynı anda gelen iki istek aynı ekibi alamasın
  -- Kötüye kullanım sınırı: bir telefonun en fazla 3 bekleyen online işi; firmaya günde en çok 60 online istek
  if (select count(*) from jobs j join customers c on c.id = j.customer_id where j.firm_id = f.id and c.phone_key = k and j.source = 'online' and j.status in ('talep','planli') and j.starts_at > now()) >= 3
     or (select count(*) from jobs where firm_id = f.id and source = 'online' and created_at > now() - interval '24 hours') >= 60 then
    return json_build_object('s', 'limit');
  end if;
  if not exists (select 1 from day_slots(f, p_day, s.minutes) d where d.t = p_time) then return json_build_object('s', 'dolu'); end if;
  tm := free_team(f, st, s.minutes);

  select id into cid from customers where firm_id = f.id and phone_key = k;
  if found then
    update customers set consent_at = coalesce(consent_at, now()) where id = cid;
  else
    insert into customers(firm_id, name, phone, consent_at, source) values (f.id, left(trim(p_name), 100), left(trim(p_phone), 30), now(), 'online') returning id into cid;
  end if;
  select id into aid from addresses where customer_id = cid and lower(trim(address)) = lower(left(trim(p_address), 300)) and district is not distinct from left(dist, 60) limit 1;
  if aid is null then
    insert into addresses(firm_id, customer_id, label, district, address) values (f.id, cid, 'Online talep', left(dist, 60), left(trim(p_address), 300)) returning id into aid;
  end if;
  insert into jobs(firm_id, customer_id, address_id, team_id, service_id, title, starts_at, minutes, status, source, warranty_months, checklist, note)
    values (f.id, cid, aid, tm, s.id, s.name, st, s.minutes, case when f.auto_confirm then 'planli' else 'talep' end, 'online', s.warranty_months, s.checklist,
      left(concat_ws(' · ', (select 'Formdaki ad: ' || left(trim(p_name), 100) from customers where id = cid and lower(name) <> lower(left(trim(p_name), 100))), trim(p_note)), 500))
    returning id, token into jid, tok;
  if s.price > 0 then insert into job_items(firm_id, job_id, name, price, sort) values (f.id, jid, s.name, s.price, 1); end if;
  return json_build_object('s', 'ok', 'token', tok);
exception when exclusion_violation or invalid_parameter_value then
  return json_build_object('s', 'dolu'); -- iç blok geri alınır, yeni müşteri kaydı da kalmaz
end $$;

-- Garanti talebi açık mı: talepten sonra bu iş için garanti işi açılmadıysa açıktır
create or replace function public.claim_open(j public.jobs)
returns boolean language sql stable security definer set search_path = public as $$
  select j.claim_at is not null and not exists (select 1 from jobs x where x.warranty_of = j.id and x.created_at >= j.claim_at and x.status <> 'iptal');
$$;

-- Müşterinin bu işe ait sayfası ve garanti belgesi (bağlantıyı bilen görür; ad, adres, maliyet ve iç notlar dönmez).
-- İşten sonra 60 gün, garantisi varsa garanti bitene kadar açılır.
create or replace function public.public_job(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('firm', f.name, 'phone', f.phone, 'slug', case when f.booking_enabled and firm_active(f.id) then f.slug end, 'title', j.title,
    'starts_at', j.starts_at, 'minutes', j.minutes, 'days', j.days, 'last_day', j.last_day, 'status', j.status, 'source', j.source, 'pricing', s.pricing, 'team', case when j.status in ('planli','basladi') then t.name end,
    'vat', j.vat, 'discount', j.discount, 'total', x.total, 'paid', x.paid, 'payment_note', f.payment_note, 'cancel_hours', f.cancel_hours, 'started_at', j.started_at, 'finished_at', j.finished_at, 'report', j.report, 'rating', j.rating,
    'items', coalesce((select json_agg(json_build_object('kind', i.kind, 'name', i.name, 'qty', i.qty, 'unit', i.unit, 'price', i.price) order by i.sort, i.name) from job_items i where i.job_id = j.id), '[]'::json),
    'warranties', coalesce((select json_agg(json_build_object('kind', w.kind, 'name', w.name, 'serial', w.serial, 'months', w.months, 'starts', w.starts, 'until', w.until, 'valid', w.until >= tr_today()) order by w.kind, w.name) from warranties w where w.job_id = j.id), '[]'::json),
    'can_cancel', j.status in ('talep','planli') and j.starts_at > now() + make_interval(hours => f.cancel_hours),
    'can_rate', j.status = 'bitti' and j.rating is null and firm_active(f.id) and j.finished_at > now() - interval '60 days',
    'claimed', claim_open(j), 'can_claim', not claim_open(j) and firm_active(f.id) and exists (select 1 from warranties w where w.job_id = j.id and w.until >= tr_today()))
  from jobs j join firms f on f.id = j.firm_id join job_totals x on x.job_id = j.id left join services s on s.id = j.service_id left join teams t on t.id = j.team_id
  where j.token = p_token and (greatest(j.busy_until, j.finished_at) > now() - interval '60 days' or exists (select 1 from warranties w where w.job_id = j.id and w.until >= tr_today()));
$$;

create or replace function public.cancel_job(p_token uuid)
returns text language plpgsql security definer set search_path = public as $$
declare j jobs; h int;
begin
  select * into j from jobs where token = p_token for update;
  if not found or j.status not in ('talep','planli') then return 'gecersiz'; end if;
  select cancel_hours into h from firms where id = j.firm_id;
  if j.starts_at <= now() + make_interval(hours => h) then return 'gec'; end if;
  update jobs set status = 'iptal', cancelled_by = 'musteri' where id = j.id;
  return 'ok';
end $$;

create or replace function public.rate_job(p_token uuid, p_rating int, p_note text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_rating, 0) not between 1 and 5 then return 'eksik'; end if;
  update jobs set rating = p_rating, rating_note = nullif(left(trim(coalesce(p_note, '')), 300), '')
    where token = p_token and status = 'bitti' and rating is null and finished_at > now() - interval '60 days' and firm_active(firm_id);
  return case when found then 'ok' else 'gecersiz' end;
end $$;

create or replace function public.claim_warranty(p_token uuid, p_note text)
returns text language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  if char_length(trim(coalesce(p_note, ''))) < 5 then return 'eksik'; end if;
  select * into j from jobs where token = p_token for update;
  if not found or j.status <> 'bitti' or claim_open(j) or not firm_active(j.firm_id) then return 'gecersiz'; end if;
  if not exists (select 1 from warranties where job_id = j.id and until >= tr_today()) then return 'suresi'; end if;
  update jobs set claim_at = now(), claim_note = left(trim(p_note), 300) where id = j.id;
  return 'ok';
end $$;

-- ===== Ekibin telefon sayfası (giriş yok, gizli bağlantı) =====
-- İş bugün ekibin önünde mi: bugüne denk gelen, başlamış ama uzamış ya da bugün biten iş
create or replace function public.job_today(j public.jobs)
returns boolean language sql stable set search_path = public as $$
  select tr_date(j.starts_at) <= tr_today() and (j.status = 'basladi' or (j.status = 'bitti' and tr_date(j.finished_at) = tr_today()) or (j.status = 'planli' and j.last_day >= tr_today()));
$$;

-- Yalnızca bugün ve yarın. Kapı kodu ve telefon yalnızca bugünün bitmemiş işlerinde döner. Birim fiyat ve maliyet dönmez, yalnızca kalan tutar.
create or replace function public.team_day(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('firm', f.name, 'phone', f.phone, 'team', t.name, 'members', t.members, 'today', tr_today(), 'active', firm_active(f.id),
    'materials', coalesce((select json_agg(json_build_object('id', m.id, 'name', m.name, 'unit', m.unit) order by m.name) from materials m where m.firm_id = f.id and m.active), '[]'::json),
    'jobs', coalesce((select json_agg(json_build_object('id', j.id, 'today', job_today(j), 'starts_at', j.starts_at, 'minutes', j.minutes, 'days', j.days, 'day_no', least(tr_today() - tr_date(j.starts_at) + 1, j.days), 'title', j.title, 'status', j.status,
        'warranty', j.warranty_of is not null, 'device', (select concat_ws(', seri no ', d.name, d.serial) from devices d where d.id = j.device_id), 'customer', c.name, 'district', a.district, 'address', a.address, 'address_note', a.note, 'note', j.note, 'report', j.report,
        'customer_phone', case when job_today(j) and j.status <> 'bitti' then c.phone end,
        'entry', case when job_today(j) and j.status <> 'bitti' then a.entry_note end,
        'items', coalesce((select json_agg(json_build_object('name', i.name, 'qty', i.qty, 'unit', i.unit, 'material', i.material_id, 'mine', i.by_team) order by i.sort, i.name) from job_items i where i.job_id = j.id and i.kind = 'malzeme'), '[]'::json),
        'checklist', j.checklist, 'done', j.done, 'left', greatest(x.total - x.paid, 0),
        'collected', (select json_build_object('amount', p.amount, 'method', p.method, 'handed', p.handed_at is not null) from payments p where p.job_id = j.id and p.team_id = t.id)) order by j.starts_at)
      from jobs j join customers c on c.id = j.customer_id join addresses a on a.id = j.address_id join job_totals x on x.job_id = j.id
      where j.team_id = t.id and (job_today(j) or (j.status = 'planli' and tr_date(j.starts_at) = tr_today() + 1))), '[]'::json))
  from teams t join firms f on f.id = t.firm_id where t.token = p_token and t.active;
$$;

-- Ekibin bugünkü işi (iç fonksiyon): yanlış bağlantı, başka ekip, süresi biten deneme → boş
create or replace function public.team_job(p_token uuid, p_job uuid)
returns setof public.jobs language sql security definer set search_path = public as $$
  select j.* from jobs j join teams t on t.id = j.team_id where t.token = p_token and t.active and j.id = p_job and job_today(j) and firm_active(j.firm_id) for update of j;
$$;

-- Ekip bugünkü işini başlatır / bitirir / geri alır. Bitirirken ne yaptığını yazabilir.
create or replace function public.team_status(p_token uuid, p_job uuid, p_status text, p_report text)
returns text language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  select * into j from team_job(p_token, p_job);
  if not found then return 'gecersiz'; end if;
  if not ((j.status = 'planli' and p_status = 'basladi') or (j.status = 'basladi' and p_status in ('bitti','planli')) or (j.status = 'bitti' and p_status = 'basladi' and j.rating is null and j.claim_at is null)) then return 'gecersiz'; end if;
  update jobs set status = p_status, report = case when p_status = 'bitti' then nullif(left(trim(coalesce(p_report, '')), 500), '') else report end where id = j.id;
  return 'ok';
exception when exclusion_violation then return 'gecersiz';
end $$;

create or replace function public.team_check(p_token uuid, p_job uuid, p_done int[])
returns text language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  select * into j from team_job(p_token, p_job);
  if not found or j.status <> 'basladi' then return 'gecersiz'; end if;
  update jobs set done = (select coalesce(array_agg(distinct i::smallint order by i::smallint), '{}') from unnest(p_done) i where i between 1 and coalesce(array_length(j.checklist, 1), 0)) where id = j.id;
  return 'ok';
end $$;

-- Sahada kullanılan malzeme (0 yazınca silinir). Teklifli ve garanti işinde fiyat eklenmez, yalnızca stoktan düşer; diğer işte satış fiyatıyla hesaba yazılır.
create or replace function public.team_material(p_token uuid, p_job uuid, p_material uuid, p_qty numeric)
returns text language plpgsql security definer set search_path = public as $$
declare j jobs; m materials;
begin
  select * into j from team_job(p_token, p_job);
  if not found or j.status <> 'basladi' then return 'gecersiz'; end if;
  select * into m from materials where id = p_material and firm_id = j.firm_id and active;
  if not found or coalesce(p_qty, -1) not between 0 and 9999 then return 'miktar'; end if;
  delete from job_items where job_id = j.id and material_id = m.id and by_team;
  if round(p_qty, 2) > 0 then
    insert into job_items(firm_id, job_id, kind, material_id, name, qty, unit, price, cost, warranty_months, by_team, sort)
      values (j.firm_id, j.id, 'malzeme', m.id, m.name, round(p_qty, 2), m.unit, case when j.quote_id is null and j.warranty_of is null then m.price else 0 end, m.cost, m.warranty_months, true, 900);
  end if;
  return 'ok';
end $$;

-- Yerinde tahsilat. Ofise teslim edilene kadar düzeltilebilir (0 yazınca silinir).
create or replace function public.team_collect(p_token uuid, p_job uuid, p_amount numeric, p_method text)
returns text language plpgsql security definer set search_path = public as $$
declare j jobs; o payments; due numeric;
begin
  select * into j from team_job(p_token, p_job);
  if not found or j.status not in ('basladi','bitti') then return 'gecersiz'; end if;
  select * into o from payments where job_id = j.id and team_id is not null;
  if o.handed_at is not null or (o.id is not null and o.team_id <> j.team_id) then return 'teslim'; end if;
  select x.total - x.paid + coalesce(o.amount, 0) into due from job_totals x where x.job_id = j.id;
  if coalesce(p_amount, -1) < 0 or p_amount > greatest(due, 0) then return 'tutar'; end if;
  delete from payments where id = o.id;
  if p_amount > 0 then
    insert into payments(firm_id, customer_id, job_id, amount, method, team_id, date) values (j.firm_id, j.customer_id, j.id, p_amount, case when p_method in ('Kart','Havale') then p_method else 'Nakit' end, j.team_id, tr_today());
  end if;
  return 'ok';
end $$;

-- ===== Yetkiler =====
-- Supabase yeni fonksiyonları herkese açar: önce hepsini kapat, sonra yalnızca gerekenleri aç
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_firm_user(uuid), public.is_firm_owner(uuid), public.firm_active(uuid), public.tr_today(), public.tr_date(timestamptz), public.grand(numeric, numeric, int),
  public.create_firm(text, text), public.update_firm(uuid, jsonb), public.save_quote(uuid, uuid, jsonb), public.quote_to_job(uuid, uuid, timestamptz, int, int, text), public.save_items(uuid, uuid[], jsonb) to authenticated;
grant execute on function public.public_firm(text), public.public_slots(text, uuid, date), public.public_job(uuid), public.cancel_job(uuid), public.rate_job(uuid, int, text), public.claim_warranty(uuid, text),
  public.public_quote(uuid), public.answer_quote(uuid, boolean, numeric, text, text),
  public.team_day(uuid), public.team_status(uuid, uuid, text, text), public.team_check(uuid, uuid, int[]), public.team_material(uuid, uuid, uuid, numeric), public.team_collect(uuid, uuid, numeric, text),
  public.request_job(text, uuid, date, time, numeric, text, text, text, text, text, boolean) to anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
