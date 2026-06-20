-- =============================================================
--  Slugs amigables para el link público (/p/ana-torres)
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

alter table public.professionals add column if not exists slug text;

-- "Dra. Ana Torres" -> "dra-ana-torres" (sin acentos, solo a-z0-9 y guiones)
create or replace function public.slugify(v text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(lower(coalesce(v, '')), 'áéíóúüñàèìòùç', 'aeiouunaeiouc'),
    '[^a-z0-9]+', '-', 'g'
  ));
$$;

-- Devuelve un slug libre (agrega -2, -3… si ya existe)
create or replace function public.next_slug(base text)
returns text language plpgsql stable as $$
declare
  s text := nullif(base, '');
  candidate text;
  n int := 1;
begin
  if s is null then s := 'profesional'; end if;
  candidate := s;
  while exists (select 1 from public.professionals where slug = candidate) loop
    n := n + 1;
    candidate := s || '-' || n;
  end loop;
  return candidate;
end;
$$;

create unique index if not exists professionals_slug_key
  on public.professionals (slug) where slug is not null;

-- Asigna slug automáticamente al crear un profesional
create or replace function public.set_professional_slug()
returns trigger language plpgsql as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := public.next_slug(public.slugify(new.name));
  end if;
  return new;
end;
$$;

drop trigger if exists set_professional_slug on public.professionals;
create trigger set_professional_slug
  before insert on public.professionals
  for each row execute function public.set_professional_slug();

-- Rellena los slugs de los profesionales existentes
do $$
declare r record;
begin
  for r in select id, name from public.professionals where slug is null loop
    update public.professionals
      set slug = public.next_slug(public.slugify(r.name))
      where id = r.id;
  end loop;
end $$;
