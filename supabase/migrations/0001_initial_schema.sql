create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------------------------------
create type public.user_role as enum ('super_admin', 'trainer');
create type public.gender_type as enum ('male', 'female', 'other');
create type public.enrollment_status as enum ('active', 'completed', 'dropped_out');
create type public.attendance_status as enum ('present', 'absent', 'late', 'excused');

-- ----------------------------------------------------------------------------
-- 2. TABLES
-- ----------------------------------------------------------------------------

-- Branches / Locations
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{2,6}$'),
  name text not null,
  city text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- User Profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  role public.user_role not null default 'trainer',
  branch_id uuid references public.branches(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Courses / Tracks
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{2,10}$'),
  title text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ordered Course Modules
create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text,
  sort_order integer not null check (sort_order > 0),
  max_practical_score numeric(5,2) not null default 100 check (max_practical_score > 0),
  max_theoretical_score numeric(5,2) not null default 100 check (max_theoretical_score > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, sort_order)
);

-- Cohorts / Batches (a specific course delivery at a branch)
create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete restrict,
  course_id uuid not null references public.courses(id) on delete restrict,
  name text not null,
  start_date date not null,
  end_date date not null,
  feedback_token uuid not null unique default gen_random_uuid(),
  is_feedback_open boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- Atomic Counter for Unique Trainee IDs (EMYC-<BRANCH>-<YY>-<NNNN>)
create table public.trainee_id_counters (
  branch_id uuid not null references public.branches(id) on delete cascade,
  year_two_digit text not null check (year_two_digit ~ '^[0-9]{2}$'),
  last_number integer not null default 0,
  primary key (branch_id, year_two_digit)
);

-- Trainees
create table public.trainees (
  id uuid primary key default gen_random_uuid(),
  trainee_code text not null unique,
  branch_id uuid not null references public.branches(id) on delete restrict,
  full_name text not null,
  gender public.gender_type not null,
  age integer not null check (age between 10 and 100),
  phone text not null,
  email text,
  photo_path text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enrollments (Trainee <-> Cohort)
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  trainee_id uuid not null references public.trainees(id) on delete cascade,
  cohort_id uuid not null references public.cohorts(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  status public.enrollment_status not null default 'active',
  enrolled_at date not null default current_date,
  completed_at date,
  dropout_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trainee_id, cohort_id)
);

-- Daily Attendance Records
create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete restrict,
  session_date date not null,
  status public.attendance_status not null default 'present',
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (enrollment_id, session_date)
);

