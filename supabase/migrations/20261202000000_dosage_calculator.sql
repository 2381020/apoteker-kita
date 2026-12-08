-- Dosage calculator reference schema.
-- Additive migration: existing medication data is preserved.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'dosage_verification_status') then
    create type public.dosage_verification_status as enum (
      'terverifikasi',
      'perlu_tinjauan',
      'referensi_tidak_tersedia'
    );
  end if;
end
$$;

alter table public.medications
  add column if not exists active_ingredient text not null default '',
  add column if not exists drug_class text not null default '';

create index if not exists medications_name_idx on public.medications (lower(name));
create index if not exists medications_generic_name_idx on public.medications (lower(generic_name));

create table if not exists public.medication_references (
  id uuid primary key default gen_random_uuid(),
  source_name text not null,
  source_url text,
  publication_year integer,
  reviewed_at timestamptz,
  reviewed_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.medication_forms (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references public.medications (id) on delete cascade,
  dosage_form text not null,
  route text not null default '',
  concentration_value numeric,
  concentration_unit text,
  concentration_volume numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint medication_forms_concentration_check check (
    (concentration_value is null and concentration_volume is null)
    or (
      concentration_value is not null
      and concentration_value > 0
      and concentration_volume is not null
      and concentration_volume > 0
    )
  )
);

create index if not exists medication_forms_medication_id_idx
  on public.medication_forms (medication_id);

create table if not exists public.medication_indications (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references public.medications (id) on delete cascade,
  indication_name text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  constraint medication_indications_unique unique (medication_id, indication_name)
);

create index if not exists medication_indications_medication_id_idx
  on public.medication_indications (medication_id);

create table if not exists public.medication_dosages (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references public.medications (id) on delete cascade,
  indication_id uuid references public.medication_indications (id) on delete set null,
  age_min numeric,
  age_max numeric,
  age_unit text check (age_unit is null or age_unit in ('hari', 'bulan', 'tahun')),
  dose_value numeric not null check (dose_value > 0),
  dose_unit text not null check (
    dose_unit in ('mg/kgBB/dosis', 'mg/kgBB/hari', 'mg/dosis', 'mg/hari')
  ),
  frequency integer not null check (frequency > 0 and frequency <= 365),
  max_single_dose numeric check (max_single_dose is null or max_single_dose >= 0),
  max_daily_dose numeric check (max_daily_dose is null or max_daily_dose >= 0),
  special_instructions text not null default '',
  verification_status public.dosage_verification_status not null default 'perlu_tinjauan',
  reference_id uuid references public.medication_references (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists medication_dosages_medication_id_idx
  on public.medication_dosages (medication_id);
create index if not exists medication_dosages_indication_id_idx
  on public.medication_dosages (indication_id);
create index if not exists medication_dosages_verification_status_idx
  on public.medication_dosages (verification_status);

create table if not exists public.medication_warnings (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references public.medications (id) on delete cascade,
  warning_type text not null default 'umum',
  description text not null,
  created_at timestamptz not null default now()
);

create index if not exists medication_warnings_medication_id_idx
  on public.medication_warnings (medication_id);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'medication_references',
    'medication_forms',
    'medication_dosages'
  ]
  loop
    execute format('drop trigger if exists set_updated_at_%1$s on public.%1$s', table_name);
    execute format(
      'create trigger set_updated_at_%1$s before update on public.%1$s for each row execute function public.set_updated_at()',
      table_name
    );
  end loop;
end
$$;

alter table public.medication_references enable row level security;
alter table public.medication_forms enable row level security;
alter table public.medication_indications enable row level security;
alter table public.medication_dosages enable row level security;
alter table public.medication_warnings enable row level security;

drop policy if exists medication_references_read_all on public.medication_references;
create policy medication_references_read_all
  on public.medication_references for select
  using (true);

drop policy if exists medication_references_admin_write on public.medication_references;
create policy medication_references_admin_write
  on public.medication_references for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists medication_forms_read_all on public.medication_forms;
create policy medication_forms_read_all
  on public.medication_forms for select
  using (true);

drop policy if exists medication_forms_admin_write on public.medication_forms;
create policy medication_forms_admin_write
  on public.medication_forms for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists medication_indications_read_all on public.medication_indications;
create policy medication_indications_read_all
  on public.medication_indications for select
  using (true);

drop policy if exists medication_indications_admin_write on public.medication_indications;
create policy medication_indications_admin_write
  on public.medication_indications for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists medication_dosages_read_all on public.medication_dosages;
create policy medication_dosages_read_all
  on public.medication_dosages for select
  using (true);

drop policy if exists medication_dosages_admin_write on public.medication_dosages;
create policy medication_dosages_admin_write
  on public.medication_dosages for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists medication_warnings_read_all on public.medication_warnings;
create policy medication_warnings_read_all
  on public.medication_warnings for select
  using (true);

drop policy if exists medication_warnings_admin_write on public.medication_warnings;
create policy medication_warnings_admin_write
  on public.medication_warnings for all
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.medication_references,
  public.medication_forms,
  public.medication_indications,
  public.medication_dosages,
  public.medication_warnings
to anon, authenticated;

grant insert, update, delete on public.medication_references,
  public.medication_forms,
  public.medication_indications,
  public.medication_dosages,
  public.medication_warnings
to authenticated;

grant all on public.medication_references,
  public.medication_forms,
  public.medication_indications,
  public.medication_dosages,
  public.medication_warnings
to service_role;
