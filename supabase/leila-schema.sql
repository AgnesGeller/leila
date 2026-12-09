-- LEILA: kizárólag új, saját táblák és szolgáltatásoldali művelet.
create table public.leila_spaces (
  id uuid primary key default gen_random_uuid(),
  snapshot jsonb not null default '{}'::jsonb,
  revision bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (octet_length(snapshot::text) <= 524288)
);
create table public.leila_devices (
  id uuid primary key,
  space_id uuid not null references public.leila_spaces(id) on delete cascade,
  key_hash text not null check (length(key_hash)=64),
  role text not null default 'student' check (role in ('manager','student')),
  created_at timestamptz not null default now()
);
create index leila_devices_space_idx on public.leila_devices(space_id);
create table public.leila_pairings (
  token_hash text primary key check (length(token_hash)=64),
  space_id uuid not null references public.leila_spaces(id) on delete cascade,
  expires_at timestamptz not null,
  role text not null default 'student' check (role in ('manager','student')),
  created_at timestamptz not null default now()
);
create index leila_pairings_space_idx on public.leila_pairings(space_id);
create table public.leila_rate_limits (
  bucket text primary key,
  window_start timestamptz not null,
  hits integer not null check (hits>0)
);
alter table public.leila_spaces enable row level security;
alter table public.leila_devices enable row level security;
alter table public.leila_pairings enable row level security;
alter table public.leila_rate_limits enable row level security;
revoke all on public.leila_spaces,public.leila_devices,public.leila_pairings,public.leila_rate_limits from public,anon,authenticated;
grant select,insert,update,delete on public.leila_spaces,public.leila_devices,public.leila_pairings,public.leila_rate_limits to service_role;
create table public.leila_study_events (
 id uuid primary key,
 space_id uuid not null references public.leila_spaces(id) on delete cascade,
 device_id uuid not null references public.leila_devices(id) on delete cascade,
 occurred_at timestamptz not null default now(),
 kind text not null check (kind in ('time','success','retry')),
 active_seconds smallint not null default 0 check (active_seconds between 0 and 60),
 step smallint not null check (step between 0 and 14)
);
create index leila_study_events_space_time_idx on public.leila_study_events(space_id,occurred_at);
create index leila_study_events_device_idx on public.leila_study_events(device_id);
alter table public.leila_study_events enable row level security;
revoke all on public.leila_study_events from public,anon,authenticated;
grant select,insert,delete on public.leila_study_events to service_role;
create table public.leila_accounts (
 id uuid primary key default gen_random_uuid(),
 space_id uuid not null references public.leila_spaces(id) on delete cascade,
 role text not null check(role in ('manager','student')),
 display_name text not null,
 email text not null,
 pin_hash text not null check(length(pin_hash)=60),
 is_primary boolean not null default false,
 failed_attempts integer not null default 0,
 locked_until timestamptz,
 unique(email,role)
);
create unique index leila_primary_account_role_idx on public.leila_accounts(role) where is_primary;
create index leila_accounts_space_idx on public.leila_accounts(space_id);
alter table public.leila_accounts enable row level security;
revoke all on public.leila_accounts from public,anon,authenticated;
grant select,insert,update,delete on public.leila_accounts to service_role;
alter table public.leila_devices add column account_id uuid references public.leila_accounts(id) on delete cascade;
alter table public.leila_devices add column revoked_at timestamptz;
create index leila_devices_account_idx on public.leila_devices(account_id);
alter table public.leila_accounts add column practice_snapshot jsonb not null default '{"step":0,"done":[],"mistakes":[],"drafts":{},"thesis":{},"oralPhase":0,"order":[2,0,3,1]}'::jsonb check(octet_length(practice_snapshot::text)<=524288);
create function public.leila_sync_operation(
  p_action text,p_device_id uuid,p_device_key text,
  p_pair_token text default null,p_data jsonb default null,
  p_revision bigint default null,p_ip_hash text default 'unknown',p_role text default 'student'
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_space public.leila_spaces%rowtype;
  v_account public.leila_accounts%rowtype;
  v_hash text;
  v_space_id uuid;
  v_role text;
  v_bucket text;
  v_hits integer;
  v_window timestamptz := date_trunc('minute',now());
begin
  if p_action not in ('login','read','write','activity','stats','logout') or p_device_id is null or p_device_key is null or p_device_key !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('error','invalid_request');
  end if;
  -- Sikertelen hitelesítéskor sem gördítjük vissza a próbálkozásszámlálót.
  v_bucket := 'ip:' || left(coalesce(p_ip_hash,'unknown'),64);
  insert into public.leila_rate_limits as r(bucket,window_start,hits) values(v_bucket,v_window,1)
  on conflict(bucket) do update set hits=case when r.window_start=excluded.window_start then r.hits+1 else 1 end,window_start=excluded.window_start
  returning hits into v_hits;
  if v_hits>120 then return jsonb_build_object('error','rate_limit'); end if;
  if p_action='login' then
    v_bucket := 'bootstrap:' || left(coalesce(p_ip_hash,'unknown'),64);
    insert into public.leila_rate_limits as r(bucket,window_start,hits) values(v_bucket,date_trunc('hour',now()),1)
    on conflict(bucket) do update set hits=case when r.window_start=excluded.window_start then r.hits+1 else 1 end,window_start=excluded.window_start
    returning hits into v_hits;
    if v_hits>20 then return jsonb_build_object('error','rate_limit'); end if;
    insert into public.leila_rate_limits as r(bucket,window_start,hits) values('bootstrap-global',date_trunc('hour',now()),1)
    on conflict(bucket) do update set hits=case when r.window_start=excluded.window_start then r.hits+1 else 1 end,window_start=excluded.window_start
    returning hits into v_hits;
    if v_hits>200 then return jsonb_build_object('error','rate_limit'); end if;
  end if;
  delete from public.leila_rate_limits where window_start<now()-interval '2 days';
  v_hash := encode(sha256(convert_to(p_device_key,'UTF8')),'hex');
  if p_action in ('create','write') and (
    p_data is null or jsonb_typeof(p_data)<>'object'
    or octet_length(p_data::text)>524288
    or coalesce(p_data->>'step','') !~ '^(0|[1-9]|1[0-4])$'
    or jsonb_typeof(p_data->'thesis') is distinct from 'object'
    or jsonb_typeof(p_data->'drafts') is distinct from 'object'
    or jsonb_typeof(p_data->'done') is distinct from 'array'
  ) then return jsonb_build_object('error','invalid_data'); end if;
  if p_action='login' then
    select * into v_account from public.leila_accounts where role=p_role and (case when nullif(trim(p_data->>'email'),'') is null then is_primary else email=lower(trim(p_data->>'email')) end) for update;
    if not found or v_account.locked_until>now() then return jsonb_build_object('error','invalid_login'); end if;
    if coalesce(p_data->>'pin','') !~ '^[0-9]{6}$' or extensions.crypt(p_data->>'pin',v_account.pin_hash) is distinct from v_account.pin_hash then
      update public.leila_accounts set failed_attempts=failed_attempts+1,locked_until=case when failed_attempts+1>=5 then now()+interval '15 minutes' else null end where id=v_account.id;
      return jsonb_build_object('error','invalid_login');
    end if;
    update public.leila_accounts set failed_attempts=0,locked_until=null where id=v_account.id;
    if exists(select 1 from public.leila_devices where id=p_device_id and key_hash<>v_hash) then return jsonb_build_object('error','unauthorized'); end if;
    insert into public.leila_devices(id,space_id,key_hash,role,account_id) values(p_device_id,v_account.space_id,v_hash,v_account.role,v_account.id)
    on conflict(id) do update set space_id=excluded.space_id,role=excluded.role,account_id=excluded.account_id,revoked_at=null where public.leila_devices.key_hash=excluded.key_hash;
    select * into v_space from public.leila_spaces where id=v_account.space_id;
    return jsonb_build_object('role',v_account.role,'shared',true,'revision',v_space.revision,'data',case when v_account.role='manager' then jsonb_set(v_account.practice_snapshot,'{thesis}',v_space.snapshot->'thesis') else v_space.snapshot end,'student_data',case when v_account.role='manager' then v_space.snapshot else null end);
  end if;
  select d.space_id,d.role into v_space_id,v_role from public.leila_devices d where d.id=p_device_id and d.key_hash=v_hash and d.account_id is not null and d.revoked_at is null;
  if v_space_id is null then return jsonb_build_object('error','unauthorized'); end if;
  if p_action='logout' then
    update public.leila_devices set revoked_at=now() where id=p_device_id;
    return jsonb_build_object('ok',true);
  end if;
  if p_action='activity' then
    if v_role<>'student' then return jsonb_build_object('error','unauthorized'); end if;
    if p_data is null or coalesce(p_data->>'id','') !~ '^[a-f0-9-]{36}$'
      or coalesce(p_data->>'step','') !~ '^(0|[1-9]|1[0-4])$'
      or coalesce(p_data->>'kind','') not in ('time','success','retry')
      or coalesce(p_data->>'seconds','') !~ '^[0-9]{1,2}$'
      or (p_data->>'seconds')::integer>60 then return jsonb_build_object('error','invalid_data'); end if;
    insert into public.leila_study_events(id,space_id,device_id,occurred_at,kind,active_seconds,step)
    values((p_data->>'id')::uuid,v_space_id,p_device_id,
      greatest(now()-interval '180 days',least(now(),coalesce((p_data->>'at')::timestamptz,now()))),
      p_data->>'kind',case when p_data->>'kind'='time' then (p_data->>'seconds')::smallint else 0 end,(p_data->>'step')::smallint)
    on conflict(id) do nothing;
    delete from public.leila_study_events where space_id=v_space_id and occurred_at<now()-interval '180 days';
    return jsonb_build_object('ok',true);
  end if;
  if p_action='stats' then
    if v_role<>'manager' then return jsonb_build_object('error','unauthorized'); end if;
    return jsonb_build_object('days',coalesce((
      select jsonb_agg(jsonb_build_object('day',s.day,'seconds',s.seconds,'success',s.success,'retries',s.retries) order by s.day)
      from (
        select (occurred_at at time zone 'Europe/Budapest')::date as day,
          sum(active_seconds) as seconds,
          count(*) filter(where kind='success') as success,
          count(*) filter(where kind='retry') as retries
        from public.leila_study_events where space_id=v_space_id and occurred_at>=now()-interval '90 days'
        group by (occurred_at at time zone 'Europe/Budapest')::date
      ) s
    ),'[]'::jsonb));
  end if;
  select a.* into v_account from public.leila_accounts a join public.leila_devices d on d.account_id=a.id where d.id=p_device_id;
  if p_action='write' then
    select * into v_space from public.leila_spaces where id=v_space_id for update;
    -- A korábbi kliens által nem ismert tételhaladást nem töröljük.
    p_data := (case when v_role='manager' then v_account.practice_snapshot else v_space.snapshot end) || p_data;
    if p_revision is distinct from v_space.revision and (v_role<>'manager' or p_data->'thesis' is distinct from v_space.snapshot->'thesis') then
      return jsonb_build_object('conflict',true,'role',v_role,'shared',true,'revision',v_space.revision,'data',case when v_role='manager' then jsonb_set(v_account.practice_snapshot,'{thesis}',v_space.snapshot->'thesis') else v_space.snapshot end,'student_data',case when v_role='manager' then v_space.snapshot else null end);
    end if;
    if v_role='manager' then
      update public.leila_accounts set practice_snapshot=jsonb_set(p_data,'{thesis}','{}'::jsonb) where id=v_account.id returning * into v_account;
      if p_data->'thesis' is distinct from v_space.snapshot->'thesis' then
        update public.leila_spaces set snapshot=jsonb_set(snapshot,'{thesis}',p_data->'thesis'),revision=revision+1,updated_at=now() where id=v_space_id returning * into v_space;
      end if;
    else
      update public.leila_spaces set snapshot=p_data,revision=revision+1,updated_at=now() where id=v_space_id returning * into v_space;
    end if;
  else select * into v_space from public.leila_spaces where id=v_space_id;
  end if;
  return jsonb_build_object('role',v_role,'shared',true,'revision',v_space.revision,'data',case when v_role='manager' then jsonb_set(v_account.practice_snapshot,'{thesis}',v_space.snapshot->'thesis') else v_space.snapshot end,'student_data',case when v_role='manager' then v_space.snapshot else null end);
end;
$$;
revoke all on function public.leila_sync_operation(text,uuid,text,text,jsonb,bigint,text,text) from public,anon,authenticated;
grant execute on function public.leila_sync_operation(text,uuid,text,text,jsonb,bigint,text,text) to service_role;

