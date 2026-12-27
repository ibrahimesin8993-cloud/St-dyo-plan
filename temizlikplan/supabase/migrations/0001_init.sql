-- TemizlikPlan: ev, ofis ve bina temizliği şirketleri için çok kiracılı iş ve ekip planı şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Özel nitelikli (sağlık vb.) kişisel veri işlenmez. Kapı kodu / anahtar notu ayrı alanda durur; ekibe yalnızca iş günü görünür.

create extension if not exists btree_gist with schema extensions;

-- Firmalar (kiracılar)
create table public.firms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'ev' check (kind in ('ev','ofis','bina','yikama')),
  slug text not null unique,
  phone text check (char_length(phone) <= 30),
  about text check (char_length(about) <= 600),                                 -- online sayfada görünen kısa tanıtım
  districts text check (char_length(districts) <= 600),                         -- hizmet verilen ilçeler, virgülle (boş = her yer)
  booking_enabled boolean not null default true,
  auto_confirm boolean not null default false,                                  -- online talep kendiliğinden onaylansın mı
  work_start time not null default '09:00',
  work_end time not null default '18:00',
  work_days smallint[] not null default '{1,2,3,4,5,6}' check (work_days <@ '{1,2,3,4,5,6,7}'::smallint[]), -- 1 = Pazartesi (online talep için)
  travel_min smallint not null default 30 check (travel_min between 0 and 240), -- iki iş arasında yol payı
  notice_hours smallint not null default 12 check (notice_hours between 0 and 168), -- online en geç kaç saat önce
  ahead_days smallint not null default 30 check (ahead_days between 1 and 120),
  cancel_hours smallint not null default 24 check (cancel_hours between 0 and 168), -- müşteri en geç kaç saat önce kendisi iptal edebilir
  payment_note text check (char_length(payment_note) <= 300),                   -- ör. IBAN
  plan text not null default 'trial' check (plan in ('trial','baslangic','pro','sinirsiz','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  check (work_end > work_start)
);

-- Kullanıcılar: owner (firma sahibi), staff (ofis çalışanı: ayar, hizmet, ekip ve kalıcı silme yapamaz). Saha ekibi giriş yapmaz, bağlantıyla çalışır.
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
  members text check (char_length(members) <= 200),                              -- ör. Ayşe, Fatma
  phone text check (char_length(phone) <= 30),                                   -- günlük plan bu numaraya gönderilir
  online boolean not null default true,                                          -- online taleplere açık mı
  active boolean not null default true,
  sort int not null default 0,
  token uuid not null unique default gen_random_uuid(),                          -- ekibin telefonundaki günlük plan sayfası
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
  unit text not null default 'is' check (unit in ('is','m2','adet')),            -- iş başı sabit, metrekare ya da adet
  price numeric(12,2) not null default 0 check (price >= 0),                     -- birim fiyat
  min_price numeric(12,2) not null default 0 check (min_price >= 0),             -- m2 / adet işlerinde en az tutar
  minutes smallint not null default 240 check (minutes between 15 and 720),      -- iş başı süre
  unit_minutes numeric(6,2) not null default 0 check (unit_minutes between 0 and 240), -- her m2 / adet için eklenen süre
  checklist text[] not null default '{}' check (coalesce(array_length(checklist, 1), 0) <= 40),
  info text check (char_length(info) <= 200),
  online boolean not null default true,
  active boolean not null default true,
  sort int not null default 0,
  unique (firm_id, name)
);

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

-- Adres kartı: bir müşterinin evi, ofisi, yazlığı ayrı ayrı
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  label text not null default 'Ev' check (char_length(label) between 1 and 40),
  district text check (char_length(district) <= 60),
  address text not null check (char_length(address) between 5 and 300),
  size_note text check (char_length(size_note) <= 100),                          -- ör. 3+1, 130 m², 2 banyo
  entry_note text check (char_length(entry_note) <= 300),                        -- kapı kodu, anahtar kimde: ekip yalnızca iş günü görür
  note text check (char_length(note) <= 300),                                    -- ör. parkeye çok su değmesin
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.addresses (customer_id);
create index on public.addresses (firm_id);

