-- TaskFlow schema. Safe to run more than once.
-- All tables live in their own schema so they never touch other tables in the same database.
create schema if not exists taskflow;
set search_path to taskflow;

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  name          text not null,
  password_hash text,
  created_at    timestamptz not null default now()
);

-- Login now lives in Supabase Auth, so this column is no longer required.
alter table users alter column password_hash drop not null;

create table if not exists sessions (
  token_hash text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists workspaces (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_by uuid not null references users(id),
  created_at timestamptz not null default now()
);

create table if not exists workspace_members (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id      uuid not null references users(id) on delete cascade,
  role         text not null default 'member' check (role in ('owner', 'member')),
  primary key (workspace_id, user_id)
);

create table if not exists projects (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name         text not null,
  created_at   timestamptz not null default now()
);

create table if not exists tasks (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  title       text not null,
  description text not null default '',
  status      text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  due_date    date,
  created_by  uuid references users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_sessions_user on sessions(user_id);
create index if not exists idx_members_user on workspace_members(user_id);
create index if not exists idx_projects_workspace on projects(workspace_id);
create index if not exists idx_tasks_project_status on tasks(project_id, status);

-- Workspace invites. Only a hash of the invite token is stored.
create table if not exists workspace_invites (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  email        text not null,
  role         text not null default 'member' check (role in ('owner', 'member')),
  token_hash   text not null unique,
  invited_by   uuid references users(id) on delete set null,
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists idx_invites_workspace on workspace_invites(workspace_id);

-- Project access: who can see and work on each project. Workspace owners see every project.
create table if not exists project_members (
  project_id uuid not null references projects(id) on delete cascade,
  user_id    uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists idx_project_members_user on project_members(user_id);

-- Task assignee and start date (due_date already exists).
alter table tasks add column if not exists start_date date;
alter table tasks add column if not exists assignee_id uuid references users(id) on delete set null;

-- A workspace invite can also name a project to join.
alter table workspace_invites add column if not exists project_id uuid references projects(id) on delete cascade;

-- When someone leaves a workspace, drop their project access and unassign their tasks.
create or replace function drop_project_access() returns trigger language plpgsql as $$
begin
  delete from project_members pm using projects p
   where pm.project_id = p.id and p.workspace_id = old.workspace_id and pm.user_id = old.user_id;
  update tasks t set assignee_id = null from projects p
   where t.project_id = p.id and p.workspace_id = old.workspace_id and t.assignee_id = old.user_id;
  return old;
end $$;

drop trigger if exists workspace_member_removed on workspace_members;
create trigger workspace_member_removed after delete on workspace_members
  for each row execute function drop_project_access();
