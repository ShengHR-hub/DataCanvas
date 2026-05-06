-- DataCanvas 数据库Schema
-- 在 Supabase SQL Editor 中执行此脚本

-- 用户扩展信息表
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  display_name text,
  avatar_url text,
  created_at timestamptz default now()
);

-- 仪表盘表
create table if not exists dashboards (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid references profiles(id) on delete cascade,
  title text not null default '未命名仪表盘',
  content jsonb not null default '{}',
  yjs_state text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 数据源表（可选，也可以直接存储在仪表盘content中）
create table if not exists data_sources (
  id uuid default gen_random_uuid() primary key,
  dashboard_id uuid references dashboards(id) on delete cascade,
  name text not null,
  type text not null check (type in ('csv', 'json', 'api')),
  data jsonb,
  api_url text,
  created_at timestamptz default now()
);

-- 协作成员表（第二阶段使用）
create table if not exists collaborators (
  dashboard_id uuid references dashboards(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner', 'editor', 'viewer')),
  primary key (dashboard_id, user_id)
);

-- 创建索引
create index if not exists idx_dashboards_owner on dashboards(owner_id);
create index if not exists idx_data_sources_dashboard on data_sources(dashboard_id);
create index if not exists idx_collaborators_dashboard on collaborators(dashboard_id);

-- Row Level Security (RLS) 策略
alter table profiles enable row level security;
alter table dashboards enable row level security;
alter table data_sources enable row level security;
alter table collaborators enable row level security;

-- Profiles: 用户只能查看和更新自己的信息
create policy "Users can view own profile"
  on profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on profiles for insert
  with check (auth.uid() = id);

-- Dashboards: 用户可以查看自己拥有的仪表盘和被共享的仪表盘
create policy "Users can view own dashboards"
  on dashboards for select
  using (
    owner_id = auth.uid() or
    exists (
      select 1 from collaborators
      where dashboard_id = dashboards.id and user_id = auth.uid()
    )
  );

create policy "Users can create dashboards"
  on dashboards for insert
  with check (owner_id = auth.uid());

create policy "Owners can update dashboards"
  on dashboards for update
  using (owner_id = auth.uid());

create policy "Owners can delete dashboards"
  on dashboards for delete
  using (owner_id = auth.uid());

-- Data Sources: 继承仪表盘的权限
create policy "Users can manage data sources for own dashboards"
  on data_sources for all
  using (
    exists (
      select 1 from dashboards
      where dashboards.id = data_sources.dashboard_id and dashboards.owner_id = auth.uid()
    )
  );

-- Collaborators: 仪表盘所有者可以管理协作者
create policy "Owners can manage collaborators"
  on collaborators for all
  using (
    exists (
      select 1 from dashboards
      where dashboards.id = collaborators.dashboard_id and dashboards.owner_id = auth.uid()
    )
  );

-- 创建用户的profile的函数
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data->>'display_name',
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

-- 当新用户注册时自动创建profile
create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