-- Periyodik iş: işler buradan kendiliğinden doğar
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  address_id uuid not null references public.addresses(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  title text not null check (char_length(title) between 1 and 100),
  weekdays smallint[] not null check (array_length(weekdays, 1) between 1 and 7 and weekdays <@ '{1,2,3,4,5,6,7}'::smallint[]),
  every_weeks smallint not null default 1 check (every_weeks between 1 and 8),
  time time not null default '09:00',
  minutes smallint not null default 240 check (minutes between 15 and 720),
  price numeric(12,2) not null default 0 check (price >= 0),                     -- her gidiş için
  starts_on date not null,
  ends_on date,
  active boolean not null default true,
  filled_until date,                                                             -- bu güne kadar işler açıldı
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);
create index on public.plans (firm_id);
create index on public.plans (customer_id);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  address_id uuid not null references public.addresses(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,                   -- boş = ekip atanmadı
  service_id uuid references public.services(id) on delete set null,
  plan_id uuid references public.plans(id) on delete set null,
  plan_date date,                                                                -- periyodik işin asıl günü (başka güne alınsa da yeniden açılmaz)
  title text not null check (char_length(title) between 1 and 100),
  qty numeric(8,2) not null default 1 check (qty > 0),
  starts_at timestamptz not null,
  minutes smallint not null default 240 check (minutes between 15 and 720),
  busy_until timestamptz not null default now(),                                 -- bitiş + yol payı (tetikleyici yazar)
  status text not null default 'planli' check (status in ('talep','planli','basladi','bitti','iptal')),
  source text not null default 'telefon' check (source in ('telefon','online','periyodik')),
  price numeric(12,2) not null default 0 check (price >= 0),
  extra numeric(12,2) not null default 0 check (extra >= 0),                     -- işte çıkan ek iş (cam, balkon...)
  extra_note text check (char_length(extra_note) <= 100),
  checklist text[] not null default '{}' check (coalesce(array_length(checklist, 1), 0) <= 40),
  done smallint[] not null default '{}' check (coalesce(array_length(done, 1), 0) <= 40), -- tamamlanan maddelerin sırası (1'den)
  note text check (char_length(note) <= 300),
  cancelled_by text check (cancelled_by in ('musteri','firma')),
  started_at timestamptz,
  finished_at timestamptz,
  rating smallint check (rating between 1 and 5),
  rating_note text check (char_length(rating_note) <= 300),
  token uuid not null unique default gen_random_uuid(),                          -- müşterinin bu işe ait sayfası
  created_at timestamptz not null default now(),
  unique (plan_id, plan_date),
  -- Aynı ekip aynı anda iki adreste olamaz (yol payı dahil)
  constraint team_busy exclude using gist (team_id with =, tstzrange(starts_at, busy_until, '[)') with &&)
    where (team_id is not null and status in ('talep','planli','basladi'))
);
create index on public.jobs (firm_id, starts_at);
create index on public.jobs (customer_id);
create index on public.jobs (address_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  kind text not null default 'odeme' check (kind in ('odeme','iade')),
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Nakit' check (method in ('Kart','Nakit','Havale')),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  team_id uuid references public.teams(id) on delete set null,                   -- parayı kapıda alan ekip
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
create or replace function public.on_leave(p_firm uuid, p_team uuid, p_day date)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from leaves where firm_id = p_firm and p_day between starts and ends and (team_id is null or team_id = p_team));
$$;

-- ===== Tetikleyiciler =====
-- Bir firmanın kaydı başka firmanın müşterisine / adresine / ekibine bağlanamaz
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name <> 'leaves' then
    if not exists (select 1 from customers where id = new.customer_id and firm_id = new.firm_id) then raise exception 'Müşteri bu firmaya ait değil'; end if;
  end if;
  if tg_table_name <> 'addresses' then
    if new.team_id is not null and not exists (select 1 from teams where id = new.team_id and firm_id = new.firm_id) then raise exception 'Ekip bu firmaya ait değil'; end if;
  end if;
  if tg_table_name in ('plans', 'jobs') then
    if not exists (select 1 from addresses where id = new.address_id and customer_id = new.customer_id) then raise exception 'Adres bu müşteriye ait değil'; end if;
    if new.service_id is not null and not exists (select 1 from services where id = new.service_id and firm_id = new.firm_id) then raise exception 'Hizmet bu firmaya ait değil'; end if;
  end if;
  if tg_table_name = 'jobs' then
    if new.plan_id is not null and not exists (select 1 from plans where id = new.plan_id and customer_id = new.customer_id) then raise exception 'Periyodik iş bu müşteriye ait değil'; end if;
  end if;
  if tg_table_name = 'payments' then
    if new.job_id is not null and not exists (select 1 from jobs where id = new.job_id and customer_id = new.customer_id) then raise exception 'İş bu müşteriye ait değil'; end if;
  end if;
  return new;
end $$;
create trigger leaves_refs before insert or update on public.leaves for each row execute function public.check_refs();
create trigger addresses_refs before insert or update on public.addresses for each row execute function public.check_refs();
create trigger plans_refs before insert or update on public.plans for each row execute function public.check_refs();
create trigger jobs_refs before insert or update on public.jobs for each row execute function public.check_refs();
create trigger payments_refs before insert or update on public.payments for each row execute function public.check_refs();

-- Meşgul aralığı, izin günü ve durum saatleri
create or replace function public.set_job()
returns trigger language plpgsql security definer set search_path = public as $$
declare gap int;
begin
  if tg_op = 'INSERT' or new.starts_at <> old.starts_at or new.minutes <> old.minutes or new.team_id is distinct from old.team_id then
    select travel_min into gap from firms where id = new.firm_id;
    new.busy_until := new.starts_at + make_interval(mins => new.minutes + gap);
    if new.team_id is not null and new.status in ('talep','planli') and on_leave(new.firm_id, new.team_id, tr_date(new.starts_at)) then
      raise exception 'IZINLI' using errcode = '22023';
    end if;
  else
    new.busy_until := old.busy_until;
  end if;
  if new.status in ('talep','planli') then new.started_at := null; end if;
  if new.status in ('basladi','bitti') then new.started_at := coalesce(new.started_at, now()); end if;
  if new.status = 'bitti' then new.finished_at := coalesce(new.finished_at, now()); else new.finished_at := null; new.rating := null; new.rating_note := null; end if;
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
alter table public.customers enable row level security;
alter table public.addresses enable row level security;
alter table public.plans enable row level security;
alter table public.jobs enable row level security;
alter table public.payments enable row level security;

create policy firms_read on public.firms for select using (public.is_firm_user(id));
create policy fu_read on public.firm_users for select using (public.is_firm_user(firm_id));

-- Deneme bitip ödeme yapılmadıysa yazma veritabanında da reddedilir (salt okunur)
do $$
declare t text;
begin
  foreach t in array array['teams','leaves','services','customers','addresses','plans','jobs','payments'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_firm_user(firm_id))', t);
  end loop;
  foreach t in array array['leaves','customers','addresses','plans','jobs','payments'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_firm_user(firm_id) and public.firm_active(firm_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_firm_user(firm_id) and public.firm_active(firm_id)) with check (public.is_firm_user(firm_id) and public.firm_active(firm_id))', t);
  end loop;
  foreach t in array array['leaves','jobs','payments'] loop
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_firm_user(firm_id) and public.firm_active(firm_id))', t);
  end loop;
  -- Adres ve periyodik iş silinmez, kapatılır (geçmiş işler kaybolmasın)
  -- Ekip ve hizmet fiyatlarını yalnızca firma sahibi değiştirir
  foreach t in array array['teams','services'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_firm_owner(firm_id) and public.firm_active(firm_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_firm_owner(firm_id) and public.firm_active(firm_id)) with check (public.is_firm_owner(firm_id) and public.firm_active(firm_id))', t);
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_firm_owner(firm_id) and public.firm_active(firm_id))', t);
  end loop;
end $$;
-- Müşteriyi kalıcı silmeyi (KVKK silme talebi) yalnızca firma sahibi yapabilir; deneme bitse de yapabilir
create policy customers_del on public.customers for delete using (public.is_firm_owner(firm_id));

-- ===== Görünümler =====
create view public.job_totals with (security_invoker = true) as
select j.id as job_id, j.firm_id, j.customer_id, j.status, tr_date(j.starts_at) as day, j.price + j.extra as total,
  coalesce((select sum(case when p.kind = 'iade' then -p.amount else p.amount end) from payments p where p.job_id = j.id), 0) as paid
from jobs j;

-- Müşteri özeti. Bakiye: biten işlerin tutarı − (ödenen − iade). Planlı iş borç sayılmaz.
create view public.customer_stats with (security_invoker = true) as
select c.id as customer_id, c.firm_id, j.jobs, j.last_job, j.next_job, j.rating, j.billed, p.paid, j.billed - p.paid as balance,
  exists (select 1 from plans x where x.customer_id = c.id and x.active and coalesce(x.ends_on >= tr_today(), true)) as periodic
from customers c
cross join lateral (
  select count(*) filter (where x.status = 'bitti')::int as jobs, max(x.starts_at) filter (where x.status = 'bitti') as last_job,
    min(x.starts_at) filter (where x.status in ('talep','planli') and x.starts_at > now()) as next_job, round(avg(x.rating), 1) as rating,
    coalesce(sum(x.price + x.extra) filter (where x.status = 'bitti'), 0) as billed
  from jobs x where x.customer_id = c.id
) j
cross join lateral (
  select coalesce(sum(case when y.kind = 'iade' then -y.amount else y.amount end), 0) as paid from payments y where y.customer_id = c.id
) p;

-- ===== Fiyat ve süre =====
create or replace function public.quote(s public.services, p_qty numeric)
returns table (price numeric, minutes int) language sql immutable set search_path = public as $$
  select case when s.unit = 'is' then s.price else greatest(round(s.price * p_qty), s.min_price) end,
    case when s.unit = 'is' then s.minutes::int else least(720, greatest(15, (ceil((s.minutes + s.unit_minutes * p_qty) / 30) * 30)::int)) end;
$$;

-- ===== Periyodik işler =====
-- Önümüzdeki 8 haftanın işlerini açar. Ekip o saatte doluysa ya da izinliyse iş kaybolmaz, "ekip atanmadı" olarak açılır.
create or replace function public.fill_plan(p_plan uuid)
returns int language plpgsql security invoker set search_path = public as $$
declare x plans; d date; n int := 0; lim date := tr_today() + 56; w0 date; cl text[];
begin
  select * into x from plans where id = p_plan for update;
  if not found or not x.active then return 0; end if;
  if x.ends_on is not null then lim := least(lim, x.ends_on); end if;
  select checklist into cl from services where id = x.service_id;
  w0 := date_trunc('week', x.starts_on)::date;
  for d in select g::date from generate_series(greatest(x.starts_on, tr_today(), coalesce(x.filled_until + 1, x.starts_on))::timestamp, lim::timestamp, interval '1 day') g loop
    continue when not (extract(isodow from d)::smallint = any(x.weekdays)) or ((d - w0) / 7) % x.every_weeks <> 0;
    continue when exists (select 1 from jobs where plan_id = x.id and plan_date = d) or exists (select 1 from leaves l where l.firm_id = x.firm_id and l.team_id is null and d between l.starts and l.ends); -- firma tatilse iş açılmaz
    begin
      insert into jobs(firm_id, customer_id, address_id, team_id, service_id, plan_id, plan_date, title, starts_at, minutes, price, source, checklist, note)
        values (x.firm_id, x.customer_id, x.address_id, x.team_id, x.service_id, x.id, d, x.title, (d + x.time) at time zone 'Europe/Istanbul', x.minutes, x.price, 'periyodik', coalesce(cl, '{}'), x.note);
    exception when exclusion_violation or invalid_parameter_value then
      insert into jobs(firm_id, customer_id, address_id, team_id, service_id, plan_id, plan_date, title, starts_at, minutes, price, source, checklist, note)
        values (x.firm_id, x.customer_id, x.address_id, null, x.service_id, x.id, d, x.title, (d + x.time) at time zone 'Europe/Istanbul', x.minutes, x.price, 'periyodik', coalesce(cl, '{}'), x.note);
    end;
    n := n + 1;
  end loop;
  update plans set filled_until = greatest(lim, coalesce(filled_until, lim)) where id = x.id;
  return n;
end $$;

-- Panel açılınca çağrılır: ufku kısalan planları tamamlar (haftada bir kez iş yapar)
create or replace function public.fill_plans(p_firm uuid)
returns int language plpgsql security invoker set search_path = public as $$
declare x uuid; n int := 0;
begin
  if not is_firm_user(p_firm) or not firm_active(p_firm) then return 0; end if;
  for x in select id from plans where firm_id = p_firm and active and coalesce(filled_until < tr_today() + 49, true) and (ends_on is null or coalesce(filled_until < ends_on, true)) loop
    n := n + fill_plan(x);
  end loop;
  return n;
end $$;

-- Periyodik işi kaydeder. Değişiklikte bundan sonraki planlı işler yeni kurala göre yeniden açılır; elle başka güne alınmış ya da iptal edilmiş olanlara dokunulmaz.
create or replace function public.save_plan(p_id uuid, p_firm uuid, p jsonb)
returns json language plpgsql security invoker set search_path = public as $$
declare pid uuid := p_id; n int; days smallint[] := (select array_agg(distinct v::smallint order by v::smallint) from jsonb_array_elements_text(p->'weekdays') v); free int;
begin
  if pid is null then
    insert into plans(firm_id, customer_id, address_id, team_id, service_id, title, weekdays, every_weeks, time, minutes, price, starts_on, ends_on, note)
      values (p_firm, (p->>'customer_id')::uuid, (p->>'address_id')::uuid, (p->>'team_id')::uuid, (p->>'service_id')::uuid, p->>'title', days, (p->>'every_weeks')::int,
        (p->>'time')::time, (p->>'minutes')::int, (p->>'price')::numeric, (p->>'starts_on')::date, (p->>'ends_on')::date, nullif(trim(coalesce(p->>'note', '')), ''))
      returning id into pid;
  else
    delete from jobs j using plans x where x.id = pid and x.firm_id = p_firm and j.plan_id = x.id and j.status = 'planli' and j.starts_at > now()
      and tr_date(j.starts_at) = j.plan_date and (j.starts_at at time zone 'Europe/Istanbul')::time = x.time
      and not exists (select 1 from payments y where y.job_id = j.id);
    update plans set address_id = (p->>'address_id')::uuid, team_id = (p->>'team_id')::uuid, title = p->>'title', weekdays = days, every_weeks = (p->>'every_weeks')::int,
      time = (p->>'time')::time, minutes = (p->>'minutes')::int, price = (p->>'price')::numeric, starts_on = (p->>'starts_on')::date, ends_on = (p->>'ends_on')::date,
      note = nullif(trim(coalesce(p->>'note', '')), ''), active = coalesce((p->>'active')::boolean, true), filled_until = null
      where id = pid and firm_id = p_firm;
    if not found then raise exception 'Periyodik iş bulunamadı'; end if;
  end if;
  n := fill_plan(pid);
  select count(*) into free from jobs where plan_id = pid and team_id is null and status = 'planli' and starts_at > now();
  return json_build_object('id', pid, 'jobs', n, 'noteam', free);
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
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'ev'), left(coalesce(nullif(make_slug(p_name), ''), 'temizlik'), 40) || '-' || substr(md5(gen_random_uuid()::text), 1, 4))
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
    districts = nullif(trim(coalesce(p->>'districts', '')), ''), booking_enabled = (p->>'booking_enabled')::boolean, auto_confirm = (p->>'auto_confirm')::boolean,
    work_start = (p->>'work_start')::time, work_end = (p->>'work_end')::time, work_days = (select coalesce(array_agg(v::smallint order by v::smallint), '{}') from jsonb_array_elements_text(p->'work_days') v),
    travel_min = (p->>'travel_min')::int, notice_hours = (p->>'notice_hours')::int, ahead_days = (p->>'ahead_days')::int, cancel_hours = (p->>'cancel_hours')::int,
    payment_note = nullif(trim(coalesce(p->>'payment_note', '')), '')
  where id = p_id;
