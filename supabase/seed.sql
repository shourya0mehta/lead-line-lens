-- Lead Line Lens: model estimates for every line the city lists as unknown.
-- Paste into the Supabase SQL editor and run. Re-run it after retraining to refresh the numbers.
-- Source: data/estimates.csv, written by scripts/model/pipeline.py and published in the public GitHub repo.

create table if not exists public.lead_estimates (
  bbl text primary key check (bbl ~ '^[1-5][0-9]{9}$'),
  p_lead smallint not null check (p_lead between 0 and 100),   -- chance the line is lead, in percent
  year_built smallint,                                          -- from PLUTO, when known
  near_lead smallint not null check (near_lead between 0 and 10), -- lead lines among the 10 nearest checked lines
  model_version text not null default '2026-12-01'
);

-- Row level security: anyone can read with the publishable key, nobody can write with it.
-- There are no insert, update or delete policies, so only the dashboard (service role) can change rows.
alter table public.lead_estimates enable row level security;
drop policy if exists "Estimates are public to read" on public.lead_estimates;
create policy "Estimates are public to read" on public.lead_estimates
  for select to anon, authenticated using (true);
grant select on public.lead_estimates to anon, authenticated;

-- Load the CSV straight from GitHub with the http extension.
create extension if not exists http with schema extensions;
select extensions.http_set_curlopt('CURLOPT_TIMEOUT', '60');

truncate public.lead_estimates;
insert into public.lead_estimates (bbl, p_lead, year_built, near_lead)
select split_part(line, ',', 1),
       split_part(line, ',', 2)::smallint,
       nullif(split_part(line, ',', 3), '')::smallint,
       split_part(line, ',', 4)::smallint
from regexp_split_to_table(
       (select content from extensions.http_get('https://raw.githubusercontent.com/shourya0mehta/lead-line-lens/main/data/estimates.csv')),
       E'\n'
     ) with ordinality as t(line, n)
where n > 1 and line <> '';

select count(*) as rows_loaded, round(avg(p_lead), 1) as average_estimate from public.lead_estimates;
