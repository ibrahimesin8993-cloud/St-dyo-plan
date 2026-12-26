-- PansiyonPlan: butik otel, pansiyon ve bungalov işletmeleri için çok kiracılı oda rezervasyonu şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Özel nitelikli (sağlık vb.) kişisel veri işlenmez. Kimlik belgesinin görüntüsü saklanmaz (KVKK Kurulu 2025/2120 ilke kararı);
-- yalnızca Kimlik Bildirme Kanunu için gereken yazılı bilgiler tutulur ve süresi dolunca belge numarası silinir.

create extension if not exists btree_gist with schema extensions;

-- Tesisler (kiracılar)
create table public.inns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'pansiyon' check (kind in ('pansiyon','butik_otel','bungalov','apart','kamp')),
  slug text not null unique,
  phone text check (char_length(phone) <= 30),
  address text check (char_length(address) <= 300),
  about text check (char_length(about) <= 600),                                -- online sayfada görünen kısa tanıtım
  booking_enabled boolean not null default true,
  auto_confirm boolean not null default true,                                  -- kapora istenmeyen online rezervasyon kendiliğinden onaylansın mı
  check_in_time time not null default '14:00',
  check_out_time time not null default '11:00',
  min_nights smallint not null default 1 check (min_nights between 1 and 30),
  ahead_days smallint not null default 180 check (ahead_days between 7 and 540), -- online en fazla kaç gün sonrası
  deposit_pct smallint not null default 30 check (deposit_pct between 0 and 100), -- toplamın yüzde kaçı kapora (0 = kapora yok)
  hold_hours smallint not null default 24 check (hold_hours between 1 and 168),  -- kapora beklerken oda kaç saat tutulsun
  cancel_days smallint not null default 7 check (cancel_days between 0 and 60),  -- misafir girişten en geç kaç gün önce kendisi iptal edebilir
  deposit_note text check (char_length(deposit_note) <= 300),                  -- ör. IBAN ve açıklama
  arrival_note text check (char_length(arrival_note) <= 600),                  -- yol tarifi, kapı kodu: yalnızca onaylı rezervasyonun sayfasında görünür
  id_keep_days smallint not null default 365 check (id_keep_days between 1 and 1825), -- çıkıştan kaç gün sonra kimlik no silinsin
  plan text not null default 'trial' check (plan in ('trial','baslangic','pro','sinirsiz','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Çalışanlar: owner (işletme sahibi), staff (ayarları, oda fiyatlarını ve kalıcı silmeyi yapamaz)
create table public.inn_users (
  inn_id uuid not null references public.inns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff')),
  primary key (inn_id, user_id)
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  inn_id uuid not null references public.inns(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),               -- 101, Zeytin Bungalov...
  kind text not null default 'Çift kişilik oda' check (char_length(kind) between 1 and 60), -- online sayfada aynı tür odalar tek satırda görünür
  capacity smallint not null default 2 check (capacity between 1 and 30),
  price numeric(12,2) not null default 0 check (price >= 0),                   -- gecelik
  weekend_price numeric(12,2) check (weekend_price >= 0),                      -- cuma ve cumartesi gecesi (boş = aynı)
  info text check (char_length(info) <= 200),
  online boolean not null default true,
  active boolean not null default true,
  clean boolean not null default true,
  sort int not null default 0,
  unique (inn_id, name)
);
create index on public.rooms (inn_id, sort);

-- Sezon / bayram: oda fiyatına yüzde ekler ya da düşer, en az gece şartı koyabilir
create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  inn_id uuid not null references public.inns(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  starts date not null,
  ends date not null,                                                          -- son gece (dahil)
  pct smallint not null default 0 check (pct between -90 and 500),
  min_nights smallint not null default 1 check (min_nights between 1 and 30),
  check (ends >= starts and ends - starts <= 366),
  constraint season_overlap exclude using gist (inn_id with =, daterange(starts, ends, '[]') with &&)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  inn_id uuid not null references public.inns(id) on delete cascade,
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
create unique index customers_phone_uq on public.customers (inn_id, phone_key);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  inn_id uuid not null references public.inns(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete cascade,          -- yalnızca oda kapatmada (kapali) boş
  guest_name text check (char_length(guest_name) <= 100),                      -- online formda yazılan ad
  check_in date not null,
  check_out date not null,
  adults smallint not null default 2 check (adults between 0 and 100),
  children smallint not null default 0 check (children between 0 and 100),
  status text not null default 'onayli' check (status in ('talep','onayli','iceride','cikti','gelmedi','iptal','kapali')),
  source text not null default 'telefon' check (source in ('telefon','online','kapida','booking','airbnb','diger')),
  price numeric(12,2) not null default 0 check (price >= 0),                   -- konaklamanın toplam bedeli
  deposit numeric(12,2) not null default 0 check (deposit >= 0),               -- istenen kapora
  hold_until timestamptz,                                                      -- kapora beklerken odanın tutulduğu son an
  arrival text check (char_length(arrival) <= 60),                             -- tahmini varış saati
  note text check (char_length(note) <= 300),
  cancelled_by text check (cancelled_by in ('misafir','isletme','sure')),
  keep_deposit boolean not null default false,                                 -- iptalde kapora yandı (iade edilmeyecek)
  entered_at timestamptz,
  left_at timestamptz,
  token uuid not null unique default gen_random_uuid(),                        -- misafirin kendi rezervasyon sayfası
  created_at timestamptz not null default now(),
  check (check_out > check_in and check_out - check_in <= 365),
  check (status = 'kapali' or customer_id is not null),
  check (status = 'kapali' or adults >= 1)
);
create index on public.reservations (inn_id, check_in);
create index on public.reservations (inn_id, status);
create index on public.reservations (customer_id);

-- Rezervasyonun odaları (aile ya da grup birden çok oda tutabilir)
create table public.reservation_rooms (
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  inn_id uuid not null references public.inns(id) on delete cascade,
  check_in date not null,   -- bu üç alanı tetikleyici rezervasyondan kopyalar
  check_out date not null,
  live boolean not null,
  primary key (reservation_id, room_id),
  -- Aynı oda aynı gece iki kez satılamaz. Çıkış günü yeni misafir girebilir ('[)').
  constraint room_busy exclude using gist (room_id with =, daterange(check_in, check_out, '[)') with &&) where (live)
);
create index on public.reservation_rooms (inn_id, check_in);
create index on public.reservation_rooms (room_id);

-- Konaklayanlar: Kimlik Bildirme Kanunu (1774) için kişi kaydı. KBS bildirimi elle yapılır, burada işaretlenir.
create table public.guests (
  id uuid primary key default gen_random_uuid(),
  inn_id uuid not null references public.inns(id) on delete cascade,
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  name text not null check (char_length(name) between 2 and 100),
  nationality text not null default 'Türkiye' check (char_length(nationality) between 2 and 60),
  doc_kind text not null default 'tckn' check (doc_kind in ('tckn','pasaport','diger')),
  doc_no text check (char_length(doc_no) between 3 and 30),
  birth_date date check (birth_date > '1900-01-01'),
  seen boolean not null default false,                                         -- kimlik belgesi görülerek doğrulandı
  kbs_in_at timestamptz,                                                       -- girişi KBS'ye bildirildi (elle işaretlenir)
  kbs_out_at timestamptz,
  source text not null default 'panel' check (source in ('panel','online')),
  created_at timestamptz not null default now()
);
create index on public.guests (inn_id);
create index on public.guests (reservation_id);

-- Ekstralar: minibar, transfer, ek yatak...
create table public.charges (
  id uuid primary key default gen_random_uuid(),
  inn_id uuid not null references public.inns(id) on delete cascade,
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  amount numeric(12,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index on public.charges (reservation_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  inn_id uuid not null references public.inns(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  reservation_id uuid references public.reservations(id) on delete set null,
  kind text not null default 'odeme' check (kind in ('kapora','odeme','iade')),
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Nakit' check (method in ('Kart','Nakit','Havale')),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  created_at timestamptz not null default now()
);
create index on public.payments (inn_id, date);
create index on public.payments (customer_id);
create index on public.payments (reservation_id);

-- ===== Yetki yardımcıları =====
create or replace function public.is_inn_user(iid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from inn_users where inn_id = iid and user_id = auth.uid());
$$;
create or replace function public.is_inn_owner(iid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from inn_users where inn_id = iid and user_id = auth.uid() and role = 'owner');
$$;
-- Abonelik aktif mi (deneme veya ödenmiş dönem)
create or replace function public.inn_active(iid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(paid_until > now(), false) or (plan = 'trial' and trial_ends_at > now()) from inns where id = iid), false);
$$;
create or replace function public.tr_today()
returns date language sql stable set search_path = public as $$ select (now() at time zone 'Europe/Istanbul')::date; $$;

-- T.C. kimlik numarasının sağlama basamakları
create or replace function public.valid_tckn(p text)
returns boolean language plpgsql immutable set search_path = public as $$
declare d int[]; o int; e int;
begin
  if p is null or p !~ '^[1-9][0-9]{10}$' then return false; end if;
  d := string_to_array(p, null)::int[];
  o := d[1] + d[3] + d[5] + d[7] + d[9]; e := d[2] + d[4] + d[6] + d[8];
  return ((o * 7 - e) % 10 + 10) % 10 = d[10] and (o + e + d[10]) % 10 = d[11];
end $$;

-- ===== Tetikleyiciler =====
-- Bir tesisin kaydı başka tesisin misafirine / rezervasyonuna / odasına bağlanamaz
create or replace function public.check_refs()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name in ('payments', 'reservations') then
    if new.customer_id is not null and not exists (select 1 from customers where id = new.customer_id and inn_id = new.inn_id) then
      raise exception 'Misafir bu tesise ait değil';
    end if;
  end if;
  if tg_table_name = 'payments' then
    if new.reservation_id is not null
       and not exists (select 1 from reservations where id = new.reservation_id and inn_id = new.inn_id and customer_id = new.customer_id) then
      raise exception 'Rezervasyon bu misafire ait değil';
    end if;
  end if;
  if tg_table_name in ('guests', 'charges') then
    if not exists (select 1 from reservations where id = new.reservation_id and inn_id = new.inn_id and status <> 'kapali') then
      raise exception 'Rezervasyon bu tesise ait değil';
    end if;
  end if;
  if tg_table_name = 'guests' then
    if new.room_id is not null and not exists (select 1 from rooms where id = new.room_id and inn_id = new.inn_id) then
      raise exception 'Oda bu tesise ait değil';
    end if;
    if new.doc_kind = 'tckn' and new.doc_no is not null and not valid_tckn(new.doc_no) then
      raise exception 'TCKN_HATALI' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;
create trigger payments_refs before insert or update on public.payments for each row execute function public.check_refs();
create trigger reservations_refs before insert or update of customer_id, inn_id on public.reservations for each row execute function public.check_refs();
create trigger charges_refs before insert or update on public.charges for each row execute function public.check_refs();
create trigger guests_refs before insert or update on public.guests for each row execute function public.check_refs();

-- Giriş / çıkış saatleri ve durumla tutarsız alanlar
create or replace function public.set_stay()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'iceride' and new.entered_at is null then new.entered_at := now(); end if;
  if new.status in ('talep', 'onayli') then new.entered_at := null; end if;
  if new.status = 'cikti' then new.left_at := coalesce(new.left_at, now()); else new.left_at := null; end if;
  if new.status <> 'iptal' then new.cancelled_by := null; new.keep_deposit := false; end if;
  if new.status <> 'talep' then new.hold_until := null; end if;
  return new;
end $$;
create trigger reservations_stay before insert or update on public.reservations for each row execute function public.set_stay();

-- Oda satırındaki tarih ve durum her zaman rezervasyondan gelir (istemci değiştiremez)
create or replace function public.fill_reservation_room()
returns trigger language plpgsql security definer set search_path = public as $$
declare r reservations;
begin
  select * into r from reservations where id = new.reservation_id;
  if not found or not exists (select 1 from rooms where id = new.room_id and inn_id = r.inn_id) then
    raise exception 'Oda bu tesise ait değil';
  end if;
  new.inn_id := r.inn_id; new.check_in := r.check_in; new.check_out := r.check_out;
  new.live := r.status in ('talep', 'onayli', 'iceride', 'kapali');
  return new;
end $$;
create trigger rr_fill before insert or update on public.reservation_rooms for each row execute function public.fill_reservation_room();

create or replace function public.sync_reservation_rooms()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update reservation_rooms set live = live where reservation_id = new.id; -- rr_fill güncel değerleri yazar
  if new.status = 'cikti' and old.status <> 'cikti' then
    update rooms set clean = false where id in (select room_id from reservation_rooms where reservation_id = new.id); -- çıkan oda temizlik listesine düşer
    -- Süresi dolan kimlik numaraları (veri minimizasyonu): her çıkışta kendiliğinden temizlenir
    update guests g set doc_no = null from reservations x, inns i
      where g.inn_id = new.inn_id and x.id = g.reservation_id and i.id = new.inn_id and g.doc_no is not null and x.status <> 'iceride' and x.check_out < tr_today() - i.id_keep_days;
  end if;
  return null;
end $$;
create trigger reservations_sync after update of check_in, check_out, status on public.reservations for each row execute function public.sync_reservation_rooms();

-- ===== Satır düzeyinde güvenlik: her tesis yalnızca kendi verisini görür =====
alter table public.inns enable row level security;
alter table public.inn_users enable row level security;
alter table public.rooms enable row level security;
alter table public.seasons enable row level security;
alter table public.customers enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_rooms enable row level security;
alter table public.guests enable row level security;
alter table public.charges enable row level security;
alter table public.payments enable row level security;

create policy inns_read on public.inns for select using (public.is_inn_user(id));
create policy iu_read on public.inn_users for select using (public.is_inn_user(inn_id));

-- Deneme bitip ödeme yapılmadıysa yazma veritabanında da reddedilir (salt okunur)
do $$
declare t text;
begin
  foreach t in array array['rooms','seasons','customers','reservations','reservation_rooms','guests','charges','payments'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_inn_user(inn_id))', t);
  end loop;
  foreach t in array array['customers','reservations','reservation_rooms','guests','charges','payments'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_inn_user(inn_id) and public.inn_active(inn_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_inn_user(inn_id) and public.inn_active(inn_id)) with check (public.is_inn_user(inn_id) and public.inn_active(inn_id))', t);
  end loop;
  foreach t in array array['reservations','reservation_rooms','guests','charges','payments'] loop
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_inn_user(inn_id) and public.inn_active(inn_id))', t);
  end loop;
  -- Oda ve fiyatları yalnızca işletme sahibi değiştirir (personel temizlik durumunu set_clean ile işaretler)
  foreach t in array array['rooms','seasons'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_inn_owner(inn_id) and public.inn_active(inn_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_inn_owner(inn_id) and public.inn_active(inn_id)) with check (public.is_inn_owner(inn_id) and public.inn_active(inn_id))', t);
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_inn_owner(inn_id) and public.inn_active(inn_id))', t);
  end loop;
end $$;
-- Misafiri kalıcı silmeyi (KVKK silme talebi) yalnızca işletme sahibi yapabilir; deneme bitse de yapabilir
create policy customers_del on public.customers for delete using (public.is_inn_owner(inn_id));

-- ===== Görünümler =====
-- Rezervasyonun hesabı: konaklama + ekstra − ödenen (iadeler düşülmüş)
create view public.reservation_totals with (security_invoker = true) as
select r.id as reservation_id, r.inn_id, r.customer_id, r.status,
  r.price + coalesce((select sum(c.amount) from charges c where c.reservation_id = r.id), 0) as total,
  coalesce((select sum(case when p.kind = 'iade' then -p.amount else p.amount end) from payments p where p.reservation_id = r.id), 0) as paid,
  coalesce((select sum(case p.kind when 'kapora' then p.amount when 'iade' then -p.amount else 0 end) from payments p where p.reservation_id = r.id), 0) as deposit_paid,
  (select count(*) from guests g where g.reservation_id = r.id)::int as guests,
  (select count(*) from guests g where g.reservation_id = r.id and g.kbs_in_at is not null)::int as reported
from reservations r;

-- Misafir özeti. Bakiye: içerideki ve çıkmış konaklamaların hesabı + yanan kapora − (ödenen − iade)
create view public.customer_stats with (security_invoker = true) as
select c.id as customer_id, c.inn_id, r.stays, r.nights, r.noshows, r.cancels, r.last_out, r.next_in,
  p.paid, r.billed as charged, r.billed - p.paid as balance
from customers c
cross join lateral (
  select count(*) filter (where x.status in ('iceride','cikti'))::int as stays,
    coalesce(sum(x.check_out - x.check_in) filter (where x.status in ('iceride','cikti')), 0)::int as nights,
    count(*) filter (where x.status = 'gelmedi')::int as noshows,
    count(*) filter (where x.status = 'iptal' and x.cancelled_by = 'misafir')::int as cancels,
    max(x.check_out) filter (where x.status = 'cikti') as last_out,
    min(x.check_in) filter (where x.status in ('talep','onayli')) as next_in,
    coalesce(sum(case when x.status in ('iceride','cikti') then t.total
      when x.status = 'gelmedi' or (x.status = 'iptal' and x.keep_deposit) then greatest(t.deposit_paid, 0) else 0 end), 0) as billed
  from reservations x join reservation_totals t on t.reservation_id = x.id where x.customer_id = c.id
) r
cross join lateral (
  select coalesce(sum(case when y.kind = 'iade' then -y.amount else y.amount end), 0) as paid from payments y where y.customer_id = c.id
) p;

-- ===== Fiyat =====
-- Bir odanın verilen tarihlerdeki toplam bedeli: hafta sonu fiyatı ve sezon yüzdesi gece gece hesaplanır
create or replace function public.stay_price(p_room uuid, p_in date, p_out date)
returns numeric language sql stable set search_path = public as $$
  select coalesce(sum(round((case when extract(isodow from d) in (5, 6) then coalesce(r.weekend_price, r.price) else r.price end) * (100 + coalesce(s.pct, 0)) / 100)), 0)
  from rooms r cross join generate_series(p_in::timestamp, p_out::timestamp - interval '1 day', interval '1 day') g(d)
  left join seasons s on s.inn_id = r.inn_id and d::date between s.starts and s.ends
  where r.id = p_room;
$$;
-- Bu tarihlerde en az kaç gece kalınmalı
create or replace function public.need_nights(p_inn uuid, p_in date, p_out date)
returns int language sql stable set search_path = public as $$
  select greatest((select min_nights from inns where id = p_inn),
    coalesce((select max(min_nights) from seasons where inn_id = p_inn and starts < p_out and ends >= p_in), 1))::int;
$$;

-- Panel: tarihler için odaların boşluğu ve fiyatı (RLS geçerli)
create or replace function public.room_quotes(p_inn uuid, p_in date, p_out date, p_except uuid default null)
returns table (room_id uuid, free boolean, price numeric) language sql stable security invoker set search_path = public as $$
  select r.id, not exists (select 1 from reservation_rooms b join reservations x on x.id = b.reservation_id where b.room_id = r.id and b.live and b.reservation_id is distinct from p_except
      and b.check_in < p_out and b.check_out > p_in and not (x.status = 'talep' and coalesce(x.hold_until < now(), false))),
    stay_price(r.id, p_in, p_out)
  from rooms r where r.inn_id = p_inn and p_out > p_in and p_out - p_in <= 365;
$$;

-- ===== Hesap fonksiyonları =====
create or replace function public.make_slug(p text)
returns text language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(translate(lower(translate(p, 'ÇĞIİÖŞÜ', 'cgiiosu')), 'çğıöşüâîû', 'cgiosuaiu'), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.create_inn(p_name text, p_kind text)
returns uuid language plpgsql security definer set search_path = public as $$
declare iid uuid; k text := coalesce(p_kind, 'pansiyon');
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if exists (select 1 from inn_users where user_id = auth.uid()) then raise exception 'Zaten bir tesisin var'; end if;
  insert into inns(name, owner_id, kind, slug, check_in_time, min_nights)
    values (trim(p_name), auth.uid(), k,
      left(coalesce(nullif(make_slug(p_name), ''), 'tesis'), 40) || '-' || substr(md5(gen_random_uuid()::text), 1, 4),
      case when k in ('bungalov', 'apart') then time '15:00' else time '14:00' end, case when k in ('bungalov', 'apart') then 2 else 1 end)
    returning id into iid;
  insert into inn_users(inn_id, user_id, role) values (iid, auth.uid(), 'owner');
  return iid;
end $$;

-- Ayarlar (plan alanlarını yalnızca yönetici değiştirir, burada kabul edilmez)
create or replace function public.update_inn(p_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_inn_owner(p_id) then raise exception 'Yetki yok'; end if;
  update inns set
    name = trim(p->>'name'), kind = p->>'kind', phone = nullif(trim(coalesce(p->>'phone', '')), ''), address = nullif(trim(coalesce(p->>'address', '')), ''),
    about = nullif(trim(coalesce(p->>'about', '')), ''), booking_enabled = (p->>'booking_enabled')::boolean, auto_confirm = (p->>'auto_confirm')::boolean,
    check_in_time = (p->>'check_in_time')::time, check_out_time = (p->>'check_out_time')::time,
    min_nights = (p->>'min_nights')::int, ahead_days = (p->>'ahead_days')::int, deposit_pct = (p->>'deposit_pct')::int, hold_hours = (p->>'hold_hours')::int,
    cancel_days = (p->>'cancel_days')::int, id_keep_days = (p->>'id_keep_days')::int,
    deposit_note = nullif(trim(coalesce(p->>'deposit_note', '')), ''), arrival_note = nullif(trim(coalesce(p->>'arrival_note', '')), '')
  where id = p_id;
end $$;

create or replace function public.set_clean(p_room uuid, p_clean boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update rooms set clean = p_clean where id = p_room and is_inn_user(inn_id) and inn_active(inn_id);
  return found;
end $$;

-- Rezervasyonu odalarıyla birlikte tek işlemde kaydeder (biri doluysa hiçbiri yazılmaz).
-- security invoker: RLS geçerlidir, kullanıcı yalnızca kendi tesisine yazabilir.
create or replace function public.save_reservation(p_id uuid, p_inn uuid, p_customer uuid, p_in date, p_out date, p_adults int, p_children int,
  p_rooms uuid[], p_price numeric, p_deposit numeric, p_arrival text, p_note text, p_status text, p_source text)
returns uuid language plpgsql security invoker set search_path = public as $$
declare rid uuid := p_id;
begin
  if coalesce(array_length(p_rooms, 1), 0) = 0 then raise exception 'Oda seçilmedi'; end if;
  -- Süresi dolmuş, kaporası gelmemiş talepler odayı boşaltır
  update reservations x set status = 'iptal', cancelled_by = 'sure' where x.inn_id = p_inn and x.status = 'talep' and x.hold_until < now() and x.id is distinct from p_id
    and exists (select 1 from reservation_rooms b where b.reservation_id = x.id and b.room_id = any(p_rooms) and b.check_in < p_out and b.check_out > p_in);
  if rid is null then
    insert into reservations(inn_id, customer_id, check_in, check_out, adults, children, price, deposit, arrival, note, status, source)
      values (p_inn, p_customer, p_in, p_out, p_adults, coalesce(p_children, 0), coalesce(p_price, 0), coalesce(p_deposit, 0),
        nullif(trim(coalesce(p_arrival, '')), ''), nullif(trim(coalesce(p_note, '')), ''), p_status, p_source)
      returning id into rid;
  else
    delete from reservation_rooms where reservation_id = rid; -- eski odası yeni tarihte dolu olabilir
    update reservations set check_in = p_in, check_out = p_out, adults = p_adults, children = coalesce(p_children, 0), price = coalesce(p_price, 0),
      deposit = coalesce(p_deposit, 0), arrival = nullif(trim(coalesce(p_arrival, '')), ''), note = nullif(trim(coalesce(p_note, '')), '')
      where id = rid and inn_id = p_inn;
    if not found then raise exception 'Rezervasyon bulunamadı'; end if;
  end if;
  insert into reservation_rooms(reservation_id, room_id, inn_id, check_in, check_out, live)
    select rid, x, p_inn, p_in, p_out, true from (select distinct unnest(p_rooms) x) q;
  return rid;
end $$;

-- Çıkış: kalan tutar ödeme yöntemiyle tahsil edilir; yöntem boşsa misafirin borcuna kalır. Erken çıkışta kalan geceler satışa açılır.
create or replace function public.check_out_reservation(p_id uuid, p_method text)
returns text language plpgsql security invoker set search_path = public as $$
declare r reservations; rest numeric; t date := tr_today();
begin
  select * into r from reservations where id = p_id for update;
  if not found then raise exception 'Rezervasyon bulunamadı'; end if;
  if r.status <> 'iceride' then return 'iceride_degil'; end if;
  select total - paid into rest from reservation_totals where reservation_id = p_id;
  update reservations set status = 'cikti', check_out = greatest(least(check_out, t), check_in + 1) where id = p_id;
  if rest > 0 and p_method is not null then
    insert into payments(inn_id, customer_id, reservation_id, kind, amount, method) values (r.inn_id, r.customer_id, p_id, 'odeme', rest, p_method);
  end if;
  return case when rest > 0 and p_method is null then 'borc' when rest < 0 then 'fazla' else 'ok' end;
end $$;

-- ===== Online rezervasyon (giriş yapmamış misafirler) =====

-- Bu tarihler online satışa uygun mu? null = uygun, yoksa nedeni
create or replace function public.date_problem(i public.inns, p_in date, p_out date)
returns text language sql stable security definer set search_path = public as $$
  select case when p_in is null or p_out is null or p_out <= p_in or p_in < tr_today() or p_out - p_in > 30 or p_out > tr_today() + i.ahead_days then 'tarih'
    when p_out - p_in < need_nights(i.id, p_in, p_out) then 'gece' end;
$$;

-- Online satılabilir boş odalar (iç fonksiyon)
create or replace function public.free_rooms(p_inn uuid, p_in date, p_out date)
returns table (id uuid, kind text, capacity smallint, info text, sort int, name text, price numeric) language sql stable security definer set search_path = public as $$
  select r.id, r.kind, r.capacity, r.info, r.sort, r.name, stay_price(r.id, p_in, p_out) from rooms r
  where r.inn_id = p_inn and r.active and r.online and r.price > 0
    and not exists (select 1 from reservation_rooms b join reservations x on x.id = b.reservation_id where b.room_id = r.id and b.live and b.check_in < p_out and b.check_out > p_in
      and not (x.status = 'talep' and coalesce(x.hold_until < now(), false)));
$$;

create or replace function public.public_inn(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', i.name, 'kind', i.kind, 'phone', i.phone, 'address', i.address, 'about', i.about, 'check_in_time', to_char(i.check_in_time, 'HH24:MI'),
    'check_out_time', to_char(i.check_out_time, 'HH24:MI'), 'min_nights', i.min_nights, 'ahead_days', i.ahead_days, 'deposit_pct', i.deposit_pct, 'hold_hours', i.hold_hours, 'cancel_days', i.cancel_days,
    'active', inn_active(i.id), 'today', tr_today(),
    'kinds', coalesce((select json_agg(json_build_object('kind', k.kind, 'capacity', k.capacity, 'info', k.info, 'from', k.f) order by k.s)
      from (select r.kind, r.capacity, min(r.info) info, min(r.price) f, min(r.sort) s from rooms r where r.inn_id = i.id and r.active and r.online and r.price > 0 group by r.kind, r.capacity) k), '[]'::json))
  from inns i where i.slug = p_slug and i.booking_enabled;
$$;

-- Boş oda türleri ve toplam fiyat: {"need": en az gece, "problem": neden, "rooms": [...]}. Hangi odada kimin kaldığı bilinmez.
create or replace function public.public_rooms(p_slug text, p_in date, p_out date, p_people int)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('problem', q.problem, 'need', case when p_out > p_in then need_nights(i.id, p_in, p_out) end,
    'rooms', case when q.problem is null then coalesce((select json_agg(json_build_object('kind', k.kind, 'capacity', k.capacity, 'info', k.info, 'price', k.price, 'left', k.n) order by k.price, k.capacity)
      from (select f.kind, f.capacity, f.price, min(f.info) info, count(*)::int n from free_rooms(i.id, p_in, p_out) f where f.capacity >= greatest(p_people, 1) group by f.kind, f.capacity, f.price) k), '[]'::json) else '[]'::json end)
  from inns i cross join lateral (select date_problem(i, p_in, p_out) problem) q
  where i.slug = p_slug and i.booking_enabled and inn_active(i.id);
$$;

-- Online rezervasyon: seçilen türden boş bir oda ayırır. p_price misafirin gördüğü fiyattır; değişmişse yeniden sorulur.
create or replace function public.request_booking(p_slug text, p_in date, p_out date, p_adults int, p_children int, p_kind text, p_price numeric,
  p_name text, p_phone text, p_arrival text, p_note text, p_consent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare i inns; k text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); pb text; cid uuid; dep numeric; room uuid; rid uuid; tok uuid; stat text;
  ppl int := coalesce(p_adults, 0) + coalesce(p_children, 0);
begin
  if not coalesce(p_consent, false) then return json_build_object('s', 'riza_yok'); end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(k) < 10 then return json_build_object('s', 'eksik'); end if;
  if coalesce(p_adults, 0) not between 1 and 30 or coalesce(p_children, 0) not between 0 and 30 then return json_build_object('s', 'kisi'); end if;
  select * into i from inns where slug = p_slug and booking_enabled;
  if not found or not inn_active(i.id) then return json_build_object('s', 'kapali'); end if;
  pb := date_problem(i, p_in, p_out);
  if pb is not null then return json_build_object('s', pb); end if;
  perform pg_advisory_xact_lock(hashtext(i.id::text)); -- aynı anda gelen iki istek aynı odayı alamasın
  -- Kötüye kullanım sınırı: bir telefonun en fazla 3 bekleyen online rezervasyonu; tesise günde en çok 100 online istek
  if (select count(*) from reservations x join customers c on c.id = x.customer_id where x.inn_id = i.id and c.phone_key = k and x.source = 'online'
        and (x.status = 'onayli' or (x.status = 'talep' and not coalesce(x.hold_until < now(), false))) and x.check_in >= tr_today()) >= 3
     or (select count(*) from reservations where inn_id = i.id and source = 'online' and created_at > now() - interval '24 hours') >= 100 then
    return json_build_object('s', 'limit');
  end if;
  select f.id into room from free_rooms(i.id, p_in, p_out) f where f.kind = p_kind and f.price = p_price and f.capacity >= ppl order by f.capacity, f.sort, f.name limit 1;
  if room is null then return json_build_object('s', case when exists (select 1 from free_rooms(i.id, p_in, p_out) f where f.kind = p_kind and f.capacity >= ppl) then 'fiyat' else 'dolu' end); end if;
  update reservations x set status = 'iptal', cancelled_by = 'sure' where x.inn_id = i.id and x.status = 'talep' and x.hold_until < now();

  select id into cid from customers where inn_id = i.id and phone_key = k;
  if found then
    update customers set consent_at = coalesce(consent_at, now()) where id = cid;
  else
    insert into customers(inn_id, name, phone, consent_at, source) values (i.id, left(trim(p_name), 100), left(trim(p_phone), 30), now(), 'online') returning id into cid;
  end if;
  dep := round(p_price * i.deposit_pct / 100);
  stat := case when i.auto_confirm and dep = 0 then 'onayli' else 'talep' end;
  insert into reservations(inn_id, customer_id, guest_name, check_in, check_out, adults, children, price, deposit, arrival, note, status, source, hold_until)
    values (i.id, cid, left(trim(p_name), 100), p_in, p_out, p_adults, coalesce(p_children, 0), p_price, dep, nullif(left(trim(coalesce(p_arrival, '')), 60), ''),
      nullif(left(trim(coalesce(p_note, '')), 300), ''), stat, 'online', case when dep > 0 then now() + make_interval(hours => i.hold_hours) end)
    returning id, token into rid, tok;
  insert into reservation_rooms(reservation_id, room_id, inn_id, check_in, check_out, live) values (rid, room, i.id, p_in, p_out, true);
  return json_build_object('s', 'ok', 'token', tok);
exception when exclusion_violation then
  return json_build_object('s', 'dolu'); -- iç blok geri alınır, yeni misafir kaydı da kalmaz
end $$;

-- Misafirin kendi rezervasyon sayfası (bağlantıyı bilen görür; ad, telefon, kimlik ve iç notlar dönmez)
create or replace function public.public_reservation(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('inn', i.name, 'kind', i.kind, 'phone', i.phone, 'address', i.address, 'slug', case when i.booking_enabled then i.slug end,
    'check_in', x.check_in, 'check_out', x.check_out, 'check_in_time', to_char(i.check_in_time, 'HH24:MI'), 'check_out_time', to_char(i.check_out_time, 'HH24:MI'),
    'adults', x.adults, 'children', x.children, 'status', case when x.status = 'talep' and x.hold_until < now() then 'sure' else x.status end, 'hold_until', x.hold_until,
    'rooms', (select json_agg(distinct r.kind) from reservation_rooms b join rooms r on r.id = b.room_id where b.reservation_id = x.id),
    'total', t.total, 'paid', t.paid, 'deposit', x.deposit, 'deposit_paid', greatest(t.deposit_paid, 0), 'deposit_note', i.deposit_note, 'cancel_days', i.cancel_days,
    'can_cancel', x.status in ('talep','onayli') and tr_today() <= x.check_in - i.cancel_days,
    'can_register', x.status = 'onayli' and x.check_out > tr_today() and inn_active(i.id), 'registered', t.guests,
    'arrival_note', case when x.status in ('onayli','iceride') then i.arrival_note end)
  from reservations x join inns i on i.id = x.inn_id join reservation_totals t on t.reservation_id = x.id
  where x.token = p_token and x.status <> 'kapali' and x.check_out > tr_today() - 30;
$$;

create or replace function public.cancel_booking(p_token uuid)
returns text language plpgsql security definer set search_path = public as $$
declare x reservations; d int;
begin
  select * into x from reservations where token = p_token for update;
  if not found or x.status not in ('talep','onayli') then return 'gecersiz'; end if;
  select cancel_days into d from inns where id = x.inn_id;
  if tr_today() > x.check_in - d then return 'gec'; end if;
  update reservations set status = 'iptal', cancelled_by = 'misafir' where id = x.id;
  return 'ok';
end $$;

-- Misafir, gelmeden önce konaklayacakların bilgisini kendisi yazar. Yazılan bilgi bu sayfada geri gösterilmez (yalnızca kişi sayısı).
create or replace function public.register_guest(p_token uuid, p_name text, p_nationality text, p_doc_kind text, p_doc_no text, p_birth date, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare x reservations; dk text := coalesce(p_doc_kind, 'tckn'); dn text := upper(regexp_replace(coalesce(p_doc_no, ''), '\s', '', 'g')); rm uuid;
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  select * into x from reservations where token = p_token for update;
  if not found or x.status <> 'onayli' or x.check_out <= tr_today() or not inn_active(x.inn_id) then return 'gecersiz'; end if;
  if (select count(*) from guests where reservation_id = x.id) >= x.adults + x.children then return 'dolu'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 or p_birth is null or p_birth > tr_today() or p_birth < '1900-01-02' or dk not in ('tckn','pasaport','diger') then return 'eksik'; end if;
  if dk = 'tckn' and not valid_tckn(dn) then return 'tckn'; end if;
  if char_length(dn) not between 3 and 30 then return 'eksik'; end if;
  if exists (select 1 from guests where reservation_id = x.id and doc_no = dn) then return 'var'; end if;
  select min(room_id::text)::uuid into rm from reservation_rooms where reservation_id = x.id having count(*) = 1;
  insert into guests(inn_id, reservation_id, room_id, name, nationality, doc_kind, doc_no, birth_date, source)
    values (x.inn_id, x.id, rm, left(trim(p_name), 100), left(coalesce(nullif(trim(coalesce(p_nationality, '')), ''), 'Türkiye'), 60), dk, dn, p_birth, 'online');
  return 'ok';
end $$;

-- ===== Yetkiler =====
-- Supabase yeni fonksiyonları herkese açar: önce hepsini kapat, sonra yalnızca gerekenleri aç
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_inn_user(uuid), public.is_inn_owner(uuid), public.inn_active(uuid), public.tr_today(),
  public.create_inn(text, text), public.update_inn(uuid, jsonb), public.set_clean(uuid, boolean), public.stay_price(uuid, date, date), public.need_nights(uuid, date, date),
  public.room_quotes(uuid, date, date, uuid), public.check_out_reservation(uuid, text),
  public.save_reservation(uuid, uuid, uuid, date, date, int, int, uuid[], numeric, numeric, text, text, text, text) to authenticated;
grant execute on function public.public_inn(text), public.public_rooms(text, date, date, int), public.public_reservation(uuid), public.cancel_booking(uuid),
  public.register_guest(uuid, text, text, text, text, date, boolean),
  public.request_booking(text, date, date, int, int, text, numeric, text, text, text, text, boolean) to anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