end $$;

-- ===== Online talep (giriş yapmamış müşteriler) =====

-- Verilen saatte boş bir ekip (iç fonksiyon): online'a açık, izinli değil, yol payıyla birlikte boş; o gün işi en az olan önce
create or replace function public.free_team(f public.firms, p_start timestamptz, p_minutes int)
returns uuid language sql stable security definer set search_path = public as $$
  select t.id from teams t
  where t.firm_id = f.id and t.active and t.online and not on_leave(f.id, t.id, tr_date(p_start))
    and not exists (select 1 from jobs j where j.team_id = t.id and j.status in ('talep','planli','basladi')
      and j.starts_at < p_start + make_interval(mins => p_minutes + f.travel_min) and j.busy_until > p_start)
  order by (select count(*) from jobs j where j.team_id = t.id and j.status in ('talep','planli','basladi') and tr_date(j.starts_at) = tr_date(p_start)), t.sort, t.name limit 1;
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
    'services', coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name, 'unit', s.unit, 'price', s.price, 'min_price', s.min_price, 'minutes', s.minutes, 'info', s.info) order by s.sort, s.name)
      from services s where s.firm_id = f.id and s.active and s.online and s.price > 0), '[]'::json))
  from firms f where f.slug = p_slug and f.booking_enabled;
