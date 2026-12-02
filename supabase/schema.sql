-- ============================================================================
-- ORQUESTADOR MULTIAGENTE 2D (GEMINI + CLAUDE) — SCHEMA SUPABASE (FASE 4)
-- Seguridad RLS cerrada exclusivamente a: adriansilesperez@gmail.com
-- ============================================================================

create extension if not exists pgcrypto;

create or replace function public.is_owner_email()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'adriansilesperez@gmail.com';
$$;

-- 1. WORKSPACES / ÁREAS
create table if not exists public.workspaces (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  icon text not null default 'fa-rocket',
  accent text not null default 'cyan',
  created_at timestamptz not null default now()
);

-- 2. PROYECTOS
create table if not exists public.projects (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  name text not null,
  description text not null default '',
  tech_stack text not null default '',
  github_repo text not null default '',
  github_branch text not null default 'main',
  system_prompt text not null default '',
  engine_mode text not null default 'gemini_only' check (engine_mode in ('gemini_only', 'gemini_claude')),
  claude_bridge_mode text not null default 'claude_code_local' check (claude_bridge_mode in ('claude_code_local', 'handoff', 'api')),
  office_background_url text not null default '/sprites/office-departments.png',
  created_at timestamptz not null default now()
);

-- 3. AGENTES POR PROYECTO
create table if not exists public.agents (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  role text not null check (role in ('orchestrator', 'developer', 'analyst_qa', 'creative')),
  role_label text not null,
  character_name text not null,
  tagline text not null default '',
  provider text not null check (provider in ('gemini', 'claude')),
  accent_color text not null default '#38bdf8',
  system_prompt text not null default '',
  home_department text not null default 'executive',
  is_core boolean not null default false,
  sprite_config jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. MISIONES / TAREAS KANBAN
create table if not exists public.missions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'review', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  output_markdown text not null default '',
  github_issue_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. LOGS DE MISIÓN POR AGENTE
create table if not exists public.mission_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null references public.missions(id) on delete cascade,
  agent_id text not null,
  agent_name text not null,
  agent_role text not null,
  provider text not null check (provider in ('gemini', 'claude')),
  level text not null default 'info',
  message text not null,
  created_at timestamptz not null default now()
);

-- 6. CHATS DE OFICINA (SINCRONIZADOS ENTRE TODOS TUS DISPOSITIVOS)
create table if not exists public.office_chats (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  sender_name text not null,
  sender_type text not null check (sender_type in ('user', 'agent', 'system')),
  provider text,
  department text,
  text text not null,
  created_at timestamptz not null default now()
);

-- 7. PREFERENCIAS Y CONEXIONES DEL USUARIO
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  connections jsonb not null default '{}'::jsonb,
  active_workspace_id text not null default '',
  active_project_id text not null default '',
  updated_at timestamptz not null default now()
);

-- ÍNDICES
create index if not exists idx_projects_workspace on public.projects(workspace_id);
create index if not exists idx_agents_project on public.agents(project_id);
create index if not exists idx_missions_project on public.missions(project_id);
create index if not exists idx_mission_logs_mission on public.mission_logs(mission_id);
create index if not exists idx_office_chats_project on public.office_chats(project_id);

-- ACTIVAR RLS EN TODAS LAS TABLAS
alter table public.workspaces enable row level security;
alter table public.projects enable row level security;
alter table public.agents enable row level security;
alter table public.missions enable row level security;
alter table public.mission_logs enable row level security;
alter table public.office_chats enable row level security;
alter table public.user_settings enable row level security;

-- POLÍTICAS RLS ESTRICTAS (SOLO TU USUARIO Y TU CORREO)
drop policy if exists "owner_all_workspaces" on public.workspaces;
create policy "owner_all_workspaces" on public.workspaces
  for all using (auth.uid() = user_id and public.is_owner_email())
  with check (auth.uid() = user_id and public.is_owner_email());

drop policy if exists "owner_all_projects" on public.projects;
create policy "owner_all_projects" on public.projects
  for all using (auth.uid() = user_id and public.is_owner_email())
  with check (auth.uid() = user_id and public.is_owner_email());

drop policy if exists "owner_all_agents" on public.agents;
create policy "owner_all_agents" on public.agents
  for all using (auth.uid() = user_id and public.is_owner_email())
  with check (auth.uid() = user_id and public.is_owner_email());

drop policy if exists "owner_all_missions" on public.missions;
create policy "owner_all_missions" on public.missions
  for all using (auth.uid() = user_id and public.is_owner_email())
  with check (auth.uid() = user_id and public.is_owner_email());

drop policy if exists "owner_all_mission_logs" on public.mission_logs;
create policy "owner_all_mission_logs" on public.mission_logs
  for all using (auth.uid() = user_id and public.is_owner_email())
  with check (auth.uid() = user_id and public.is_owner_email());

drop policy if exists "owner_all_office_chats" on public.office_chats;
create policy "owner_all_office_chats" on public.office_chats
  for all using (auth.uid() = user_id and public.is_owner_email())
  with check (auth.uid() = user_id and public.is_owner_email());

drop policy if exists "owner_all_user_settings" on public.user_settings;
create policy "owner_all_user_settings" on public.user_settings
  for all using (auth.uid() = user_id and public.is_owner_email())
  with check (auth.uid() = user_id and public.is_owner_email());

-- STORAGE BUCKET PARA SPRITES Y FONDOS DE OFICINA
insert into storage.buckets (id, name, public)
values ('sprites', 'sprites', true)
on conflict (id) do update set public = true;

drop policy if exists "public_read_sprites" on storage.objects;
create policy "public_read_sprites" on storage.objects
  for select using (bucket_id = 'sprites');

drop policy if exists "owner_insert_sprites" on storage.objects;
create policy "owner_insert_sprites" on storage.objects
  for insert with check (
    bucket_id = 'sprites'
    and auth.role() = 'authenticated'
    and public.is_owner_email()
  );

drop policy if exists "owner_update_sprites" on storage.objects;
create policy "owner_update_sprites" on storage.objects
  for update using (
    bucket_id = 'sprites'
    and auth.role() = 'authenticated'
    and public.is_owner_email()
  );

drop policy if exists "owner_delete_sprites" on storage.objects;
create policy "owner_delete_sprites" on storage.objects
  for delete using (
    bucket_id = 'sprites'
    and auth.role() = 'authenticated'
    and public.is_owner_email()
  );

-- HABILITAR REALTIME PARA SINCRONIZACIÓN EN VIVO ENTRE IPHONE Y PC
do $$
begin
  alter publication supabase_realtime add table public.workspaces;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.projects;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.agents;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.missions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.office_chats;
exception when duplicate_object then null;
end $$;
