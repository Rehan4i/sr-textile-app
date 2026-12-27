-- SR Textile, Part 1. Run once in Supabase > SQL Editor.
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role = 'admin'),
  created_at timestamptz not null default now()
);
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.colors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);
create sequence public.roll_seq;
create function public.next_roll_number() returns text language sql as $$
  select 'R' || lpad(n::text, greatest(3, length(n::text)), '0')
  from (select nextval('public.roll_seq') as n) s
$$;
create table public.cutting_rolls (
  id uuid primary key default gen_random_uuid(),
  roll_number text not null unique default public.next_roll_number(),
  cutting_date date not null,
  color_id uuid not null references public.colors(id),
  quantity int not null check (quantity > 0),
  notes text,
  status text not null default 'RED' check (status in ('RED','GREEN')),
  created_at timestamptz not null default now()
);
create table public.roll_allocations (
  id uuid primary key default gen_random_uuid(),
  roll_id uuid not null unique references public.cutting_rolls(id),
  employee_id uuid not null references public.employees(id),
  allocation_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  allocated_quantity int not null,
  created_at timestamptz not null default now(),
  unique (roll_id, employee_id)
);
create table public.roll_submissions (
  id uuid primary key default gen_random_uuid(),
  roll_id uuid not null unique references public.cutting_rolls(id),
  employee_id uuid not null references public.employees(id),
  submission_date timestamptz not null default now(),
  submitted_quantity int not null,
  created_at timestamptz not null default now(),
  foreign key (roll_id, employee_id)
    references public.roll_allocations(roll_id, employee_id)
);

-- Business rules enforced by the database
create function public.on_allocate() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from employees where id = new.employee_id and active) then
    raise exception 'Employee is not active';
  end if;
  select quantity into new.allocated_quantity
    from cutting_rolls where id = new.roll_id for update;
  return new;
end $$;
create trigger allocate_check before insert on public.roll_allocations
  for each row execute function public.on_allocate();

create function public.on_submit() returns trigger language plpgsql as $$
begin
  select allocated_quantity into new.submitted_quantity
    from roll_allocations where roll_id = new.roll_id;
  new.submission_date := now();
  return new;
end $$;
create trigger submit_fill before insert on public.roll_submissions
  for each row execute function public.on_submit();

create function public.mark_green() returns trigger language plpgsql as $$
begin
  update cutting_rolls set status = 'GREEN' where id = new.roll_id;
  return new;
end $$;
create trigger submit_green after insert on public.roll_submissions
  for each row execute function public.mark_green();

create function public.guard_roll() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'RED';
    return new;
  end if;
  if new.status <> old.status and not exists
     (select 1 from roll_submissions where roll_id = old.id) then
    raise exception 'Status changes only through submission';
  end if;
  if exists (select 1 from roll_allocations where roll_id = old.id)
     and (new.quantity, new.color_id, new.cutting_date, new.roll_number)
       is distinct from (old.quantity, old.color_id, old.cutting_date, old.roll_number) then
    raise exception 'An allocated roll cannot be edited';
  end if;
  return new;
end $$;
create trigger roll_guard before insert or update on public.cutting_rolls
  for each row execute function public.guard_roll();

-- Security: only admins can touch data
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.users where id = auth.uid() and role = 'admin')
$$;
alter table public.users enable row level security;
alter table public.employees enable row level security;
alter table public.colors enable row level security;
alter table public.cutting_rolls enable row level security;
alter table public.roll_allocations enable row level security;
alter table public.roll_submissions enable row level security;

create policy own_row on public.users for select to authenticated using (id = auth.uid());
create policy admin_all on public.employees for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.colors for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.cutting_rolls for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.roll_allocations for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.roll_submissions for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on public.users, public.employees, public.colors, public.cutting_rolls,
  public.roll_allocations, public.roll_submissions from anon, authenticated;
grant select on public.users to authenticated;
grant select, insert, update on public.employees, public.colors to authenticated;
grant select, insert, update, delete on public.cutting_rolls to authenticated;
grant select, insert on public.roll_allocations, public.roll_submissions to authenticated;
grant usage on sequence public.roll_seq to authenticated;

insert into public.colors (name) values
  ('Red'),('White'),('Black'),('Chiku'),('Green'),('Brown'),('Pista'),('Rani');
insert into public.employees (name) values ('Employee 1'),('Employee 2');
grant delete on public.employees to authenticated;
