create table public.owners (user_id uuid primary key references auth.users on delete cascade);
alter table public.owners enable row level security;
create function public.is_owner() returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.owners where user_id = auth.uid()) $$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

create table public.draft (id int primary key check (id=1), body jsonb not null, updated_at timestamptz not null default now());
create table public.publication (id int primary key check (id=1), body jsonb not null, updated_at timestamptz not null default now());
create table public.revisions (id bigint generated always as identity primary key, body jsonb not null, created_at timestamptz not null default now());
create table public.messages (
  id bigint generated always as identity primary key,
  name text not null, email text not null, subject text not null, opportunity text not null, message text not null,
  fingerprint text not null, created_at timestamptz not null default now()
);
create index messages_rate on public.messages (fingerprint, created_at desc);

alter table public.draft enable row level security;
alter table public.publication enable row level security;
alter table public.revisions enable row level security;
alter table public.messages enable row level security;
create policy draft_owner on public.draft for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy publication_read on public.publication for select to anon, authenticated using (true);
create policy revisions_owner on public.revisions for select to authenticated using (public.is_owner());
create policy messages_owner on public.messages for select to authenticated using (public.is_owner());
revoke insert, update, delete on public.publication, public.revisions, public.messages from anon, authenticated;

create function public.save_dimension(expected timestamptz, source jsonb, snapshot jsonb default null) returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  existing timestamptz;
  saved timestamptz;
begin
  if not public.is_owner() then raise exception 'Forbidden' using errcode = '42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(91501);
  select updated_at into existing from public.draft where id=1 for update;
  if existing is distinct from expected then
    raise exception 'Draft changed. Reload before saving.' using errcode = '40001';
  end if;
  saved := pg_catalog.clock_timestamp();
  insert into public.draft(id,body,updated_at) values(1,source,saved)
    on conflict(id) do update set body=excluded.body,updated_at=excluded.updated_at;
  if snapshot is not null then
    insert into public.publication(id,body,updated_at) values(1,snapshot,saved)
      on conflict(id) do update set body=excluded.body,updated_at=excluded.updated_at;
    insert into public.revisions(body) values(source);
  end if;
  return saved;
end;
$$;
revoke all on function public.save_dimension(timestamptz,jsonb,jsonb) from public;
grant execute on function public.save_dimension(timestamptz,jsonb,jsonb) to authenticated;

create function public.submit_dimension(payload jsonb, contact_key text) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(contact_key, 0));
  if (select count(*) from public.messages where fingerprint=contact_key and created_at > now() - interval '1 hour') >= 4 then return false; end if;
  insert into public.messages(name,email,subject,opportunity,message,fingerprint)
    values(payload->>'name',payload->>'email',payload->>'subject',payload->>'opportunity',payload->>'message',contact_key);
  return true;
end;
$$;
revoke all on function public.submit_dimension(jsonb,text) from public;
grant execute on function public.submit_dimension(jsonb,text) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('portfolio-media','portfolio-media',true,26214400,array['image/jpeg','image/png','image/webp','image/avif','application/pdf','video/mp4','video/webm','model/gltf-binary']);
create policy portfolio_media_owner on storage.objects for all to authenticated
using (bucket_id='portfolio-media' and public.is_owner())
with check (bucket_id='portfolio-media' and public.is_owner());
