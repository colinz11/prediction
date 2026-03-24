-- Users table (mirrors auth.users)
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  points_balance integer default 1000,
  created_at timestamptz default now()
);

-- Markets table
create table public.markets (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references public.users(id) on delete set null,
  title text not null,
  description text,
  end_date timestamptz not null,
  resolved boolean default false,
  outcome boolean, -- null = unresolved, true = YES, false = NO
  yes_shares numeric default 0,
  no_shares numeric default 0,
  liquidity_constant integer default 100,
  created_at timestamptz default now()
);

-- Positions table
create table public.positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  market_id uuid references public.markets(id) on delete cascade,
  shares_yes numeric default 0,
  shares_no numeric default 0,
  unique(user_id, market_id)
);

-- Transactions table
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  market_id uuid references public.markets(id) on delete cascade,
  side text check (side in ('YES', 'NO', 'PAYOUT')),
  shares numeric not null,
  price_at_trade numeric not null,
  points_spent numeric not null,
  created_at timestamptz default now()
);

-- Enable Row Level Security
alter table public.users enable row level security;
alter table public.markets enable row level security;
alter table public.positions enable row level security;
alter table public.transactions enable row level security;

-- RLS Policies: users
create policy "Users can read all users" on public.users
  for select using (true);

create policy "Users can update their own row" on public.users
  for update using (auth.uid() = id);

create policy "Service can insert users" on public.users
  for insert with check (auth.uid() = id);

-- RLS Policies: markets
create policy "Anyone can read markets" on public.markets
  for select using (true);

create policy "Authenticated users can insert markets" on public.markets
  for insert with check (auth.uid() = creator_id);

create policy "Creator can update their market" on public.markets
  for update using (auth.uid() = creator_id);

-- RLS Policies: positions
create policy "Users can read their own positions" on public.positions
  for select using (auth.uid() = user_id);

create policy "Users can insert their own positions" on public.positions
  for insert with check (auth.uid() = user_id);

create policy "Users can update their own positions" on public.positions
  for update using (auth.uid() = user_id);

-- RLS Policies: transactions
create policy "Users can read their own transactions" on public.transactions
  for select using (auth.uid() = user_id);

create policy "Users can insert their own transactions" on public.transactions
  for insert with check (auth.uid() = user_id);

-- Function to auto-create user profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$ language plpgsql security definer;

-- Trigger: fire on auth.users insert
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