-- Per-Module Progress & Practical/Theoretical Scores
create table public.module_progress (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  module_id uuid not null references public.course_modules(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete restrict,
  is_completed boolean not null default false,
  completed_at timestamptz,
  practical_score numeric(5,2) check (practical_score is null or practical_score >= 0),
  theoretical_score numeric(5,2) check (theoretical_score is null or theoretical_score >= 0),
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (enrollment_id, module_id)
);

-- Trainer -> Trainee Feedback
create table public.trainer_feedback (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  module_id uuid references public.course_modules(id) on delete set null,
  branch_id uuid not null references public.branches(id) on delete restrict,
  trainer_id uuid references public.profiles(id) on delete set null,
  period_label text not null,
  strengths text not null,
  areas_for_improvement text not null,
  conduct_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trainee -> Training Feedback (submitted via public cohort token RPC)
create table public.trainee_feedback (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete restrict,
  is_anonymous boolean not null default true,
  trainee_code_optional text,
  trainer_rating smallint not null check (trainer_rating between 1 and 5),
  venue_rating smallint not null check (venue_rating between 1 and 5),
  overall_rating smallint not null check (overall_rating between 1 and 5),
  comments text,
  challenges text,
  submitted_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. INDEXES
-- ----------------------------------------------------------------------------
create index idx_profiles_branch on public.profiles(branch_id);
create index idx_course_modules_course on public.course_modules(course_id, sort_order);
create index idx_cohorts_branch on public.cohorts(branch_id);
create index idx_cohorts_course on public.cohorts(course_id);
create index idx_trainees_branch on public.trainees(branch_id);
create index idx_trainees_name on public.trainees(full_name);
create index idx_enrollments_branch on public.enrollments(branch_id);
create index idx_enrollments_cohort on public.enrollments(cohort_id);
create index idx_enrollments_status on public.enrollments(status);
create index idx_attendance_cohort_date on public.attendance_records(cohort_id, session_date);
create index idx_attendance_branch on public.attendance_records(branch_id);
create index idx_module_progress_enrollment on public.module_progress(enrollment_id);
create index idx_module_progress_branch on public.module_progress(branch_id);
create index idx_trainer_feedback_enrollment on public.trainer_feedback(enrollment_id);
create index idx_trainee_feedback_cohort on public.trainee_feedback(cohort_id);

-- ----------------------------------------------------------------------------
-- 4. UTILITY & INTEGRITY TRIGGERS
-- ----------------------------------------------------------------------------

-- Auto-update updated_at
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_branches_updated_at before update on public.branches for each row execute function public.handle_updated_at();
create trigger trg_profiles_updated_at before update on public.profiles for each row execute function public.handle_updated_at();
create trigger trg_courses_updated_at before update on public.courses for each row execute function public.handle_updated_at();
create trigger trg_course_modules_updated_at before update on public.course_modules for each row execute function public.handle_updated_at();
create trigger trg_cohorts_updated_at before update on public.cohorts for each row execute function public.handle_updated_at();
create trigger trg_trainees_updated_at before update on public.trainees for each row execute function public.handle_updated_at();
create trigger trg_enrollments_updated_at before update on public.enrollments for each row execute function public.handle_updated_at();
create trigger trg_attendance_updated_at before update on public.attendance_records for each row execute function public.handle_updated_at();
create trigger trg_module_progress_updated_at before update on public.module_progress for each row execute function public.handle_updated_at();
create trigger trg_trainer_feedback_updated_at before update on public.trainer_feedback for each row execute function public.handle_updated_at();

-- Atomic Unique Trainee ID Generator: EMYC-<BRANCH_CODE>-<YY>-<NNNN>
create or replace function public.generate_trainee_code(p_branch_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_branch_code text;
  v_year text := to_char(current_date, 'YY');
  v_next integer;
begin
  select code into v_branch_code
  from public.branches
  where id = p_branch_id;

  if v_branch_code is null then
    raise exception 'Invalid branch_id for trainee code generation';
  end if;

  insert into public.trainee_id_counters (branch_id, year_two_digit, last_number)
  values (p_branch_id, v_year, 1)
  on conflict (branch_id, year_two_digit)
  do update set last_number = public.trainee_id_counters.last_number + 1
  returning last_number into v_next;

  return format('EMYC-%s-%s-%s', v_branch_code, v_year, lpad(v_next::text, 4, '0'));
end;
$$;

create or replace function public.before_insert_trainee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.trainee_code is null or btrim(new.trainee_code) = '' then
    new.trainee_code := public.generate_trainee_code(new.branch_id);
  end if;
  return new;
end;
$$;

create trigger trg_trainees_auto_code
before insert on public.trainees
for each row execute function public.before_insert_trainee();

-- Keep enrollments.branch_id strictly synced with cohort.branch_id & trainee.branch_id
create or replace function public.sync_enrollment_branch()
returns trigger
language plpgsql
as $$
declare
  v_cohort_branch uuid;
  v_trainee_branch uuid;
begin
  select branch_id into v_cohort_branch from public.cohorts where id = new.cohort_id;
  select branch_id into v_trainee_branch from public.trainees where id = new.trainee_id;

  if v_cohort_branch is null or v_trainee_branch is null then
    raise exception 'Cohort or Trainee not found';
  end if;

  if v_cohort_branch <> v_trainee_branch then
    raise exception 'Trainee branch must match Cohort branch';
  end if;

  new.branch_id := v_cohort_branch;
  return new;
end;
$$;

create trigger trg_enrollments_sync_branch
before insert or update on public.enrollments
for each row execute function public.sync_enrollment_branch();

-- Keep attendance_records branch_id & cohort_id synced with enrollment
create or replace function public.sync_attendance_parent()
returns trigger
language plpgsql
as $$
declare
  v_branch_id uuid;
  v_cohort_id uuid;
begin
  select branch_id, cohort_id into v_branch_id, v_cohort_id
  from public.enrollments
  where id = new.enrollment_id;

  if v_branch_id is null then
    raise exception 'Enrollment not found';
  end if;

  new.branch_id := v_branch_id;
  new.cohort_id := v_cohort_id;
  return new;
end;
$$;

create trigger trg_attendance_sync_parent
before insert or update on public.attendance_records
for each row execute function public.sync_attendance_parent();

-- Keep module_progress & trainer_feedback branch_id synced with enrollment
create or replace function public.sync_branch_from_enrollment()
returns trigger
language plpgsql
as $$
declare
  v_branch_id uuid;
begin
  select branch_id into v_branch_id
  from public.enrollments
  where id = new.enrollment_id;

  if v_branch_id is null then
    raise exception 'Enrollment not found';
  end if;

  new.branch_id := v_branch_id;
  return new;
end;
$$;

create trigger trg_module_progress_sync_branch
before insert or update on public.module_progress
for each row execute function public.sync_branch_from_enrollment();

create trigger trg_trainer_feedback_sync_branch
before insert or update on public.trainer_feedback
for each row execute function public.sync_branch_from_enrollment();

-- ----------------------------------------------------------------------------
-- 5. RLS HELPER FUNCTIONS (SECURITY DEFINER prevents recursive RLS errors)
-- ----------------------------------------------------------------------------
create or replace function public.get_my_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.get_my_branch_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select branch_id from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.get_my_role() = 'super_admin', false);
$$;

create or replace function public.can_access_branch(p_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin()
    or (public.get_my_role() = 'trainer' and public.get_my_branch_id() = p_branch_id);
$$;

-- ----------------------------------------------------------------------------
-- 6. ROW-LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
alter table public.branches enable row level security;
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.course_modules enable row level security;
alter table public.cohorts enable row level security;
alter table public.trainee_id_counters enable row level security;
alter table public.trainees enable row level security;
alter table public.enrollments enable row level security;
alter table public.attendance_records enable row level security;
alter table public.module_progress enable row level security;
alter table public.trainer_feedback enable row level security;
alter table public.trainee_feedback enable row level security;

-- Branches: Super Admin full CRUD; Trainers read own branch
create policy "branches_select" on public.branches for select to authenticated
  using (public.can_access_branch(id));
create policy "branches_admin_write" on public.branches for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Profiles: Users read own profile; Super Admin manages all profiles
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_super_admin());
create policy "profiles_admin_write" on public.profiles for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Courses & Modules: Authenticated users read; Super Admin writes
create policy "courses_select" on public.courses for select to authenticated
  using (public.get_my_role() is not null);
create policy "courses_admin_write" on public.courses for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

create policy "course_modules_select" on public.course_modules for select to authenticated
  using (public.get_my_role() is not null);
create policy "course_modules_admin_write" on public.course_modules for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Cohorts: Branch-scoped read; Super Admin writes
create policy "cohorts_select" on public.cohorts for select to authenticated
  using (public.can_access_branch(branch_id));
create policy "cohorts_admin_write" on public.cohorts for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Trainees: Strict branch-scoped CRUD
create policy "trainees_branch_access" on public.trainees for all to authenticated
  using (public.can_access_branch(branch_id))
  with check (public.can_access_branch(branch_id));

-- Enrollments: Strict branch-scoped CRUD
create policy "enrollments_branch_access" on public.enrollments for all to authenticated
  using (public.can_access_branch(branch_id))
  with check (public.can_access_branch(branch_id));

-- Attendance: Strict branch-scoped CRUD
create policy "attendance_branch_access" on public.attendance_records for all to authenticated
  using (public.can_access_branch(branch_id))
  with check (public.can_access_branch(branch_id));

-- Module Progress: Strict branch-scoped CRUD
create policy "module_progress_branch_access" on public.module_progress for all to authenticated
  using (public.can_access_branch(branch_id))
  with check (public.can_access_branch(branch_id));

-- Trainer Feedback: Strict branch-scoped CRUD
create policy "trainer_feedback_branch_access" on public.trainer_feedback for all to authenticated
  using (public.can_access_branch(branch_id))
  with check (public.can_access_branch(branch_id));

-- Trainee Feedback: Branch-scoped read only; inserts happen via secure public RPC
create policy "trainee_feedback_select" on public.trainee_feedback for select to authenticated
  using (public.can_access_branch(branch_id));
create policy "trainee_feedback_admin_delete" on public.trainee_feedback for delete to authenticated
  using (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 7. PUBLIC TRAINEE FEEDBACK RPCs (No direct anon access to core tables)
-- ----------------------------------------------------------------------------
create or replace function public.get_cohort_feedback_info(p_feedback_token uuid)
returns table (
  cohort_name text,
  course_title text,
  branch_name text,
  is_feedback_open boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.name as cohort_name,
    cr.title as course_title,
    b.name as branch_name,
    c.is_feedback_open
  from public.cohorts c
  join public.courses cr on cr.id = c.course_id
  join public.branches b on b.id = c.branch_id
  where c.feedback_token = p_feedback_token
    and c.is_active = true
  limit 1;
$$;

create or replace function public.submit_public_trainee_feedback(
  p_feedback_token uuid,
  p_is_anonymous boolean,
  p_trainee_code_optional text,
  p_trainer_rating smallint,
  p_venue_rating smallint,
  p_overall_rating smallint,
  p_comments text,
  p_challenges text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cohort_id uuid;
  v_branch_id uuid;
  v_open boolean;
  v_new_id uuid;
begin
  select id, branch_id, is_feedback_open
  into v_cohort_id, v_branch_id, v_open
  from public.cohorts
  where feedback_token = p_feedback_token
    and is_active = true;

  if v_cohort_id is null then
    raise exception 'Invalid feedback link';
  end if;

  if not v_open then
    raise exception 'Feedback submission is closed for this cohort';
  end if;

  insert into public.trainee_feedback (
    cohort_id,
    branch_id,
    is_anonymous,
    trainee_code_optional,
    trainer_rating,
    venue_rating,
    overall_rating,
    comments,
    challenges
  ) values (
    v_cohort_id,
    v_branch_id,
    coalesce(p_is_anonymous, true),
    case when coalesce(p_is_anonymous, true) then null else nullif(btrim(p_trainee_code_optional), '') end,
    p_trainer_rating,
    p_venue_rating,
    p_overall_rating,
    nullif(btrim(p_comments), ''),
    nullif(btrim(p_challenges), '')
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;

grant execute on function public.get_cohort_feedback_info(uuid) to anon, authenticated;
grant execute on function public.submit_public_trainee_feedback(uuid, boolean, text, smallint, smallint, smallint, text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. REPORTING VIEW (security_invoker = true ensures RLS is strictly enforced)
-- ----------------------------------------------------------------------------
create or replace view public.v_enrollment_summary
with (security_invoker = true)
as
select
  e.id as enrollment_id,
  e.branch_id,
  b.code as branch_code,
  b.name as branch_name,
  e.cohort_id,
  c.name as cohort_name,
  c.start_date,
  c.end_date,
  cr.id as course_id,
  cr.title as course_title,
  t.id as trainee_id,
  t.trainee_code,
  t.full_name as trainee_name,
  t.gender,
  t.age,
  t.phone,
  e.status,
  e.enrolled_at,
  e.completed_at,
  coalesce(mod_totals.total_modules, 0) as total_modules,
  coalesce(mp_stats.completed_modules, 0) as completed_modules,
  case
    when coalesce(mod_totals.total_modules, 0) = 0 then 0
    else round((coalesce(mp_stats.completed_modules, 0)::numeric / mod_totals.total_modules) * 100, 1)
  end as progress_percent,
  mp_stats.avg_practical_score,
  mp_stats.avg_theoretical_score,
  coalesce(att_stats.total_sessions, 0) as total_attendance_sessions,
  coalesce(att_stats.present_sessions, 0) as present_sessions
from public.enrollments e
join public.branches b on b.id = e.branch_id
join public.cohorts c on c.id = e.cohort_id
join public.courses cr on cr.id = c.course_id
join public.trainees t on t.id = e.trainee_id
left join (
  select course_id, count(*)::integer as total_modules
  from public.course_modules
  group by course_id
) mod_totals on mod_totals.course_id = cr.id
left join (
  select
    enrollment_id,
    count(*) filter (where is_completed)::integer as completed_modules,
    round(avg(practical_score), 1) as avg_practical_score,
    round(avg(theoretical_score), 1) as avg_theoretical_score
  from public.module_progress
  group by enrollment_id
) mp_stats on mp_stats.enrollment_id = e.id
left join (
  select
    enrollment_id,
    count(*)::integer as total_sessions,
    count(*) filter (where status in ('present', 'late'))::integer as present_sessions
  from public.attendance_records
  group by enrollment_id
) att_stats on att_stats.enrollment_id = e.id;

-- ----------------------------------------------------------------------------
-- 9. STORAGE BUCKET & BRANCH-SCOPED PHOTO POLICIES
-- Path convention: trainee-photos/<branch_id>/<trainee_id>.<ext>
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('trainee-photos', 'trainee-photos', false)
on conflict (id) do nothing;

create policy "trainee_photos_read"
on storage.objects for select to authenticated
using (
  bucket_id = 'trainee-photos'
  and (
    public.is_super_admin()
    or (storage.foldername(name))[1] = public.get_my_branch_id()::text
  )
);

create policy "trainee_photos_insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'trainee-photos'
  and (
    public.is_super_admin()
    or (storage.foldername(name))[1] = public.get_my_branch_id()::text
  )
);

create policy "trainee_photos_update"
on storage.objects for update to authenticated
using (
  bucket_id = 'trainee-photos'
  and (
    public.is_super_admin()
    or (storage.foldername(name))[1] = public.get_my_branch_id()::text
  )
);

create policy "trainee_photos_delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'trainee-photos'
  and (
    public.is_super_admin()
    or (storage.foldername(name))[1] = public.get_my_branch_id()::text
  )
);