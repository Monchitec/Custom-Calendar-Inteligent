-- ============================================================================
-- MIGRACIÓN FASE 4: AISLAMIENTO DE DATOS POR USUARIO (RLS + user_id)
-- Asigna todos los registros existentes a martin.collahua1@gmail.com
-- Ejecutar en Supabase → SQL Editor → Run (idempotente)
-- ============================================================================

do $$
declare
  owner_id uuid;
  tbl text;
begin
  select id
  into owner_id
  from auth.users
  where lower(email) = lower('martin.collahua1@gmail.com')
  limit 1;

  if owner_id is null then
    raise exception 'No se encontro el usuario martin.collahua1@gmail.com en auth.users. Inicia sesion primero con Google y vuelve a ejecutar este script.';
  end if;

  foreach tbl in array array[
    'profiles',
    'events',
    'tasks',
    'checklists',
    'bills',
    'alarms',
    'notifications',
    'app_settings'
  ]
  loop
    execute format(
      'alter table public.%I add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();',
      tbl
    );
    execute format(
      'update public.%I set user_id = $1 where user_id is null;',
      tbl
    ) using owner_id;
    execute format(
      'alter table public.%I alter column user_id set not null;',
      tbl
    );
    execute format(
      'create index if not exists %I on public.%I (user_id);',
      'idx_' || tbl || '_user_id',
      tbl
    );

    execute format('revoke all on table public.%I from anon;', tbl);
    execute format('grant select, insert, update, delete on table public.%I to authenticated;', tbl);
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('drop policy if exists "Allow family access" on public.%I;', tbl);
    execute format('drop policy if exists "Users manage own rows" on public.%I;', tbl);
    execute format(
      'create policy "Users manage own rows" on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);',
      tbl
    );
  end loop;

  -- Migrar el id de app_settings de 'default' al UUID del propietario
  update public.app_settings
  set id = owner_id::text
  where id = 'default'
    and user_id = owner_id
    and not exists (
      select 1 from public.app_settings where id = owner_id::text
    );

  delete from public.app_settings
  where id = 'default'
    and user_id = owner_id;
end $$;

-- Políticas de Storage para bucket `calendar-icons`: lectura pública, escritura solo autenticados
drop policy if exists "Public read calendar icons" on storage.objects;
create policy "Public read calendar icons"
  on storage.objects for select
  using (bucket_id = 'calendar-icons');

drop policy if exists "Allow upload calendar icons" on storage.objects;
create policy "Allow upload calendar icons"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'calendar-icons');

drop policy if exists "Allow update calendar icons" on storage.objects;
create policy "Allow update calendar icons"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'calendar-icons' and owner = auth.uid())
  with check (bucket_id = 'calendar-icons' and owner = auth.uid());

drop policy if exists "Allow delete calendar icons" on storage.objects;
create policy "Allow delete calendar icons"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'calendar-icons' and owner = auth.uid());

notify pgrst, 'reload schema';
