create table public.owners (user_id uuid primary key references auth.users on delete cascade);
alter table public.owners enable row level security;
create policy own_membership on public.owners for select to authenticated
  using (user_id = (select auth.uid()));
create function public.is_owner() returns boolean language sql stable security invoker set search_path = ''
as $$ select exists(select 1 from public.owners where user_id = (select auth.uid())) $$;
revoke all on function public.is_owner() from public, anon, authenticated, service_role;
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
create policy draft_owner on public.draft for select to authenticated using ((select public.is_owner()));
create policy publication_read on public.publication for select to anon, authenticated using (true);
create policy revisions_owner on public.revisions for select to authenticated using ((select public.is_owner()));
create policy messages_owner on public.messages for select to authenticated using ((select public.is_owner()));

-- Do not depend on the default Data API grants of the Supabase project.
revoke all on public.owners, public.draft, public.publication, public.revisions, public.messages
  from public, anon, authenticated;
grant select on public.publication to anon, authenticated;
grant select on public.owners, public.draft, public.revisions, public.messages to authenticated;
grant select, insert on public.messages to service_role;
grant usage on sequence public.messages_id_seq to service_role;

-- Only this owner-checked transaction can write the draft and publication.
-- Keep its elevated implementation outside the exposed API schema.
create schema portfolio_private;
revoke all on schema portfolio_private from public, anon, authenticated, service_role;
grant usage on schema portfolio_private to authenticated;
create function portfolio_private.save_dimension(expected timestamptz, source jsonb, snapshot jsonb) returns timestamptz language plpgsql security definer set search_path = '' as $$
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
revoke all on function portfolio_private.save_dimension(timestamptz,jsonb,jsonb) from public, anon, authenticated, service_role;
grant execute on function portfolio_private.save_dimension(timestamptz,jsonb,jsonb) to authenticated;

create function public.save_dimension(expected timestamptz, source jsonb, snapshot jsonb default null)
returns timestamptz language sql security invoker set search_path = ''
as $$ select portfolio_private.save_dimension(expected, source, snapshot) $$;
revoke all on function public.save_dimension(timestamptz,jsonb,jsonb) from public, anon, authenticated, service_role;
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
revoke all on function public.submit_dimension(jsonb,text) from public, anon, authenticated, service_role;
grant execute on function public.submit_dimension(jsonb,text) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('portfolio-media','portfolio-media',true,26214400,array['image/jpeg','image/png','image/webp','image/avif','application/pdf','video/mp4','video/webm','model/gltf-binary']);
create policy portfolio_media_list on storage.objects for select to authenticated
using (bucket_id='portfolio-media' and (select public.is_owner()));
create policy portfolio_media_upload on storage.objects for insert to authenticated
with check (bucket_id='portfolio-media' and (select public.is_owner()));
