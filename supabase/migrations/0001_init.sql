-- StüdyoPlan: çok kiracılı (her stüdyo ayrı) veritabanı şeması
-- Supabase SQL Editor'de bir kez çalıştırın.


-- Stüdyolar (kiracılar)
create table public.studios (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  plan text not null default 'trial' check (plan in ('trial','baslangic','studyo','sube','iptal')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

-- Stüdyo çalışanları (sahip, yönetici, eğitmen)
create table public.studio_users (
  studio_id uuid not null references public.studios(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','admin','coach')),
  primary key (studio_id, user_id)
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  name text not null,
  phone text,
  note text,
  created_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  name text not null,
  credits int not null check (credits > 0),
  days int not null check (days > 0),
  price numeric(12,2) not null default 0,
  active boolean not null default true
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  plan_id uuid references public.plans(id) on delete set null,
  name text not null,
  credits int not null,
  price numeric(12,2) not null default 0,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  title text not null,
  coach text,
  day smallint not null check (day between 0 and 6), -- 0 = Pazartesi
  start_time time not null,
  cap int not null check (cap > 0),
  active boolean not null default true
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  date date not null,
  member_id uuid not null references public.members(id) on delete cascade,
  membership_id uuid references public.memberships(id) on delete set null,
  status text not null check (status in ('ok','wait','cancel')),
  created_at timestamptz not null default now()
);
create index on public.bookings (studio_id, class_id, date);
create index on public.bookings (membership_id) where status = 'ok';

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  membership_id uuid references public.memberships(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'Kart' check (method in ('Kart','Nakit','Havale','Online')),
  date date not null default current_date,
  created_at timestamptz not null default now()
);

-- Kullanıcının bu stüdyoda yetkisi var mı?
create or replace function public.is_studio_user(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from studio_users where studio_id = sid and user_id = auth.uid());
$$;

-- Satır düzeyinde güvenlik: her stüdyo yalnızca kendi verisini görür
alter table public.studios enable row level security;
alter table public.studio_users enable row level security;
alter table public.members enable row level security;
alter table public.plans enable row level security;
alter table public.memberships enable row level security;
alter table public.classes enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;

create policy studios_read on public.studios for select using (public.is_studio_user(id));
create policy su_read on public.studio_users for select using (user_id = auth.uid() or public.is_studio_user(studio_id));

do $$
declare t text;
begin
  foreach t in array array['members','plans','memberships','classes','bookings','payments'] loop
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_studio_user(studio_id)) with check (public.is_studio_user(studio_id))', t);
  end loop;
end $$;

-- Plan ve deneme alanlarını yalnızca sunucu (service role) değiştirebilir.
-- Stüdyo adını sahip bu fonksiyonla değiştirir.
create or replace function public.rename_studio(p_id uuid, p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update studios set name = trim(p_name) where id = p_id and owner_id = auth.uid();
end $$;

-- Yeni stüdyo oluştur (kayıttan sonra)
create or replace function public.create_studio(p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  insert into studios(name, owner_id) values (trim(p_name), auth.uid()) returning id into sid;
  insert into studio_users(studio_id, user_id, role) values (sid, auth.uid(), 'owner');
  return sid;
end $$;

-- Kalan ders hakkı
create or replace function public.membership_used(p_id uuid)
returns int language sql stable as $$
  select count(*)::int from bookings where membership_id = p_id and status = 'ok';
$$;

-- Derse yaz: kontenjan varsa geçerli paketten 1 ders düşer, yoksa bekleme listesi
create or replace function public.book_class(p_class uuid, p_date date, p_member uuid)
returns text language plpgsql security invoker set search_path = public as $$
declare c classes; n int; m uuid;
begin
  select * into c from classes where id = p_class for update;
  if not found then raise exception 'Ders bulunamadı'; end if;
  if exists (select 1 from members where id = p_member and studio_id = c.studio_id) is false then
    raise exception 'Üye bulunamadı';
  end if;
  if exists (select 1 from bookings where class_id = p_class and date = p_date and member_id = p_member and status <> 'cancel') then
    return 'zaten';
  end if;
  select count(*) into n from bookings where class_id = p_class and date = p_date and status = 'ok';
  if n >= c.cap then
    insert into bookings(studio_id, class_id, date, member_id, status) values (c.studio_id, p_class, p_date, p_member, 'wait');
    return 'bekleme';
  end if;
  select ms.id into m from memberships ms
   where ms.member_id = p_member and ms.start_date <= p_date and ms.end_date >= p_date
     and public.membership_used(ms.id) < ms.credits
   order by ms.end_date limit 1;
  if m is null then return 'paket_yok'; end if;
  insert into bookings(studio_id, class_id, date, member_id, membership_id, status)
    values (c.studio_id, p_class, p_date, p_member, m, 'ok');
  return 'ok';
end $$;

-- İptal: ders hakkı iade edilir, bekleme listesindeki ilk uygun kişi derse alınır
create or replace function public.cancel_booking(p_booking uuid)
returns text language plpgsql security invoker set search_path = public as $$
declare b bookings; w record; m uuid;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception 'Kayıt bulunamadı'; end if;
  perform 1 from classes where id = b.class_id for update;
  update bookings set status = 'cancel', membership_id = null where id = p_booking;
  if b.status <> 'ok' then return 'cikarildi'; end if;
  for w in select * from bookings where class_id = b.class_id and date = b.date and status = 'wait' order by created_at loop
    select ms.id into m from memberships ms
     where ms.member_id = w.member_id and ms.start_date <= b.date and ms.end_date >= b.date
       and public.membership_used(ms.id) < ms.credits
     order by ms.end_date limit 1;
    if m is not null then
      update bookings set status = 'ok', membership_id = m where id = w.id;
      return 'iptal_ve_terfi';
    end if;
  end loop;
  return 'iptal';
end $$;

grant execute on function public.create_studio(text) to authenticated;
grant execute on function public.rename_studio(uuid, text) to authenticated;
grant execute on function public.book_class(uuid, date, uuid) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.membership_used(uuid) to authenticated;

-- Paket özeti görünümü (kalan ders ve ödenen tutar)
create or replace view public.membership_summary with (security_invoker = true) as
select ms.*,
  public.membership_used(ms.id) as used,
  coalesce((select sum(p.amount) from payments p where p.membership_id = ms.id), 0) as paid
from memberships ms;

-- Yeni Supabase projelerinde tablolar API'ye otomatik açılmayabilir: giriş yapmış kullanıcılara
-- tablo yetkisi ver (hangi satırları görebilecekleri yukarıdaki RLS kurallarıyla sınırlıdır).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
