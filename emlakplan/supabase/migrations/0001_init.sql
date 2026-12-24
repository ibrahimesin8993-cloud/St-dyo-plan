-- EmlakPlan: emlak ofisleri için çok kiracılı portföy / talep / eşleştirme / gösterim / hizmet bedeli şeması
-- Supabase SQL Editor'de bir kez çalıştırın (ya da derlemede scripts/migrate.mjs otomatik kurar).
-- Özel nitelikli kişisel veri tutulmaz. T.C. kimlik numarası da tutulmaz (gösterme belgesine elle yazılır).

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

-- ===== Metin yardımcıları =====
-- Türkçe karakterleri sadeleştirip adres kısaltması (slug) üretir
create or replace function public.make_slug(p text)
returns text language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(
    lower(translate(p, 'ÇĞIİÖŞÜÂÎÛçğıöşüâîû', 'cgiiosuaiucgiosuaiu')), '[^a-z0-9]+', '-', 'g'));
$$;
-- "Moda Mah." ile "moda" aynı bölge sayılır
create or replace function public.area_key(p text)
returns text language sql immutable set search_path = public as $$
  select regexp_replace(public.make_slug(coalesce(p, '')), '-(mah|mh|mahallesi)$', '');
$$;

-- Emlak ofisleri (kiracılar)
create table public.offices (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique,
  phone text,
  city text,
  license_no text check (char_length(license_no) <= 30),            -- taşınmaz ticareti yetki belgesi no (ilanlarda zorunlu)
  booking_enabled boolean not null default true,                    -- online portföy sayfası açık mı
  sale_fee_pct numeric(4,2) not null default 4 check (sale_fee_pct between 0 and 4),   -- satışta toplam hizmet bedeli (KDV hariç, %)
  rent_fee_months numeric(3,2) not null default 1 check (rent_fee_months between 0 and 1), -- kiralamada toplam hizmet bedeli (kira katı)
  listing_seq int not null default 100,                             -- portföy numarası sayacı
  plan text not null default 'trial' check (plan in ('trial','tek','pro','kurum','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Danışmanlar
create table public.agents (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  phone text check (char_length(phone) <= 30),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (office_id, id)
);
-- Danışman payı (hizmet bedelinin yüzdesi): yalnızca yönetim görür, danışmanlar birbirininkini göremez
create table public.agent_rates (
  agent_id uuid primary key,
  office_id uuid not null references public.offices(id) on delete cascade,
  rate numeric(5,2) not null default 0 check (rate between 0 and 100),
  foreign key (office_id, agent_id) references public.agents(office_id, id) on delete cascade
);

-- Kullanıcılar: owner (ofis sahibi / broker), staff (ofis yöneticisi / asistan), agent (danışman: yalnızca kendi müşterileri)
create table public.office_users (
  office_id uuid not null references public.offices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff','agent')),
  agent_id uuid,
  primary key (office_id, user_id),
  constraint agent_needs_row check (role <> 'agent' or agent_id is not null),
  foreign key (office_id, agent_id) references public.agents(office_id, id)
);

-- Müşteriler: mal sahibi, alıcı ya da kiracı adayı (aynı kişi hepsi olabilir)
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  agent_id uuid,                                 -- sorumlu danışman (boşsa yalnızca yönetim görür)
  name text not null check (char_length(name) between 2 and 100),
  phone text check (char_length(phone) <= 30),
  phone_key text generated always as (nullif(right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10), '')) stored,
  email text check (char_length(email) <= 120),
  consent_at timestamptz,                        -- aydınlatıldı + telefon/WhatsApp iletişim izni
  source text not null default 'panel' check (source in ('panel','online')),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  unique (office_id, id),
  foreign key (office_id, agent_id) references public.agents(office_id, id)
);
-- Aynı telefon ofiste iki kez kaydedilemez (iki danışman aynı müşteriyi sahiplenmesin)
create unique index customers_phone_once on public.customers (office_id, phone_key) where (char_length(phone_key) = 10);
create index on public.customers (office_id, created_at desc);

-- Müşterinin kişisel sayfası (/t/<token>)
create table public.customer_links (
  customer_id uuid primary key,
  office_id uuid not null references public.offices(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  foreign key (office_id, customer_id) references public.customers(office_id, id) on delete cascade
);

-- Portföy. Bütün danışmanlar görür; mal sahibi, açık adres ve alt fiyat listing_private'ta.
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  no int not null default 0,                     -- ofis içi portföy no (tetikleyici verir)
  agent_id uuid,
  kind text not null check (kind in ('satilik','kiralik')),
  type text not null check (type in ('daire','villa','isyeri','arsa','bina')),
  title text not null check (char_length(title) between 3 and 120),
  city text not null check (char_length(city) between 2 and 60),
  district text not null check (char_length(district) between 2 and 60),
  neighborhood text check (char_length(neighborhood) <= 80),
  block_no text check (char_length(block_no) <= 20),   -- ada
  parcel_no text check (char_length(parcel_no) <= 20), -- parsel
  rooms text check (char_length(rooms) <= 10),
  m2 int check (m2 between 1 and 10000000),
  floor text check (char_length(floor) <= 20),
  building_age int check (building_age between 0 and 300),
  dues numeric(12,2) check (dues >= 0),          -- aylık aidat
  price numeric(14,2) not null check (price > 0),
  prev_price numeric(14,2),
  price_changed_at timestamptz,
  description text check (char_length(description) <= 3000),
  link text check (link ~ '^https?://' and char_length(link) <= 500), -- ilan / fotoğraf bağlantısı
  status text not null default 'aktif' check (status in ('aktif','kapora','kapandi','pasif')),
  auth_end date,                                 -- yetkilendirme sözleşmesi / e-Devlet (EİDS) yetkisinin bitişi
  online boolean not null default true,
  created_at timestamptz not null default now(),
  unique (office_id, id),
  unique (office_id, no),
  foreign key (office_id, agent_id) references public.agents(office_id, id)
);
create index on public.listings (office_id, status);

create table public.listing_private (
  listing_id uuid primary key,
  office_id uuid not null references public.offices(id) on delete cascade,
  owner_id uuid,                                 -- mal sahibi
  address text check (char_length(address) <= 300),
  min_price numeric(14,2) check (min_price >= 0), -- mal sahibinin ineceği en düşük fiyat
  note text check (char_length(note) <= 1000),
  foreign key (office_id, listing_id) references public.listings(office_id, id) on delete cascade,
  foreign key (office_id, owner_id) references public.customers(office_id, id) on delete set null (owner_id)
);
create index on public.listing_private (owner_id);

-- Müşteri talepleri
create table public.demands (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  customer_id uuid not null,
  kind text not null check (kind in ('satilik','kiralik')),
  type text check (type in ('daire','villa','isyeri','arsa','bina')), -- boş: fark etmez
  areas text[] not null default '{}' check (cardinality(areas) <= 20), -- ilçe ya da mahalle; boş: her yer
  rooms text[] not null default '{}' check (cardinality(rooms) <= 12),
  min_price numeric(14,2) check (min_price >= 0),
  max_price numeric(14,2) check (max_price > 0),
  min_m2 int check (min_m2 > 0),
  note text check (char_length(note) <= 500),
  status text not null default 'aktif' check (status in ('aktif','bulundu','vazgecti')),
  source text not null default 'panel' check (source in ('panel','online')),
  created_at timestamptz not null default now(),
  unique (office_id, id),
  constraint price_range check (min_price is null or max_price is null or min_price <= max_price),
  foreign key (office_id, customer_id) references public.customers(office_id, id) on delete cascade
);
create index on public.demands (office_id, status);
create index on public.demands (customer_id);

-- Müşteriye gönderilen portföyler ve cevabı
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  customer_id uuid not null,
  listing_id uuid not null,
  status text not null default 'gonderildi' check (status in ('gonderildi','istiyor','ilgilenmedi')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  unique (customer_id, listing_id),
  foreign key (office_id, customer_id) references public.customers(office_id, id) on delete cascade,
  foreign key (office_id, listing_id) references public.listings(office_id, id) on delete cascade
);
create index on public.offers (listing_id);

-- Gösterim (yer gösterme) randevuları
create table public.viewings (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  listing_id uuid not null,
  customer_id uuid not null,
  agent_id uuid,
  starts_at timestamptz not null,
  minutes int not null default 45 check (minutes between 10 and 240),
  ends_at timestamptz not null default now(),    -- tetikleyici hesaplar
  status text not null default 'planli' check (status in ('talep','planli','yapildi','gelmedi','iptal')),
  interest text check (interest in ('begendi','dusunuyor','begenmedi')),
  feedback text check (char_length(feedback) <= 500),
  signed_at timestamptz,                         -- taşınmaz gösterme belgesi imzalandı
  source text not null default 'panel' check (source in ('panel','online')),
  created_at timestamptz not null default now(),
  foreign key (office_id, listing_id) references public.listings(office_id, id) on delete cascade,
  foreign key (office_id, customer_id) references public.customers(office_id, id) on delete cascade,
  foreign key (office_id, agent_id) references public.agents(office_id, id),
  -- Aynı danışman aynı anda iki yerde olamaz; aynı taşınmaz aynı anda iki müşteriye gösterilmez
  constraint agent_busy exclude using gist (agent_id extensions.gist_uuid_ops with =, tstzrange(starts_at, ends_at) with &&) where (status = 'planli'),
  constraint listing_busy exclude using gist (listing_id extensions.gist_uuid_ops with =, tstzrange(starts_at, ends_at) with &&) where (status = 'planli')
);
create index on public.viewings (office_id, starts_at);
create index on public.viewings (customer_id);
create index on public.viewings (listing_id);

-- Kapanan işlemler (satış / kiralama). Hizmet bedelleri KDV hariçtir.
create table public.deals (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  listing_id uuid not null,
  customer_id uuid,                              -- alıcı / kiracı
  owner_id uuid,                                 -- mal sahibi
  agent_id uuid,
  kind text not null check (kind in ('satilik','kiralik')),
  price numeric(14,2) not null check (price > 0),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  fee_owner numeric(14,2) not null default 0 check (fee_owner >= 0),
  fee_buyer numeric(14,2) not null default 0 check (fee_buyer >= 0),
  vat_rate numeric(4,2) not null default 20 check (vat_rate between 0 and 50),
  agent_rate numeric(5,2) not null default 0 check (agent_rate between 0 and 100),
  created_at timestamptz not null default now(),
  unique (office_id, id),
  -- Taşınmaz Ticareti Hakkında Yönetmelik m.20: satışta toplam en çok %4, kiralamada en çok bir aylık kira (KDV hariç)
  constraint fee_cap check (fee_owner + fee_buyer <= case kind when 'satilik' then price * 0.04 else price end),
  foreign key (office_id, listing_id) references public.listings(office_id, id), -- işlemi olan portföy silinemez (mali kayıt)
  foreign key (office_id, customer_id) references public.customers(office_id, id) on delete set null (customer_id),
  foreign key (office_id, owner_id) references public.customers(office_id, id) on delete set null (owner_id),
  foreign key (office_id, agent_id) references public.agents(office_id, id)
);
create index on public.deals (office_id, date);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices(id) on delete cascade,
  deal_id uuid not null,
  side text not null check (side in ('sahip','alici')),
  amount numeric(14,2) not null check (amount > 0),
  method text not null default 'Havale' check (method in ('Kart','Nakit','Havale')),
  date date not null default (now() at time zone 'Europe/Istanbul')::date,
  created_at timestamptz not null default now(),
  foreign key (office_id, deal_id) references public.deals(office_id, id) on delete cascade
);
create index on public.payments (deal_id);
create index on public.payments (office_id, date);

