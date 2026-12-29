-- FotoPlan: fotoğraf stüdyoları ve düğün fotoğrafçıları için çok kiracılı çekim, kapora ve teslim takibi şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Fotoğraf dosyası saklanmaz, yalnızca stüdyonun kendi galeri bağlantısı tutulur. Özel nitelikli kişisel veri işlenmez.

create extension if not exists btree_gist with schema extensions;

-- Stüdyolar (kiracılar)
create table public.studios (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'dugun' check (kind in ('dugun','studyo','aile','urun')),
  slug text not null unique,
  phone text check (char_length(phone) <= 30),
  about text check (char_length(about) <= 600),
  address text check (char_length(address) <= 300),                              -- stüdyo çekimlerinde müşteriye gösterilir
  booking_enabled boolean not null default true,
  work_start time not null default '09:00',
  work_end time not null default '20:00',
  work_days smallint[] not null default '{1,2,3,4,5,6,7}' check (work_days <@ '{1,2,3,4,5,6,7}'::smallint[]), -- 1 = Pazartesi
  gap_min smallint not null default 60 check (gap_min between 0 and 360),        -- iki çekim arası yol ve hazırlık payı
  notice_hours smallint not null default 24 check (notice_hours between 0 and 720),
  ahead_days smallint not null default 365 check (ahead_days between 1 and 730),
  hold_hours smallint not null default 48 check (hold_hours between 1 and 336),  -- kapora gelmezse online talep kaç saat sonra düşer
  extra_photo_price numeric(12,2) not null default 0 check (extra_photo_price >= 0), -- yeni çekimlere yazılan ek fotoğraf fiyatı (0 = fazla seçilemez)
  terms text check (char_length(terms) <= 4000),                                 -- çekim sözleşmesi metni
  payment_note text check (char_length(payment_note) <= 300),                    -- ör. IBAN
  plan text not null default 'trial' check (plan in ('trial','baslangic','pro','sinirsiz','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  check (work_end > work_start)
);

-- Kullanıcılar: owner (stüdyo sahibi), staff (ofis çalışanı: ayar, paket, ekip ve kalıcı silme yapamaz). Çekim ekibi giriş yapmaz, bağlantıyla çalışır.
create table public.studio_users (
  studio_id uuid not null references public.studios(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff')),
  primary key (studio_id, user_id)
);

-- Takvimde yer tutanlar: ekipteki kişiler ve stüdyo salonları
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  kind text not null default 'kisi' check (kind in ('kisi','salon')),
  name text not null check (char_length(name) between 1 and 60),
  job text check (char_length(job) <= 40),                                       -- ör. Fotoğraf, Video, Drone
  phone text check (char_length(phone) <= 30),
  fee numeric(12,2) not null default 0 check (fee >= 0),                         -- çekim başına ödenen ücret (dışarıdan gelen ekip)
  online boolean not null default true,                                          -- online taleplerde bu kişi / salon sayılsın mı
  active boolean not null default true,
  sort int not null default 0,
  token uuid not null unique default gen_random_uuid(),                          -- kişinin telefonundaki çekim sayfası
  created_at timestamptz not null default now(),
  unique (studio_id, name)
);

-- İzin ve tatil: kişi boşsa bütün stüdyo kapalı
create table public.leaves (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  resource_id uuid references public.resources(id) on delete cascade,
  starts date not null,
  ends date not null,
  note text check (char_length(note) <= 100),
  check (ends >= starts and ends - starts <= 366)
);
create index on public.leaves (studio_id, ends);

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  price numeric(12,2) not null default 0 check (price >= 0),
  deposit numeric(12,2) not null default 0 check (deposit >= 0),                 -- günü kesinleştiren kapora
  cost numeric(12,2) not null default 0 check (cost >= 0),                       -- albüm, baskı gibi sabit gider: müşteriye gösterilmez
  minutes smallint not null default 60 check (minutes between 15 and 1440),
  people smallint not null default 1 check (people between 1 and 10),            -- kaç kişilik ekip gider
  needs_room boolean not null default false,                                     -- stüdyoda mı çekilir
  includes text[] not null default '{}' check (coalesce(array_length(includes, 1), 0) <= 20), -- müşterinin aldıkları
  checklist text[] not null default '{}' check (coalesce(array_length(checklist, 1), 0) <= 40), -- ekibin çekim listesi
  select_limit smallint not null default 0 check (select_limit between 0 and 1000), -- müşteri kaç fotoğraf seçer (0 = seçim yok)
  has_print boolean not null default false,                                      -- albüm / baskı aşaması var mı
  delivery_days smallint not null default 30 check (delivery_days between 0 and 365),
  info text check (char_length(info) <= 200),
  online boolean not null default true,
  active boolean not null default true,
  sort int not null default 0,
  check (deposit <= price),
  unique (studio_id, name)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  partner text check (char_length(partner) <= 100),                              -- eş / nişanlı / ikinci iletişim kişisi
  phone text check (char_length(phone) <= 30),
  phone_key text generated always as (nullif(right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10), '')) stored, -- 05xx / +905xx aynı sayılır
  email text check (char_length(email) <= 200),
  consent_at timestamptz,                                                        -- aydınlatıldı + WhatsApp ile iletişim izni
  source text not null default 'panel' check (source in ('panel','online')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create unique index customers_phone_uq on public.customers (studio_id, phone_key);

-- ===== Çekim =====
create table public.shoots (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  package_id uuid references public.packages(id) on delete set null,
  title text not null check (char_length(title) between 1 and 100),
  starts_at timestamptz not null,
  minutes smallint not null default 60 check (minutes between 15 and 1440),
  busy_until timestamptz not null default now(),                                 -- bitiş + pay (tetikleyici yazar)
  place text check (char_length(place) <= 300),                                  -- mekân / adres; stüdyo çekiminde boş kalabilir
  needs_room boolean not null default false,
  people smallint not null default 1 check (people between 1 and 10),
  status text not null default 'planli' check (status in ('talep','planli','cekildi','iptal')), -- talep = gün tutuldu, kapora bekleniyor
  source text not null default 'panel' check (source in ('panel','online')),
  hold_until timestamptz,                                                        -- kapora son zamanı; geçerse gün boşalır
  cancelled_by text check (cancelled_by in ('musteri','studyo','sure')),
  price numeric(12,2) not null default 0 check (price >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  deposit numeric(12,2) not null default 0 check (deposit >= 0),
  cost numeric(12,2) not null default 0 check (cost >= 0),
  includes text[] not null default '{}' check (coalesce(array_length(includes, 1), 0) <= 20),
  checklist text[] not null default '{}' check (coalesce(array_length(checklist, 1), 0) <= 40),
  done smallint[] not null default '{}' check (coalesce(array_length(done, 1), 0) <= 40),
  note text check (char_length(note) <= 1000),                                   -- ekip görür
  -- sözleşme onayı (müşterinin sayfasından)
  agreed_at timestamptz,
  agreed_name text check (char_length(agreed_name) <= 100),
  agreed_total numeric(12,2),
  agreed_terms text,                                                             -- onaylanan metnin o günkü hali
  -- teslim
  stage text not null default 'yukleme' check (stage in ('yukleme','secim','duzenleme','baski','hazir','teslim')),
  stage_at timestamptz not null default now(),
  delivery_days smallint not null default 30 check (delivery_days between 0 and 365),
  due_on date,                                                                   -- tetikleyici yazar; seçim bekleniyorsa boş
  has_print boolean not null default false,
  gallery_url text check (gallery_url ~ '^https://[^\s]+$' and char_length(gallery_url) <= 500),   -- seçim için galeri (Drive, WeTransfer vb.)
  delivery_url text check (delivery_url ~ '^https://[^\s]+$' and char_length(delivery_url) <= 500), -- bitmiş fotoğraflar
  select_limit smallint not null default 0 check (select_limit between 0 and 1000),
  extra_price numeric(12,2) not null default 0 check (extra_price >= 0),
  selected text[] not null default '{}' check (coalesce(array_length(selected, 1), 0) <= 1000),
  selected_note text check (char_length(selected_note) <= 500),
  selected_at timestamptz,
  delivered_at timestamptz,
  -- fotoğrafların stüdyo tarafından paylaşılması için ayrı açık rıza (boş = sorulmadı / cevap yok)
  share_ok boolean,
  share_at timestamptz,
  rating smallint check (rating between 1 and 5),
  rating_note text check (char_length(rating_note) <= 300),
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create index on public.shoots (studio_id, starts_at);
create index on public.shoots (studio_id, stage) where status = 'cekildi';
create index on public.shoots (customer_id);

-- Pakete eklenenler: ek albüm, tablo, drone, ek saat
create table public.shoot_items (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  shoot_id uuid not null references public.shoots(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  qty numeric(10,2) not null default 1 check (qty > 0),
  price numeric(12,2) not null default 0 check (price >= 0),
  cost numeric(12,2) not null default 0 check (cost >= 0),
  by_selection boolean not null default false,                                   -- müşteri sınırdan fazla fotoğraf seçti
  created_at timestamptz not null default now()
);
create index on public.shoot_items (shoot_id);
create index on public.shoot_items (studio_id);

-- Çekime giden kişiler ve kullanılan salon. Zaman bilgisi çekimden kopyalanır, çakışma burada engellenir.
create table public.shoot_crew (
  shoot_id uuid not null references public.shoots(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  studio_id uuid not null references public.studios(id) on delete cascade,
  starts_at timestamptz not null default now(),
  busy_until timestamptz not null default now(),
  busy boolean not null default true,
  fee numeric(12,2) not null default 0 check (fee >= 0),
  fee_paid_at timestamptz,
  primary key (shoot_id, resource_id),
  constraint crew_busy exclude using gist (resource_id with =, tstzrange(starts_at, busy_until, '[)') with &&) where (busy)
);
create index on public.shoot_crew (studio_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  shoot_id uuid references public.shoots(id) on delete set null,
  kind text not null default 'odeme' check (kind in ('kapora','odeme','iade')),
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Havale' check (method in ('Kart','Nakit','Havale')),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  created_at timestamptz not null default now()
);
create index on public.payments (studio_id, date);
create index on public.payments (customer_id);
create index on public.payments (shoot_id);

-- ===== Yetki yardımcıları =====
create or replace function public.is_studio_user(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from studio_users where studio_id = sid and user_id = auth.uid());
$$;
create or replace function public.is_studio_owner(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from studio_users where studio_id = sid and user_id = auth.uid() and role = 'owner');
$$;
-- Abonelik aktif mi (deneme veya ödenmiş dönem)
create or replace function public.studio_active(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(paid_until > now(), false) or (plan = 'trial' and trial_ends_at > now()) from studios where id = sid), false);
$$;
create or replace function public.tr_today()
returns date language sql stable set search_path = public as $$ select (now() at time zone 'Europe/Istanbul')::date; $$;
create or replace function public.tr_date(t timestamptz)
returns date language sql stable set search_path = public as $$ select (t at time zone 'Europe/Istanbul')::date; $$;
create or replace function public.on_leave(p_studio uuid, p_resource uuid, p_day date)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from leaves where studio_id = p_studio and (resource_id is null or resource_id = p_resource) and p_day between starts and ends);
$$;

-- ===== Tetikleyiciler =====
-- Bir stüdyonun kaydı başka stüdyonun müşterisine / çekimine / ekibine bağlanamaz
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
declare n jsonb := to_jsonb(new); f uuid := new.studio_id; c uuid := (n->>'customer_id')::uuid; k text; v uuid; ok boolean;
begin
  foreach k in array array['customer_id','package_id','resource_id','shoot_id'] loop
    v := (n->>k)::uuid;
    continue when v is null;
    ok := case k
      when 'customer_id' then exists (select 1 from customers where id = v and studio_id = f)
      when 'package_id' then exists (select 1 from packages where id = v and studio_id = f)
      when 'resource_id' then exists (select 1 from resources where id = v and studio_id = f)
      else exists (select 1 from shoots where id = v and studio_id = f and (c is null or customer_id = c)) end;
    if not ok then raise exception 'Bağlantı geçersiz: %', k; end if;
  end loop;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['leaves','shoots','shoot_items','shoot_crew','payments'] loop
    execute format('create trigger %1$s_refs before insert or update on public.%1$s for each row execute function public.check_refs()', t);
  end loop;
end $$;

-- Meşgul aralığı, durum saatleri, teslim aşaması ve teslim tarihi
create or replace function public.set_shoot()
returns trigger language plpgsql security definer set search_path = public as $$
declare gap int;
begin
  if tg_op = 'INSERT' or new.starts_at <> old.starts_at or new.minutes <> old.minutes then
    select gap_min into gap from studios where id = new.studio_id;
    new.busy_until := new.starts_at + make_interval(mins => new.minutes + coalesce(gap, 0));
  else
    new.busy_until := old.busy_until;
  end if;
  if new.status <> 'talep' then new.hold_until := null; end if;
  if new.status <> 'iptal' then new.cancelled_by := null; end if;
  if new.status = 'cekildi' and new.starts_at > now() + interval '1 hour' then raise exception 'ERKEN' using errcode = '22023'; end if;
  if new.status <> 'cekildi' then
    if tg_op = 'UPDATE' and old.status = 'cekildi' and old.stage <> 'yukleme' then raise exception 'TESLIMDE' using errcode = '22023'; end if;
    new.stage := 'yukleme'; new.rating := null; new.rating_note := null;
  end if;
  if new.stage = 'secim' then
    if new.select_limit = 0 or new.gallery_url is null then raise exception 'GALERI' using errcode = '22023'; end if;
    new.selected_at := null; -- seçim yeniden açılınca eski liste durur, müşteri düzeltip tekrar gönderir
  end if;
  if new.stage = 'yukleme' then new.selected_at := null; end if;
  if tg_op = 'INSERT' or new.stage <> old.stage then new.stage_at := now(); end if;
  if new.stage = 'teslim' then new.delivered_at := coalesce(new.delivered_at, now()); else new.delivered_at := null; new.rating := null; new.rating_note := null; end if;
  if tg_op = 'INSERT' or new.share_ok is distinct from old.share_ok then new.share_at := case when new.share_ok is not null then now() end; end if;
  -- Seçimli çekimde süre müşterinin seçimiyle başlar
  new.due_on := case when new.select_limit = 0 or new.stage in ('duzenleme','baski','hazir','teslim') then tr_date(greatest(new.selected_at, new.starts_at)) + new.delivery_days end;
  return new;
end $$;
create trigger shoots_set before insert or update on public.shoots for each row execute function public.set_shoot();

-- Seçim yeniden açılınca seçimden doğan ek fotoğraf tutarı kalkar
create or replace function public.reopen_selection()
returns trigger language plpgsql security definer set search_path = public as $$
declare a numeric;
begin
  select total into a from shoot_totals where shoot_id = new.id;
  delete from shoot_items where shoot_id = new.id and by_selection;
  if found and new.agreed_total = a then update shoots set agreed_total = (select total from shoot_totals where shoot_id = new.id) where id = new.id; end if;
  return null;
end $$;
create trigger shoots_reopen after update on public.shoots for each row
  when (new.stage in ('yukleme','secim') and old.stage not in ('yukleme','secim')) execute function public.reopen_selection();

-- Ekip satırı zamanını çekimden alır
create or replace function public.set_crew()
returns trigger language plpgsql security definer set search_path = public as $$
declare s shoots;
begin
  select * into s from shoots where id = new.shoot_id;
  new.starts_at := s.starts_at; new.busy_until := s.busy_until; new.busy := s.status in ('talep','planli');
  if tg_op = 'INSERT' and new.fee = 0 then select fee into new.fee from resources where id = new.resource_id; end if;
  if new.busy and (tg_op = 'INSERT' or new.starts_at <> old.starts_at or not old.busy) and on_leave(new.studio_id, new.resource_id, tr_date(new.starts_at)) then
    raise exception 'IZINLI' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger shoot_crew_set before insert or update on public.shoot_crew for each row execute function public.set_crew();
create or replace function public.sync_crew()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update shoot_crew set starts_at = new.starts_at where shoot_id = new.id;
  return null;
end $$;
create trigger shoots_sync after update on public.shoots for each row
  when (old.starts_at <> new.starts_at or old.busy_until <> new.busy_until or old.status <> new.status) execute function public.sync_crew();

-- ===== Satır düzeyinde güvenlik: her stüdyo yalnızca kendi verisini görür =====
alter table public.studios enable row level security;
alter table public.studio_users enable row level security;
alter table public.resources enable row level security;
alter table public.leaves enable row level security;
alter table public.packages enable row level security;
alter table public.customers enable row level security;
alter table public.shoots enable row level security;
alter table public.shoot_items enable row level security;
alter table public.shoot_crew enable row level security;
alter table public.payments enable row level security;

create policy studios_read on public.studios for select using (public.is_studio_user(id));
create policy su_read on public.studio_users for select using (public.is_studio_user(studio_id));

-- Deneme bitip ödeme yapılmadıysa yazma veritabanında da reddedilir (salt okunur)
do $$
declare t text;
begin
  foreach t in array array['resources','leaves','packages','customers','shoots','shoot_items','shoot_crew','payments'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_studio_user(studio_id))', t);
  end loop;
  foreach t in array array['leaves','customers','shoots','shoot_items','shoot_crew','payments'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_studio_user(studio_id) and public.studio_active(studio_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_studio_user(studio_id) and public.studio_active(studio_id)) with check (public.is_studio_user(studio_id) and public.studio_active(studio_id))', t);
  end loop;
  foreach t in array array['leaves','shoots','shoot_items','shoot_crew','payments'] loop
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_studio_user(studio_id) and public.studio_active(studio_id))', t);
  end loop;
  -- Ekip ve paketleri yalnızca stüdyo sahibi değiştirir
  foreach t in array array['resources','packages'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_studio_owner(studio_id) and public.studio_active(studio_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_studio_owner(studio_id) and public.studio_active(studio_id)) with check (public.is_studio_owner(studio_id) and public.studio_active(studio_id))', t);
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_studio_owner(studio_id) and public.studio_active(studio_id))', t);
  end loop;
end $$;
-- Müşteriyi kalıcı silmeyi (KVKK silme talebi) yalnızca stüdyo sahibi yapabilir; deneme bitse de yapabilir
create policy customers_del on public.customers for delete using (public.is_studio_owner(studio_id));

-- ===== Görünümler =====
create view public.shoot_totals with (security_invoker = true) as
select s.id as shoot_id, s.studio_id, s.customer_id, s.status, tr_date(s.starts_at) as day, t.total, p.paid, t.total - p.paid as due,
  s.cost + i.cost + c.fees as cost, c.fees, c.people, c.rooms,
  s.status in ('talep','planli') and (c.people < s.people or (s.needs_room and c.rooms = 0)) as crew_missing
from shoots s
cross join lateral (select coalesce(sum(round(x.qty * x.price, 2)), 0) as sub, coalesce(sum(round(x.qty * x.cost, 2)), 0) as cost from shoot_items x where x.shoot_id = s.id) i
cross join lateral (select greatest(s.price + i.sub - s.discount, 0) as total) t
cross join lateral (select coalesce(sum(case when x.kind = 'iade' then -x.amount else x.amount end), 0) as paid from payments x where x.shoot_id = s.id) p
cross join lateral (select coalesce(sum(x.fee), 0) as fees, count(*) filter (where r.kind = 'kisi')::int as people, count(*) filter (where r.kind = 'salon')::int as rooms
  from shoot_crew x join resources r on r.id = x.resource_id where x.shoot_id = s.id) c;

-- Müşteri özeti. Bakiye: çekilen işlerin tutarı − (ödenen − iade). Planlı çekim borç sayılmaz, önceden alınan para avans görünür.
create view public.customer_stats with (security_invoker = true) as
select c.id as customer_id, c.studio_id, s.shoots, s.last_shoot, s.next_shoot, s.open_deliveries, t.billed, p.paid, t.billed - p.paid as balance
from customers c
cross join lateral (
  select count(*) filter (where x.status = 'cekildi')::int as shoots, max(x.starts_at) filter (where x.status = 'cekildi') as last_shoot,
    min(x.starts_at) filter (where x.status in ('talep','planli') and x.starts_at > now()) as next_shoot, count(*) filter (where x.status = 'cekildi' and x.stage <> 'teslim')::int as open_deliveries
  from shoots x where x.customer_id = c.id
) s
cross join lateral (select coalesce(sum(x.total), 0) as billed from shoot_totals x where x.customer_id = c.id and x.status = 'cekildi') t
cross join lateral (select coalesce(sum(case when y.kind = 'iade' then -y.amount else y.amount end), 0) as paid from payments y where y.customer_id = c.id) p;

-- ===== Kayıt fonksiyonları =====
-- Çekimin ekibini ve salonunu tek seferde değiştirir; biri doluysa hiçbiri değişmez
create or replace function public.save_crew(p_shoot uuid, p_ids uuid[])
returns void language plpgsql security invoker set search_path = public as $$
declare s uuid;
begin
  select studio_id into s from shoots where id = p_shoot for update;
  if s is null then raise exception 'Çekim bulunamadı'; end if;
  delete from shoot_crew where shoot_id = p_shoot and resource_id <> all(p_ids);
  insert into shoot_crew(shoot_id, resource_id, studio_id) select p_shoot, r, s from (select distinct unnest(p_ids) r) x where r is not null on conflict (shoot_id, resource_id) do nothing;
end $$;

-- Süresi geçen, hiç ödemesi olmayan talepleri düşürür (iç fonksiyon)
create or replace function public.release_holds(p_studio uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update shoots s set status = 'iptal', cancelled_by = 'sure' where s.studio_id = p_studio and s.status = 'talep' and s.hold_until < now()
    and not exists (select 1 from payments p where p.shoot_id = s.id);
  get diagnostics n = row_count;
  return n;
end $$;
create or replace function public.expire_holds(p_studio uuid)
returns int language plpgsql security definer set search_path = public as $$
begin
  if not is_studio_user(p_studio) or not studio_active(p_studio) then return 0; end if;
  return release_holds(p_studio);
end $$;

-- ===== Hesap fonksiyonları =====
create or replace function public.make_slug(p text)
returns text language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(translate(lower(translate(p, 'ÇĞIİÖŞÜ', 'cgiiosu')), 'çğıöşüâîû', 'cgiosuaiu'), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.create_studio(p_name text, p_kind text)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if exists (select 1 from studio_users where user_id = auth.uid()) then raise exception 'Zaten bir stüdyon var'; end if;
  insert into studios(name, owner_id, kind, slug)
    values (trim(p_name), auth.uid(), coalesce(p_kind, 'dugun'), left(coalesce(nullif(make_slug(p_name), ''), 'foto'), 40) || '-' || substr(md5(gen_random_uuid()::text), 1, 4))
    returning id into sid;
  insert into studio_users(studio_id, user_id, role) values (sid, auth.uid(), 'owner');
  return sid;
end $$;

-- Ayarlar (plan alanlarını yalnızca yönetici değiştirir, burada kabul edilmez)
create or replace function public.update_studio(p_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_studio_owner(p_id) or not studio_active(p_id) then raise exception 'Yetki yok'; end if;
  update studios set
    name = trim(p->>'name'), kind = p->>'kind', phone = nullif(trim(coalesce(p->>'phone', '')), ''), about = nullif(trim(coalesce(p->>'about', '')), ''), address = nullif(trim(coalesce(p->>'address', '')), ''),
    booking_enabled = (p->>'booking_enabled')::boolean, work_start = (p->>'work_start')::time, work_end = (p->>'work_end')::time,
    work_days = (select coalesce(array_agg(v::smallint order by v::smallint), '{}') from jsonb_array_elements_text(p->'work_days') v),
    gap_min = (p->>'gap_min')::int, notice_hours = (p->>'notice_hours')::int, ahead_days = (p->>'ahead_days')::int, hold_hours = (p->>'hold_hours')::int,
    extra_photo_price = (p->>'extra_photo_price')::numeric, terms = nullif(trim(coalesce(p->>'terms', '')), ''), payment_note = nullif(trim(coalesce(p->>'payment_note', '')), '')
  where id = p_id;
end $$;

-- ===== Online talep (giriş yapmamış müşteriler) =====
-- Verilen saatte paketin ihtiyacı kadar boş kişi (ve salon) varsa kimlikleri, yoksa boş (iç fonksiyon). Süresi geçmiş talepler yer tutmaz.
create or replace function public.free_crew(s public.studios, k public.packages, p_start timestamptz)
returns uuid[] language sql stable security definer set search_path = public as $$
  with f as (
    select r.id, r.kind, row_number() over (partition by r.kind order by r.sort, r.name) as n from resources r
    where r.studio_id = s.id and r.active and r.online and not on_leave(s.id, r.id, tr_date(p_start))
      and not exists (select 1 from shoot_crew c join shoots x on x.id = c.shoot_id where c.resource_id = r.id and c.busy
        and not (x.status = 'talep' and coalesce(x.hold_until < now(), false) and not exists (select 1 from payments p where p.shoot_id = x.id))
        and c.starts_at < p_start + make_interval(mins => k.minutes + s.gap_min) and c.busy_until > p_start)
  )
  select case when count(*) filter (where kind = 'kisi') = k.people and count(*) filter (where kind = 'salon') = k.needs_room::int then array_agg(id) end
  from f where n <= case when kind = 'kisi' then k.people else k.needs_room::int end;
$$;

-- Bir günün boş başlangıç saatleri (iç fonksiyon): stüdyo çekimi mesai içinde biter, dış çekim ve düğün yalnızca mesai içinde başlar
create or replace function public.day_slots(s public.studios, k public.packages, p_day date)
returns table (t time) language sql stable security definer set search_path = public as $$
  select g::time from generate_series(p_day + s.work_start, p_day + s.work_end - make_interval(mins => case when k.needs_room then k.minutes else 0 end), interval '30 minutes') g
  where p_day between tr_today() and tr_today() + s.ahead_days and extract(isodow from p_day)::smallint = any(s.work_days)
    and g at time zone 'Europe/Istanbul' > now() + make_interval(hours => s.notice_hours)
    and free_crew(s, k, g at time zone 'Europe/Istanbul') is not null;
$$;

create or replace function public.public_studio(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', s.name, 'kind', s.kind, 'phone', s.phone, 'about', s.about, 'active', studio_active(s.id), 'today', tr_today(), 'ahead_days', s.ahead_days,
    'work_days', s.work_days, 'hold_hours', s.hold_hours,
    'packages', coalesce((select json_agg(json_build_object('id', k.id, 'name', k.name, 'price', k.price, 'deposit', k.deposit, 'minutes', k.minutes, 'people', k.people, 'needs_room', k.needs_room, 'includes', k.includes, 'info', k.info,
      'select_limit', k.select_limit, 'delivery_days', k.delivery_days) order by k.sort, k.name) from packages k where k.studio_id = s.id and k.active and k.online and k.price > 0), '[]'::json))
  from studios s where s.slug = p_slug and s.booking_enabled;
$$;

-- Boş saatler. Kimin nerede olduğu bilinmez.
create or replace function public.public_slots(p_slug text, p_package uuid, p_day date)
returns json language sql stable security definer set search_path = public as $$
  select coalesce((select json_agg(to_char(d.t, 'HH24:MI') order by d.t) from day_slots(s, k, p_day) d), '[]'::json)
  from studios s join packages k on k.studio_id = s.id and k.id = p_package and k.active and k.online and k.price > 0
  where s.slug = p_slug and s.booking_enabled and studio_active(s.id);
$$;

create or replace function public.request_shoot(p_slug text, p_package uuid, p_day date, p_time time, p_price numeric,
  p_name text, p_partner text, p_phone text, p_place text, p_note text, p_consent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare s studios; k packages; ph text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); st timestamptz := (p_day + p_time) at time zone 'Europe/Istanbul';
  crew uuid[]; cid uuid; xid uuid; tok uuid;
begin
  if not coalesce(p_consent, false) then return json_build_object('s', 'riza_yok'); end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(ph) < 10 then return json_build_object('s', 'eksik'); end if;
  if p_day is null or p_time is null then return json_build_object('s', 'saat'); end if;
  select * into s from studios where slug = p_slug and booking_enabled;
  if not found or not studio_active(s.id) then return json_build_object('s', 'kapali'); end if;
  select * into k from packages where id = p_package and studio_id = s.id and active and online and price > 0;
  if not found then return json_build_object('s', 'kapali'); end if;
  if not k.needs_room and char_length(trim(coalesce(p_place, ''))) < 3 then return json_build_object('s', 'yer'); end if;
  if k.price is distinct from p_price then return json_build_object('s', 'fiyat'); end if;
  perform pg_advisory_xact_lock(hashtext(s.id::text)); -- aynı anda gelen iki istek aynı günü alamasın
  perform release_holds(s.id);
  -- Kötüye kullanım sınırı: bir telefonun en fazla 2 bekleyen talebi; stüdyoya günde en çok 40 online istek
  if (select count(*) from shoots x join customers c on c.id = x.customer_id where x.studio_id = s.id and c.phone_key = ph and x.source = 'online' and x.status = 'talep') >= 2
     or (select count(*) from shoots where studio_id = s.id and source = 'online' and created_at > now() - interval '24 hours') >= 40 then
    return json_build_object('s', 'limit');
  end if;
  if not exists (select 1 from day_slots(s, k, p_day) d where d.t = p_time) then return json_build_object('s', 'dolu'); end if;
  crew := free_crew(s, k, st);

  select id into cid from customers where studio_id = s.id and phone_key = ph;
  if found then
    update customers set consent_at = coalesce(consent_at, now()) where id = cid;
  else
    insert into customers(studio_id, name, partner, phone, consent_at, source)
      values (s.id, left(trim(p_name), 100), nullif(left(trim(coalesce(p_partner, '')), 100), ''), left(trim(p_phone), 30), now(), 'online') returning id into cid;
  end if;
  insert into shoots(studio_id, customer_id, package_id, title, starts_at, minutes, place, needs_room, people, status, source, hold_until, price, deposit, cost, includes, checklist, note, delivery_days, has_print, select_limit, extra_price)
    values (s.id, cid, k.id, k.name, st, k.minutes, nullif(left(trim(coalesce(p_place, '')), 300), ''), k.needs_room, k.people, 'talep', 'online', least(now() + make_interval(hours => s.hold_hours), st), k.price, k.deposit, k.cost, k.includes, k.checklist,
      nullif(left(concat_ws(' · ', (select 'Formdaki ad: ' || left(trim(p_name), 100) from customers where id = cid and lower(name) <> lower(left(trim(p_name), 100))), nullif(trim(coalesce(p_note, '')), '')), 1000), ''),
      k.delivery_days, k.has_print, k.select_limit, s.extra_photo_price)
    returning id, token into xid, tok;
  insert into shoot_crew(shoot_id, resource_id, studio_id) select xid, unnest(crew), s.id;
  return json_build_object('s', 'ok', 'token', tok);
exception when exclusion_violation or invalid_parameter_value then
  return json_build_object('s', 'dolu'); -- iç blok geri alınır, yeni müşteri kaydı da kalmaz
end $$;

-- ===== Müşterinin çekim sayfası (giriş yok, gizli bağlantı) =====
-- Ad, telefon, maliyet, ekip ücreti ve iç not dönmez. Teslimden 180 gün, iptalden 30 gün sonra kapanır.
create or replace function public.public_shoot(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('studio', s.name, 'phone', s.phone, 'slug', case when s.booking_enabled and studio_active(s.id) then s.slug end, 'active', studio_active(s.id), 'title', x.title, 'starts_at', x.starts_at, 'minutes', x.minutes,
    'place', coalesce(x.place, case when x.needs_room then coalesce(s.address, 'Stüdyomuzda') end), 'status', case when x.status = 'talep' and x.hold_until < now() and t.paid <= 0 then 'suresi' else x.status end, 'cancelled_by', x.cancelled_by, 'hold_until', x.hold_until,
    'price', x.price, 'discount', x.discount, 'deposit', x.deposit, 'total', t.total, 'paid', t.paid, 'payment_note', s.payment_note, 'includes', x.includes,
    'items', coalesce((select json_agg(json_build_object('name', i.name, 'qty', i.qty, 'price', i.price) order by i.created_at, i.name) from shoot_items i where i.shoot_id = x.id), '[]'::json),
    'team', coalesce((select json_agg(json_build_object('name', r.name, 'job', r.job) order by r.sort, r.name) from shoot_crew c join resources r on r.id = c.resource_id where c.shoot_id = x.id and r.kind = 'kisi' and x.status = 'planli'), '[]'::json),
    'terms', case when x.agreed_at is not null and x.agreed_total = t.total then x.agreed_terms else s.terms end, 'terms_key', md5(coalesce(s.terms, '')), 'agreed_at', x.agreed_at, 'agreed_name', x.agreed_name, 'agreed_total', x.agreed_total,
    'stage', x.stage, 'has_print', x.has_print, 'delivery_days', x.delivery_days, 'due_on', x.due_on, 'gallery_url', case when x.stage <> 'yukleme' then x.gallery_url end, 'delivery_url', case when x.stage in ('hazir','teslim') then x.delivery_url end,
    'select_limit', x.select_limit, 'extra_price', x.extra_price, 'selected', x.selected, 'selected_note', x.selected_note, 'selected_at', x.selected_at, 'share_ok', x.share_ok, 'share_at', x.share_at, 'rating', x.rating)
  from shoots x join studios s on s.id = x.studio_id join shoot_totals t on t.shoot_id = x.id
  where x.token = p_token and case x.status when 'iptal' then x.starts_at > now() - interval '30 days' and x.created_at > now() - interval '730 days' when 'cekildi' then coalesce(x.delivered_at > now() - interval '180 days', true) else true end;
$$;

-- p_total ve p_key: müşterinin ekranda gördüğü toplam ve sözleşme metni. Biri o arada değiştiyse onay kabul edilmez.
create or replace function public.agree_shoot(p_token uuid, p_total numeric, p_key text, p_name text)
returns text language plpgsql security definer set search_path = public as $$
declare x shoots; tot numeric; tm text;
begin
  select * into x from shoots where token = p_token for update;
  if not found or x.status not in ('talep','planli','cekildi') or not studio_active(x.studio_id) then return 'gecersiz'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then return 'eksik'; end if;
  select total into tot from shoot_totals where shoot_id = x.id;
  select terms into tm from studios where id = x.studio_id;
  if tot is distinct from p_total or md5(coalesce(tm, '')) is distinct from p_key then return 'degisti'; end if;
  if x.agreed_total = tot then return 'gecersiz'; end if;
  update shoots set agreed_at = now(), agreed_name = left(trim(p_name), 100), agreed_total = tot, agreed_terms = tm where id = x.id;
  return 'ok';
end $$;

-- Müşteri yalnızca kesinleşmemiş talebini kendisi geri çekebilir; kesinleşen çekim için stüdyoyu arar
create or replace function public.cancel_shoot(p_token uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  update shoots s set status = 'iptal', cancelled_by = 'musteri' where s.token = p_token and s.status = 'talep' and not exists (select 1 from payments p where p.shoot_id = s.id);
  return case when found then 'ok' else 'gecersiz' end;
end $$;

-- Fotoğraf seçimi. p_extra: müşterinin ekranda gördüğü ek ücret.
create or replace function public.send_selection(p_token uuid, p_list text, p_extra numeric, p_note text)
returns text language plpgsql security definer set search_path = public as $$
declare x shoots; l text[]; n int; over_n int; tot numeric;
begin
  select * into x from shoots where token = p_token for update;
  if not found or x.status <> 'cekildi' or x.stage <> 'secim' or not studio_active(x.studio_id) then return 'gecersiz'; end if;
  if char_length(coalesce(p_list, '')) > 40000 then return 'cok'; end if;
  select coalesce(array_agg(v order by o), '{}') into l from (select v, min(o) o from regexp_split_to_table(trim(coalesce(p_list, '')), '[\s,;]+') with ordinality u(v, o) where v <> '' group by v) q;
  n := coalesce(array_length(l, 1), 0); over_n := greatest(n - x.select_limit, 0);
  if n = 0 or exists (select 1 from unnest(l) v where char_length(v) > 60) then return 'eksik'; end if;
  if n > 1000 or (over_n > 0 and x.extra_price = 0) then return 'cok'; end if;
  if over_n * x.extra_price is distinct from coalesce(p_extra, 0) then return 'degisti'; end if;
  select total into tot from shoot_totals where shoot_id = x.id;
  if over_n > 0 then insert into shoot_items(studio_id, shoot_id, name, qty, price, by_selection) values (x.studio_id, x.id, 'Ek fotoğraf', over_n, x.extra_price, true); end if;
  update shoots set selected = l, selected_note = nullif(left(trim(coalesce(p_note, '')), 500), ''), stage = 'duzenleme', selected_at = now(),
    agreed_total = case when agreed_total = tot then (select total from shoot_totals where shoot_id = x.id) else agreed_total end where id = x.id;
  return 'ok';
end $$;

-- Paylaşım izni: hizmetten bağımsızdır, istenen zaman verilir ya da geri alınır (deneme bitse de geri alınabilir)
create or replace function public.set_share(p_token uuid, p_ok boolean)
returns text language plpgsql security definer set search_path = public as $$
begin
  if p_ok is null then return 'gecersiz'; end if;
  update shoots set share_ok = p_ok where token = p_token and status in ('planli','cekildi');
  return case when found then 'ok' else 'gecersiz' end;
end $$;

create or replace function public.rate_shoot(p_token uuid, p_rating int, p_note text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_rating, 0) not between 1 and 5 then return 'eksik'; end if;
  update shoots set rating = p_rating, rating_note = nullif(left(trim(coalesce(p_note, '')), 300), '')
    where token = p_token and status = 'cekildi' and stage = 'teslim' and rating is null and studio_active(studio_id);
  return case when found then 'ok' else 'gecersiz' end;
end $$;

-- ===== Ekibin telefon sayfası (giriş yok, gizli bağlantı) =====
-- Bugünden itibaren 30 günün kesinleşmiş çekimleri. Müşteri telefonu yalnızca çekim günü ve bir gün öncesi döner. Tutar ve ücret dönmez.
create or replace function public.crew_day(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('studio', s.name, 'phone', s.phone, 'name', r.name, 'job', r.job, 'today', tr_today(), 'active', studio_active(s.id),
    'shoots', coalesce((select json_agg(json_build_object('id', x.id, 'today', tr_date(x.starts_at) = tr_today() or (tr_date(x.starts_at) = tr_today() - 1 and x.busy_until > now()), 'title', x.title, 'starts_at', x.starts_at, 'minutes', x.minutes,
        'place', coalesce(x.place, s.address), 'studio_shoot', x.needs_room, 'status', x.status, 'customer', concat_ws(' ve ', c.name, c.partner), 'note', x.note, 'includes', x.includes, 'checklist', x.checklist, 'done', x.done, 'share_ok', x.share_ok,
        'customer_phone', case when tr_date(x.starts_at) <= tr_today() + 1 and x.status = 'planli' then c.phone end,
        'team', coalesce((select json_agg(concat_ws(', ', o.name, o.job) order by o.kind, o.sort, o.name) from shoot_crew y join resources o on o.id = y.resource_id where y.shoot_id = x.id and o.id <> r.id), '[]'::json)) order by x.starts_at)
      from shoot_crew w join shoots x on x.id = w.shoot_id join customers c on c.id = x.customer_id
      where w.resource_id = r.id and x.status in ('planli','cekildi') and x.starts_at < now() + interval '30 days'
        and (tr_date(x.starts_at) >= tr_today() or (tr_date(x.starts_at) = tr_today() - 1 and x.busy_until > now()))), '[]'::json))
  from resources r join studios s on s.id = r.studio_id where r.token = p_token and r.active and r.kind = 'kisi';
$$;

-- Kişinin bugünkü çekimi (iç fonksiyon); gece yarısını geçen düğün ertesi gün de açılır
create or replace function public.crew_shoot(p_token uuid, p_shoot uuid)
returns setof public.shoots language sql security definer set search_path = public as $$
  select x.* from shoots x join shoot_crew w on w.shoot_id = x.id join resources r on r.id = w.resource_id
  where r.token = p_token and r.active and r.kind = 'kisi' and x.id = p_shoot and studio_active(x.studio_id)
    and (tr_date(x.starts_at) = tr_today() or (tr_date(x.starts_at) = tr_today() - 1 and x.busy_until > now())) for update of x;
$$;

create or replace function public.crew_check(p_token uuid, p_shoot uuid, p_done int[])
returns text language plpgsql security definer set search_path = public as $$
declare x shoots;
begin
  select * into x from crew_shoot(p_token, p_shoot);
  if not found or x.status not in ('planli','cekildi') then return 'gecersiz'; end if;
  update shoots set done = (select coalesce(array_agg(distinct i::smallint order by i::smallint), '{}') from unnest(p_done) i where i between 1 and coalesce(array_length(x.checklist, 1), 0)) where id = x.id;
  return 'ok';
end $$;

create or replace function public.crew_done(p_token uuid, p_shoot uuid, p_ok boolean)
returns text language plpgsql security definer set search_path = public as $$
declare x shoots;
begin
  select * into x from crew_shoot(p_token, p_shoot);
  if not found or not ((x.status = 'planli' and p_ok) or (x.status = 'cekildi' and not p_ok and x.stage = 'yukleme')) then return 'gecersiz'; end if;
  update shoots set status = case when p_ok then 'cekildi' else 'planli' end where id = x.id;
  return 'ok';
exception when exclusion_violation or invalid_parameter_value then return 'gecersiz';
end $$;

-- ===== Yetkiler =====
-- Supabase yeni fonksiyonları herkese açar: önce hepsini kapat, sonra yalnızca gerekenleri aç
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_studio_user(uuid), public.is_studio_owner(uuid), public.studio_active(uuid), public.tr_today(), public.tr_date(timestamptz),
  public.create_studio(text, text), public.update_studio(uuid, jsonb), public.save_crew(uuid, uuid[]), public.expire_holds(uuid) to authenticated;
grant execute on function public.public_studio(text), public.public_slots(text, uuid, date), public.request_shoot(text, uuid, date, time, numeric, text, text, text, text, text, boolean),
  public.public_shoot(uuid), public.agree_shoot(uuid, numeric, text, text), public.cancel_shoot(uuid), public.send_selection(uuid, text, numeric, text), public.set_share(uuid, boolean), public.rate_shoot(uuid, int, text),
  public.crew_day(uuid), public.crew_check(uuid, uuid, int[]), public.crew_done(uuid, uuid, boolean) to anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