$$;

-- Fiyat, süre ve boş saatler. Hangi ekibin nerede olduğu bilinmez.
create or replace function public.public_slots(p_slug text, p_service uuid, p_qty numeric, p_day date)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('price', q.price, 'minutes', q.minutes, 'slots', coalesce((select json_agg(to_char(d.t, 'HH24:MI') order by d.t) from day_slots(f, p_day, q.minutes) d), '[]'::json))
  from firms f join services s on s.firm_id = f.id and s.id = p_service and s.active and s.online and s.price > 0
  cross join lateral quote(s, p_qty) q
  where f.slug = p_slug and f.booking_enabled and firm_active(f.id) and p_qty between 1 and 5000;
$$;

create or replace function public.request_job(p_slug text, p_service uuid, p_qty numeric, p_day date, p_time time, p_price numeric,
  p_name text, p_phone text, p_district text, p_address text, p_size text, p_note text, p_consent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare f firms; s services; q record; k text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); st timestamptz := (p_day + p_time) at time zone 'Europe/Istanbul';
  tm uuid; cid uuid; aid uuid; tok uuid; dist text := nullif(trim(coalesce(p_district, '')), '');
begin
  if not coalesce(p_consent, false) then return json_build_object('s', 'riza_yok'); end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(k) < 10 or char_length(trim(coalesce(p_address, ''))) < 10 then return json_build_object('s', 'eksik'); end if;
  if p_day is null or p_time is null or coalesce(p_qty, 0) not between 1 and 5000 then return json_build_object('s', 'saat'); end if;
  select * into f from firms where slug = p_slug and booking_enabled;
  if not found or not firm_active(f.id) then return json_build_object('s', 'kapali'); end if;
  select * into s from services where id = p_service and firm_id = f.id and active and online and price > 0;
  if not found then return json_build_object('s', 'kapali'); end if;
  if f.districts is not null and not exists (select 1 from unnest(string_to_array(f.districts, ',')) d where trim(d) = dist) then return json_build_object('s', 'ilce'); end if;
  select * into q from quote(s, case when s.unit = 'is' then 1 else p_qty end);
  if q.price is distinct from p_price then return json_build_object('s', 'fiyat'); end if;
  perform pg_advisory_xact_lock(hashtext(f.id::text)); -- aynı anda gelen iki istek aynı ekibi alamasın
  -- Kötüye kullanım sınırı: bir telefonun en fazla 3 bekleyen online işi; firmaya günde en çok 60 online istek
  if (select count(*) from jobs j join customers c on c.id = j.customer_id where j.firm_id = f.id and c.phone_key = k and j.source = 'online' and j.status in ('talep','planli') and j.starts_at > now()) >= 3
     or (select count(*) from jobs where firm_id = f.id and source = 'online' and created_at > now() - interval '24 hours') >= 60 then
    return json_build_object('s', 'limit');
  end if;
  if not exists (select 1 from day_slots(f, p_day, q.minutes) d where d.t = p_time) then return json_build_object('s', 'dolu'); end if;
  tm := free_team(f, st, q.minutes);

  select id into cid from customers where firm_id = f.id and phone_key = k;
  if found then
    update customers set consent_at = coalesce(consent_at, now()) where id = cid;
  else
    insert into customers(firm_id, name, phone, consent_at, source) values (f.id, left(trim(p_name), 100), left(trim(p_phone), 30), now(), 'online') returning id into cid;
  end if;
  select id into aid from addresses where customer_id = cid and lower(trim(address)) = lower(left(trim(p_address), 300)) and district is not distinct from left(dist, 60) limit 1;
  if aid is null then
    insert into addresses(firm_id, customer_id, label, district, address, size_note)
      values (f.id, cid, 'Online talep', left(dist, 60), left(trim(p_address), 300), nullif(left(trim(coalesce(p_size, '')), 100), '')) returning id into aid;
  end if;
  insert into jobs(firm_id, customer_id, address_id, team_id, service_id, title, qty, starts_at, minutes, status, source, price, checklist, note)
    values (f.id, cid, aid, tm, s.id, s.name, case when s.unit = 'is' then 1 else p_qty end, st, q.minutes, case when f.auto_confirm then 'planli' else 'talep' end, 'online', q.price, s.checklist,
      nullif(left(concat_ws(' · ', (select 'Formdaki ad: ' || left(trim(p_name), 100) from customers where id = cid and lower(name) <> lower(left(trim(p_name), 100))), nullif(trim(coalesce(p_note, '')), '')), 300), ''))
    returning token into tok;
  return json_build_object('s', 'ok', 'token', tok);