-- ===== Yetki yardımcıları =====
create or replace function public.is_office_user(oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from office_users where office_id = oid and user_id = auth.uid());
$$;
create or replace function public.is_office_admin(oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from office_users where office_id = oid and user_id = auth.uid() and role in ('owner','staff'));
$$;
create or replace function public.is_office_owner(oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from office_users where office_id = oid and user_id = auth.uid() and role = 'owner');
$$;
-- Yönetim her kaydı, danışman yalnızca kendi adına olan kaydı yönetir (agent_id boşsa yalnızca yönetim)
create or replace function public.manages(oid uuid, aid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from office_users where office_id = oid and user_id = auth.uid()
    and (role in ('owner','staff') or agent_id = aid));
$$;
create or replace function public.manages_customer(oid uuid, cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.manages(oid, (select agent_id from customers where id = cid and office_id = oid));
$$;
create or replace function public.manages_listing(oid uuid, lid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.manages(oid, (select agent_id from listings where id = lid and office_id = oid));
$$;
-- Danışman, başkasının müşterisini yalnızca kendisine gösterim atanmışsa ya da kendi portföyünün sahibiyse görür
create or replace function public.shows_to(oid uuid, cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from viewings v join office_users u on u.office_id = v.office_id and u.agent_id = v.agent_id
    where v.office_id = oid and v.customer_id = cid and u.user_id = auth.uid() and v.status in ('talep','planli'))
  or exists (select 1 from listing_private p join listings l on l.id = p.listing_id join office_users u on u.office_id = l.office_id and u.agent_id = l.agent_id
    where p.office_id = oid and p.owner_id = cid and u.user_id = auth.uid());
$$;
-- Abonelik ya da deneme süresi devam ediyor mu? (paid_until boşsa false döner, null değil)
create or replace function public.office_active(oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(paid_until > now(), false) or (plan = 'trial' and trial_ends_at > now()) from offices where id = oid), false);
$$;

-- ===== Kurallar =====
-- Portföy numarası ofis içinde sırayla verilir ve değişmez; fiyat değişince eski fiyat saklanır
create or replace function public.listing_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update offices set listing_seq = listing_seq + 1 where id = new.office_id returning listing_seq into new.no;
    new.prev_price := null; new.price_changed_at := null;
  else
    new.no := old.no;
    if new.price <> old.price then new.prev_price := old.price; new.price_changed_at := now(); end if;
  end if;
  return new;
end $$;
create trigger listings_rules before insert or update on public.listings for each row execute function public.listing_rules();

create or replace function public.make_listing_rows()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into listing_private(listing_id, office_id) values (new.id, new.office_id);
  return new;
end $$;
create trigger listings_rows after insert on public.listings for each row execute function public.make_listing_rows();

create or replace function public.make_customer_rows()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into customer_links(customer_id, office_id) values (new.id, new.office_id);
  return new;
end $$;
create trigger customers_rows after insert on public.customers for each row execute function public.make_customer_rows();

create or replace function public.make_agent_rows()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into agent_rates(agent_id, office_id) values (new.id, new.office_id);
  return new;
end $$;
create trigger agents_rows after insert on public.agents for each row execute function public.make_agent_rows();

-- Gösterim: bitiş saati hesaplanır; olmamış gösterim "yapıldı" sayılmaz; kapanmış portföye yeni gösterim yazılmaz
create or replace function public.viewing_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.ends_at := new.starts_at + make_interval(mins => new.minutes);
  if new.status in ('yapildi','gelmedi') and new.starts_at > now() then
    raise exception 'henuz_olmadi' using errcode = 'EM002';
  end if;
  if new.status = 'planli' and (tg_op = 'INSERT' or old.status <> 'planli' or old.listing_id <> new.listing_id)
    and exists (select 1 from listings where id = new.listing_id and status in ('kapandi','pasif')) then
    raise exception 'portfoy_kapali' using errcode = 'EM003';
  end if;
  if new.status <> 'yapildi' then new.interest := null; end if;
  return new;
end $$;
create trigger viewings_rules before insert or update on public.viewings for each row execute function public.viewing_rules();

-- İşlem kapanınca portföy kapanır, alıcının aynı türdeki talebi "bulundu" olur. İşlem silinirse portföy yeniden açılır.
create or replace function public.deal_rules()
returns trigger language plpgsql security definer set search_path = public as $$
declare l listings;
begin
  if tg_op = 'DELETE' then
    update listings set status = 'aktif' where id = old.listing_id and status = 'kapandi';
    return old;
  end if;
  select * into l from listings where id = new.listing_id and office_id = new.office_id for update;
  if not found or l.status = 'kapandi' then raise exception 'portfoy_kapali' using errcode = 'EM003'; end if;
  new.kind := l.kind;
  new.owner_id := (select owner_id from listing_private where listing_id = l.id);
  if new.owner_id is not null and new.owner_id = new.customer_id then raise exception 'ayni_kisi' using errcode = 'EM004'; end if;
  update listings set status = 'kapandi' where id = l.id;
  update demands set status = 'bulundu' where customer_id = new.customer_id and kind = l.kind and status = 'aktif';
  return new;
end $$;
create trigger deals_rules before insert on public.deals for each row execute function public.deal_rules();
create trigger deals_undo after delete on public.deals for each row execute function public.deal_rules();

-- ===== Satır düzeyinde güvenlik =====
-- Yazma için ayrıca abonelik aktif olmalı (deneme bitince veritabanı da salt okunur).
do $$
declare t text;
begin
  foreach t in array array['offices','office_users','agents','agent_rates','customers','customer_links','listings','listing_private',
      'demands','offers','viewings','deals','payments'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  -- Yalnızca yönetim (owner, staff): danışman payları, işlemler, ödemeler
  foreach t in array array['agent_rates','deals','payments'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.is_office_admin(office_id))', t);
  end loop;
  foreach t in array array['agents','agent_rates','deals','payments'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.is_office_admin(office_id) and public.office_active(office_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.is_office_admin(office_id) and public.office_active(office_id)) with check (public.is_office_admin(office_id) and public.office_active(office_id))', t);
  end loop;
  foreach t in array array['deals','payments'] loop
    execute format('create policy %1$s_del on public.%1$s for delete using (public.is_office_admin(office_id) and public.office_active(office_id))', t);
  end loop;
  -- Kaydın kendisinde sorumlu danışman var
  foreach t in array array['customers','listings','viewings'] loop
    execute format('create policy %1$s_upd on public.%1$s for update using (public.manages(office_id, agent_id) and public.office_active(office_id)) with check (public.manages(office_id, agent_id) and public.office_active(office_id))', t);
  end loop;
  foreach t in array array['customers','listings'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.manages(office_id, agent_id) and public.office_active(office_id))', t);
  end loop;
  -- Müşteriye bağlı kayıtlar: müşterinin sorumlusu yönetir
  foreach t in array array['customer_links','demands','offers'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.manages_customer(office_id, customer_id))', t);
    execute format('create policy %1$s_upd on public.%1$s for update using (public.manages_customer(office_id, customer_id) and public.office_active(office_id)) with check (public.manages_customer(office_id, customer_id) and public.office_active(office_id))', t);
  end loop;
  foreach t in array array['demands','offers'] loop
    execute format('create policy %1$s_ins on public.%1$s for insert with check (public.manages_customer(office_id, customer_id) and public.office_active(office_id))', t);
  end loop;
end $$;
create policy offices_read on public.offices for select using (public.is_office_user(id));
create policy ou_read on public.office_users for select using (user_id = auth.uid() or public.is_office_admin(office_id));
create policy agents_read on public.agents for select using (public.is_office_user(office_id));
create policy listings_read on public.listings for select using (public.is_office_user(office_id));
create policy customers_read on public.customers for select using (public.manages(office_id, agent_id) or public.shows_to(office_id, id));
-- Mal sahibi, açık adres, alt fiyat: yönetim ve portföyün danışmanı
create policy lp_read on public.listing_private for select using (public.manages_listing(office_id, listing_id));
create policy lp_upd on public.listing_private for update using (public.manages_listing(office_id, listing_id) and public.office_active(office_id))
  with check (public.manages_listing(office_id, listing_id) and public.office_active(office_id));
-- Portföyün danışmanı, evine yapılan bütün gösterimleri görür (müşteri başkasınınsa adını göremez)
create policy viewings_read on public.viewings for select using (public.manages(office_id, agent_id) or public.manages_customer(office_id, customer_id)
  or public.manages_listing(office_id, listing_id));
-- Danışman yalnızca kendi müşterisini, kendi adına gösterime götürür
create policy viewings_ins on public.viewings for insert with check (public.manages(office_id, agent_id)
  and public.manages_customer(office_id, customer_id) and public.office_active(office_id));
-- Kalıcı silme (KVKK) yalnızca ofis sahibinde; deneme bitmiş olsa da çalışır
create policy customers_del on public.customers for delete using (public.is_office_owner(office_id));
create policy listings_del on public.listings for delete using (public.is_office_owner(office_id));

-- ===== Görünümler (security_invoker: RLS geçerlidir) =====
-- Talep ↔ portföy eşleşmesi. Bütçenin %10 üstü ve istenen m²'nin %10 altı "yakın" sayılır.
create view public.matches with (security_invoker = true) as
select d.office_id, d.id as demand_id, d.customer_id, c.name as customer_name, c.phone as customer_phone, c.agent_id as customer_agent_id,
  d.created_at as demand_at, l.id as listing_id, l.no, l.title, l.kind, l.type, l.district, l.neighborhood, l.rooms, l.m2, l.price, l.prev_price, l.price_changed_at,
  l.created_at as listing_at,
  case when d.max_price is not null and l.price > d.max_price then ceil((l.price / d.max_price - 1) * 100)::int else 0 end as over_pct,
  coalesce(l.m2 < d.min_m2, false) as small,
  o.id as offer_id, o.status as offer_status
from demands d
join customers c on c.id = d.customer_id
join listings l on l.office_id = d.office_id and l.kind = d.kind and l.status = 'aktif'
left join offers o on o.customer_id = d.customer_id and o.listing_id = l.id
where d.status = 'aktif'
  and (d.type is null or d.type = l.type)
  and (d.max_price is null or l.price <= d.max_price * 1.10)
  and (d.min_price is null or l.price >= d.min_price)
  and (d.min_m2 is null or l.m2 >= d.min_m2 * 0.9)
  and (cardinality(d.rooms) = 0 or l.type not in ('daire','villa') or l.rooms = any (d.rooms))
  and (cardinality(d.areas) = 0 or exists (select 1 from unnest(d.areas) a
    where public.area_key(a) in (public.area_key(l.district), public.area_key(l.neighborhood), public.area_key(l.city))))
  and not exists (select 1 from listing_private p where p.listing_id = l.id and p.owner_id = d.customer_id);

-- İşlem başına alacak: iki tarafın KDV dahil borcu ve ödediği
create view public.deal_summary with (security_invoker = true) as
select d.*, l.no, l.title, b.name as buyer_name, b.phone as buyer_phone, o.name as owner_name, o.phone as owner_phone, a.name as agent_name,
  d.fee_owner + d.fee_buyer as fee,
  round((d.fee_owner + d.fee_buyer) * d.agent_rate / 100, 2) as agent_share,
  round(d.fee_owner * (1 + d.vat_rate / 100), 2) as owner_due, round(d.fee_buyer * (1 + d.vat_rate / 100), 2) as buyer_due,
  p.owner_paid, p.buyer_paid
from deals d
join listings l on l.id = d.listing_id
left join customers b on b.id = d.customer_id
left join customers o on o.id = d.owner_id
left join agents a on a.id = d.agent_id
cross join lateral (select coalesce(sum(amount) filter (where side = 'sahip'), 0) as owner_paid,
  coalesce(sum(amount) filter (where side = 'alici'), 0) as buyer_paid from payments where deal_id = d.id) p;

-- ===== Kurulum ve ayarlar =====
create or replace function public.create_office(p_name text, p_city text, p_phone text, p_license text, p_agent text)
returns uuid language plpgsql security definer set search_path = public as $$
declare oid uuid; aid uuid; s text;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text)); -- çift tıklama iki ofis açmasın
  if exists (select 1 from office_users where user_id = auth.uid()) then raise exception 'Zaten bir ofise bağlısın'; end if;
  s := left(coalesce(nullif(make_slug(p_name), ''), 'ofis'), 40) || '-' || substr(md5(random()::text), 1, 4);
  insert into offices(name, owner_id, slug, city, phone, license_no)
    values (trim(p_name), auth.uid(), s, nullif(left(trim(coalesce(p_city, '')), 60), ''), nullif(left(trim(coalesce(p_phone, '')), 30), ''),
      nullif(left(trim(coalesce(p_license, '')), 30), ''))
    returning id into oid;
  insert into agents(office_id, name, phone) values (oid, left(trim(p_agent), 80), nullif(left(trim(coalesce(p_phone, '')), 30), '')) returning id into aid;
  insert into office_users(office_id, user_id, role, agent_id) values (oid, auth.uid(), 'owner', aid);
  return oid;
end $$;

-- Plan alanlarını yalnızca sunucu tarafı / yönetici değiştirir
create or replace function public.update_office(p_id uuid, p_name text, p_city text, p_phone text, p_license text,
  p_sale_pct numeric, p_rent_months numeric, p_booking boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update offices set name = trim(p_name), city = nullif(left(trim(coalesce(p_city, '')), 60), ''),
    phone = nullif(left(trim(coalesce(p_phone, '')), 30), ''), license_no = nullif(left(trim(coalesce(p_license, '')), 30), ''),
    sale_fee_pct = p_sale_pct, rent_fee_months = p_rent_months, booking_enabled = p_booking
  where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'Yetki yok'; end if;
end $$;

-- ===== Giriş yapmadan kullanılan sayfalar =====

-- Portföy herkese açık sayfada görünür mü? Yetkisi olmayan ya da süresi dolan portföy ilan edilemez.
create or replace function public.is_public_listing(l public.listings)
returns boolean language sql stable set search_path = public as $$
  select l.online and l.status = 'aktif' and l.auth_end is not null and l.auth_end >= (now() at time zone 'Europe/Istanbul')::date;
$$;

-- Ofisin açık portföyü. Mal sahibi, açık adres, alt fiyat ve yetki bitişi dönmez.
create or replace function public.public_office(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', o.name, 'phone', o.phone, 'city', o.city, 'license_no', o.license_no, 'active', office_active(o.id),
    'listings', case when office_active(o.id) then coalesce((select json_agg(json_build_object('no', l.no, 'kind', l.kind, 'type', l.type, 'title', l.title,
        'city', l.city, 'district', l.district, 'neighborhood', l.neighborhood, 'block_no', l.block_no, 'parcel_no', l.parcel_no,
        'rooms', l.rooms, 'm2', l.m2, 'floor', l.floor, 'building_age', l.building_age, 'dues', l.dues, 'price', l.price,
        'old_price', case when l.prev_price > l.price and l.price_changed_at > now() - interval '30 days' then l.prev_price end,
        'description', l.description, 'link', l.link, 'agent', a.name) order by l.created_at desc)
      from (select * from listings x where x.office_id = o.id and is_public_listing(x) order by x.created_at desc limit 300) l
      left join agents a on a.id = l.agent_id), '[]'::json) else '[]'::json end)
  from offices o where o.slug = p_slug and o.booking_enabled;
$$;

-- Telefona göre müşteriyi bulur ya da açar (yalnızca aşağıdaki iki fonksiyon kullanır)
create or replace function public.online_customer(p_office uuid, p_agent uuid, p_name text, p_phone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; k text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10);
begin
  select id into cid from customers where office_id = p_office and phone_key = k;
  if found then
    update customers set consent_at = coalesce(consent_at, now()) where id = cid;
  else
    insert into customers(office_id, agent_id, name, phone, consent_at, source)
      values (p_office, p_agent, left(trim(p_name), 100), left(trim(p_phone), 30), now(), 'online') returning id into cid;
  end if;
  return cid;
end $$;

-- Ortak kontroller: null dönerse devam edilir
create or replace function public.online_check(p_office uuid, p_name text, p_phone text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare k text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10); -- 05xx / +905xx aynı sayılır
begin
  if not coalesce(p_consent, false) then return 'riza_yok'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 or char_length(k) < 10 then return 'eksik'; end if;
  perform pg_advisory_xact_lock(hashtext(p_office::text)); -- eşzamanlı istekler sınırı aşamasın
  -- Kötüye kullanım sınırı: 24 saatte aynı telefondan 5, bütün ofise 200 online istek
  if (select count(*) from viewings v join customers c on c.id = v.customer_id where v.office_id = p_office and v.source = 'online' and v.created_at > now() - interval '24 hours' and c.phone_key = k)
   + (select count(*) from demands d join customers c on c.id = d.customer_id where d.office_id = p_office and d.source = 'online' and d.created_at > now() - interval '24 hours' and c.phone_key = k) >= 5
  or (select count(*) from viewings where office_id = p_office and source = 'online' and created_at > now() - interval '24 hours')
   + (select count(*) from demands where office_id = p_office and source = 'online' and created_at > now() - interval '24 hours') >= 200 then
    return 'limit';
  end if;
  return null;
end $$;

-- Online gösterim isteği: "talep" olarak düşer, ofis onaylayınca kesinleşir
create or replace function public.request_viewing(p_slug text, p_no int, p_name text, p_phone text, p_date date, p_time time, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare o offices; l listings; c customers; cid uuid; r text; ts timestamptz;
begin
  select * into o from offices where slug = p_slug and booking_enabled;
  if not found or not office_active(o.id) then return 'kapali'; end if;
  select * into l from listings x where x.office_id = o.id and x.no = p_no and is_public_listing(x);
  if not found then return 'yok'; end if;
  ts := (p_date + p_time) at time zone 'Europe/Istanbul';
  if ts is null then return 'eksik'; end if;
  if ts < now() + interval '1 hour' or ts > now() + interval '30 days' or p_time < '08:00' or p_time > '21:00' then return 'zaman'; end if;
  r := online_check(o.id, p_name, p_phone, p_consent);
  if r is not null then return r; end if;
  cid := online_customer(o.id, l.agent_id, p_name, p_phone);
  select * into c from customers where id = cid;
  if exists (select 1 from viewings where customer_id = c.id and listing_id = l.id and status in ('talep','planli') and ends_at > now()) then return 'zaten'; end if;
  insert into viewings(office_id, listing_id, customer_id, agent_id, starts_at, status, source)
    values (o.id, l.id, c.id, coalesce(c.agent_id, l.agent_id), ts, 'talep', 'online');
  return 'ok';
end $$;

-- Online talep: "böyle bir ev arıyorum"
create or replace function public.request_demand(p_slug text, p_name text, p_phone text, p_kind text, p_type text, p_areas text[], p_rooms text[],
  p_max numeric, p_note text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare o offices; cid uuid; r text; ar text[];
begin
  select * into o from offices where slug = p_slug and booking_enabled;
  if not found or not office_active(o.id) then return 'kapali'; end if;
  if p_kind is null or p_kind not in ('satilik','kiralik') or (p_type is not null and p_type not in ('daire','villa','isyeri','arsa','bina'))
    or p_max is null or p_max <= 0 or p_max >= 1e12 then return 'eksik'; end if;
  r := online_check(o.id, p_name, p_phone, p_consent);
  if r is not null then return r; end if;
  cid := online_customer(o.id, null, p_name, p_phone);
  if exists (select 1 from demands where customer_id = cid and status = 'aktif' and source = 'online' and kind = p_kind and max_price = p_max) then return 'zaten'; end if;
  select coalesce(array_agg(left(trim(x), 60)), '{}') into ar from (select x from unnest(p_areas) x where trim(x) <> '' limit 10) q;
  insert into demands(office_id, customer_id, kind, type, areas, rooms, max_price, note, source)
    values (o.id, cid, p_kind, p_type, ar,
      coalesce((select array_agg(left(x, 10)) from (select x from unnest(p_rooms) x where trim(x) <> '' limit 12) q), '{}'),
      p_max, nullif(left(trim(coalesce(p_note, '')), 500), ''), 'online');
  return 'ok';
end $$;

-- Müşterinin kendi sayfası: tahmin edilemez bağlantı ile. Kendisine gönderilen portföyler, randevuları ve (mal sahibiyse) taşınmazının gösterim özeti.
-- Başka müşterinin adı, açık adres ve alt fiyat dönmez.
create or replace function public.public_customer(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', c.name, 'office', o.name, 'office_phone', o.phone, 'license_no', o.license_no,
    'agent', a.name, 'agent_phone', a.phone,
    'viewings', coalesce((select json_agg(json_build_object('starts_at', v.starts_at, 'status', v.status, 'title', l.title, 'district', l.district,
        'neighborhood', l.neighborhood, 'agent', va.name) order by v.starts_at)
      from viewings v join listings l on l.id = v.listing_id left join agents va on va.id = v.agent_id
      where v.customer_id = c.id and v.status in ('talep','planli') and v.ends_at > now()), '[]'::json),
    'offers', coalesce((select json_agg(json_build_object('id', f.id, 'status', f.status, 'no', l.no, 'title', l.title, 'kind', l.kind, 'type', l.type,
        'city', l.city, 'district', l.district, 'neighborhood', l.neighborhood, 'rooms', l.rooms, 'm2', l.m2, 'price', l.price, 'link', l.link,
        'open', l.status = 'aktif') order by f.created_at desc)
      from (select * from offers where customer_id = c.id order by created_at desc limit 30) f join listings l on l.id = f.listing_id), '[]'::json),
    'owned', coalesce((select json_agg(json_build_object('no', l.no, 'title', l.title, 'kind', l.kind, 'price', l.price, 'status', l.status, 'auth_end', l.auth_end,
        'sent', (select count(*) from offers f where f.listing_id = l.id),
        'planned', (select count(*) from viewings v where v.listing_id = l.id and v.status = 'planli' and v.ends_at > now()),
        'done', (select count(*) from viewings v where v.listing_id = l.id and v.status = 'yapildi'),
        'liked', (select count(*) from viewings v where v.listing_id = l.id and v.interest in ('begendi','dusunuyor'))) order by l.created_at desc)
      from listing_private p join listings l on l.id = p.listing_id where p.owner_id = c.id and l.status <> 'pasif'), '[]'::json))
  from customer_links k join customers c on c.id = k.customer_id join offices o on o.id = c.office_id left join agents a on a.id = c.agent_id
  where k.token = p_token and office_active(o.id);
$$;

-- Müşteri kendisine gönderilen portföye cevap verir
create or replace function public.answer_offer(p_token uuid, p_offer uuid, p_answer text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_answer is null or p_answer not in ('istiyor','ilgilenmedi') then return false; end if;
  update offers f set status = p_answer, answered_at = now()
    from customer_links k where k.token = p_token and f.customer_id = k.customer_id and f.id = p_offer and office_active(f.office_id);
  return found;
end $$;

-- ===== Yetkiler =====
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.make_slug(text), public.area_key(text) to authenticated;
grant execute on function public.is_office_user(uuid), public.is_office_admin(uuid), public.is_office_owner(uuid), public.office_active(uuid),
  public.manages(uuid, uuid), public.manages_customer(uuid, uuid), public.manages_listing(uuid, uuid), public.shows_to(uuid, uuid) to authenticated;
grant execute on function public.create_office(text, text, text, text, text) to authenticated;
grant execute on function public.update_office(uuid, text, text, text, text, numeric, numeric, boolean) to authenticated;
grant execute on function public.public_office(text), public.public_customer(uuid), public.answer_offer(uuid, uuid, text),
  public.request_viewing(text, int, text, text, date, time, boolean),
  public.request_demand(text, text, text, text, text, text[], text[], numeric, text, boolean) to anon, authenticated;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
