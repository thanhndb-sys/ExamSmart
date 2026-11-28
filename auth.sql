-- Run in Supabase SQL editor. Replace the admin email before running.
create table if not exists public.exam_access(email text primary key, active boolean not null default true, admin boolean not null default false);
alter table public.exam_access enable row level security;
revoke all on public.exam_access from anon, authenticated;
insert into public.exam_access(email,admin) values ('REPLACE_WITH_ADMIN_EMAIL',true) on conflict(email) do update set admin=true,active=true;
create or replace function public.exam_permission() returns jsonb language sql security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('active',active,'admin',admin) from public.exam_access where email=lower(auth.jwt()->>'email')), '{"active":false,"admin":false}'::jsonb);
$$;
revoke all on function public.exam_permission() from public;
grant execute on function public.exam_permission() to authenticated;
create or replace function public.exam_manage(p_email text,p_active boolean) returns void language plpgsql security definer set search_path='' as $$ begin
 if not exists(select 1 from public.exam_access where email=lower(auth.jwt()->>'email') and admin and active) then raise exception 'Forbidden'; end if;
 insert into public.exam_access(email,active) values(lower(trim(p_email)),p_active) on conflict(email) do update set active=excluded.active where not public.exam_access.admin;
end $$;
revoke all on function public.exam_manage(text,boolean) from public;
grant execute on function public.exam_manage(text,boolean) to authenticated;
create or replace function public.exam_users() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.exam_access where email=lower(auth.jwt()->>'email') and admin and active) then raise exception 'Forbidden'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('email',email,'active',active,'admin',admin) order by email) from public.exam_access),'[]'::jsonb);
end $$;
revoke all on function public.exam_users() from public;
grant execute on function public.exam_users() to authenticated;