exception when exclusion_violation or invalid_parameter_value then
  return json_build_object('s', 'dolu'); -- iç blok geri alınır, yeni müşteri kaydı da kalmaz
end $$;

-- Müşterinin bu işe ait sayfası (bağlantıyı bilen görür; ad, adres ve iç notlar dönmez)
create or replace function public.public_job(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('firm', f.name, 'phone', f.phone, 'slug', case when f.booking_enabled and firm_active(f.id) then f.slug end, 'title', j.title, 'qty', j.qty, 'unit', s.unit,
    'starts_at', j.starts_at, 'minutes', j.minutes, 'status', j.status, 'source', j.source, 'team', case when j.status in ('planli','basladi') then t.name end, 'price', j.price, 'extra', j.extra, 'extra_note', j.extra_note,
    'paid', x.paid, 'payment_note', f.payment_note, 'cancel_hours', f.cancel_hours, 'started_at', j.started_at, 'finished_at', j.finished_at, 'rating', j.rating,
    'can_cancel', j.status in ('talep','planli') and j.starts_at > now() + make_interval(hours => f.cancel_hours),
    'can_rate', j.status = 'bitti' and j.rating is null and firm_active(f.id),
    'checklist', case when j.status = 'bitti' then (select json_agg(json_build_object('t', c, 'ok', n = any(j.done)) order by n) from unnest(j.checklist) with ordinality u(c, n)) end)
  from jobs j join firms f on f.id = j.firm_id join job_totals x on x.job_id = j.id left join services s on s.id = j.service_id left join teams t on t.id = j.team_id
  where j.token = p_token and j.starts_at > now() - interval '60 days';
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
    where token = p_token and status = 'bitti' and rating is null and starts_at > now() - interval '60 days' and firm_active(firm_id);
  return case when found then 'ok' else 'gecersiz' end;
end $$;

-- ===== Ekibin telefon sayfası (giriş yok, gizli bağlantı) =====
-- Yalnızca bugün ve yarın. Kapı kodu ve telefon yalnızca bugünün bitmemiş işlerinde döner; fiyat, yalnızca kalan tutar olarak görünür.
create or replace function public.team_day(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('firm', f.name, 'phone', f.phone, 'team', t.name, 'members', t.members, 'today', tr_today(), 'active', firm_active(f.id),
    'jobs', coalesce((select json_agg(json_build_object('id', j.id, 'day', tr_date(j.starts_at), 'starts_at', j.starts_at, 'minutes', j.minutes, 'title', j.title, 'qty', j.qty, 'unit', s.unit, 'status', j.status,
        'customer', c.name, 'district', a.district, 'address', a.address, 'size', a.size_note, 'address_note', a.note, 'note', j.note,
        'customer_phone', case when tr_date(j.starts_at) = tr_today() and j.status <> 'bitti' then c.phone end,
        'entry', case when tr_date(j.starts_at) = tr_today() and j.status <> 'bitti' then a.entry_note end,
        'checklist', j.checklist, 'done', j.done, 'left', greatest(x.total - x.paid, 0),
        'collected', (select json_build_object('amount', p.amount, 'method', p.method, 'handed', p.handed_at is not null) from payments p where p.job_id = j.id and p.team_id = t.id)) order by j.starts_at)
      from jobs j join customers c on c.id = j.customer_id join addresses a on a.id = j.address_id join job_totals x on x.job_id = j.id left join services s on s.id = j.service_id
      where j.team_id = t.id and j.status in ('planli','basladi','bitti') and tr_date(j.starts_at) between tr_today() and tr_today() + 1), '[]'::json))
  from teams t join firms f on f.id = t.firm_id where t.token = p_token and t.active;
$$;

-- Ekip bugünkü işini başlatır / bitirir / geri alır
create or replace function public.team_status(p_token uuid, p_job uuid, p_status text)
returns text language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  select x.* into j from jobs x join teams t on t.id = x.team_id where t.token = p_token and t.active and x.id = p_job and tr_date(x.starts_at) = tr_today() for update of x;
  if not found or not firm_active(j.firm_id) then return 'gecersiz'; end if;
  if not ((j.status = 'planli' and p_status = 'basladi') or (j.status = 'basladi' and p_status in ('bitti','planli')) or (j.status = 'bitti' and p_status = 'basladi' and j.rating is null)) then return 'gecersiz'; end if;
  update jobs set status = p_status where id = j.id;
  return 'ok';
exception when exclusion_violation then return 'gecersiz';
end $$;

create or replace function public.team_check(p_token uuid, p_job uuid, p_done int[])
returns text language plpgsql security definer set search_path = public as $$
begin
  update jobs x set done = (select coalesce(array_agg(distinct i::smallint order by i::smallint), '{}') from unnest(p_done) i where i between 1 and coalesce(array_length(x.checklist, 1), 0))
    from teams t where t.token = p_token and t.active and t.id = x.team_id and x.id = p_job and x.status = 'basladi' and tr_date(x.starts_at) = tr_today() and firm_active(x.firm_id);
  return case when found then 'ok' else 'gecersiz' end;
end $$;

-- Kapıda tahsilat. Ofise teslim edilene kadar düzeltilebilir (0 yazınca silinir).
create or replace function public.team_collect(p_token uuid, p_job uuid, p_amount numeric, p_method text)
returns text language plpgsql security definer set search_path = public as $$
declare j jobs; o payments; due numeric;
begin
  select x.* into j from jobs x join teams t on t.id = x.team_id where t.token = p_token and t.active and x.id = p_job and x.status in ('basladi','bitti') and tr_date(x.starts_at) = tr_today() for update of x;
  if not found or not firm_active(j.firm_id) then return 'gecersiz'; end if;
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
grant execute on function public.is_firm_user(uuid), public.is_firm_owner(uuid), public.firm_active(uuid), public.tr_today(), public.tr_date(timestamptz),
  public.create_firm(text, text), public.update_firm(uuid, jsonb), public.fill_plan(uuid), public.fill_plans(uuid), public.save_plan(uuid, uuid, jsonb) to authenticated;
grant execute on function public.public_firm(text), public.public_slots(text, uuid, numeric, date), public.public_job(uuid), public.cancel_job(uuid), public.rate_job(uuid, int, text),
  public.team_day(uuid), public.team_status(uuid, uuid, text), public.team_check(uuid, uuid, int[]), public.team_collect(uuid, uuid, numeric, text),
  public.request_job(text, uuid, numeric, date, time, numeric, text, text, text, text, text, text, boolean) to anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
