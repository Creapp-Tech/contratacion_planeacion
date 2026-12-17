-- 0063_ubicaciones_paises_departamentos_municipios.sql
-- Filtros dependientes Pais -> Departamento -> Municipio para sedes, contratos,
-- capacidad instalada y planeacion.
--
-- Crea tablas propias de paises, departamentos y municipios, agrega columnas FK
-- a sedes y sedes_relacion_filtros, hace un backfill conservador por nombre y
-- siembra el catalogo inicial (paises de configuracion + departamentos de
-- Colombia y sus municipios cabeceras).

begin;

-- ============ paises ============
create table if not exists public.paises (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  codigo_iso text,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.paises is 'Catalogo de paises para filtros de ubicacion dependientes.';
comment on column public.paises.nombre is 'Nombre del pais.';
comment on column public.paises.codigo_iso is 'Codigo ISO 3166-1 alpha-2 (ej. CO, PE, DO).';

create trigger paises_set_updated_at
  before update on public.paises
  for each row execute function private.set_updated_at();

-- ============ departamentos ============
create table if not exists public.departamentos (
  id uuid primary key default gen_random_uuid(),
  pais_id uuid not null references public.paises(id) on delete restrict,
  nombre text not null,
  codigo_dane text,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pais_id, nombre)
);

comment on table public.departamentos is 'Catalogo de departamentos dependiente de pais.';
comment on column public.departamentos.pais_id is 'Pais al que pertenece el departamento.';
comment on column public.departamentos.codigo_dane is 'Codigo DANE del departamento (Colombia).';

create index departamentos_pais_idx on public.departamentos (pais_id);
create index departamentos_activo_idx on public.departamentos (activo);

create trigger departamentos_set_updated_at
  before update on public.departamentos
  for each row execute function private.set_updated_at();

-- ============ municipios ============
create table if not exists public.municipios (
  id uuid primary key default gen_random_uuid(),
  departamento_id uuid not null references public.departamentos(id) on delete restrict,
  nombre text not null,
  codigo_dane text,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (departamento_id, nombre)
);

comment on table public.municipios is 'Catalogo de municipios dependiente de departamento.';
comment on column public.municipios.departamento_id is 'Departamento al que pertenece el municipio.';
comment on column public.municipios.codigo_dane is 'Codigo DANE del municipio (Colombia).';

create index municipios_departamento_idx on public.municipios (departamento_id);
create index municipios_activo_idx on public.municipios (activo);

create trigger municipios_set_updated_at
  before update on public.municipios
  for each row execute function private.set_updated_at();

-- ============ RLS ============
alter table public.paises enable row level security;
alter table public.departamentos enable row level security;
alter table public.municipios enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['paises', 'departamentos', 'municipios']
  loop
    execute format(
      'create policy if not exists %I on public.%I for select to authenticated using (true)',
      t || '_select_authenticated', t
    );
    execute format(
      'create policy if not exists %I on public.%I for insert to authenticated with check ((select private.is_rol(''superadmin'')))',
      t || '_insert_admin', t
    );
    execute format(
      'create policy if not exists %I on public.%I for update to authenticated using ((select private.is_rol(''superadmin''))) with check ((select private.is_rol(''superadmin'')))',
      t || '_update_admin', t
    );
    execute format(
      'create policy if not exists %I on public.%I for delete to authenticated using ((select private.is_rol(''superadmin'')))',
      t || '_delete_admin', t
    );
  end loop;
end;
$$;

-- ============ FK en sedes ============
alter table public.sedes
  add column if not exists pais_id uuid references public.paises(id) on delete restrict;

alter table public.sedes
  add column if not exists departamento_id uuid references public.departamentos(id) on delete restrict;

alter table public.sedes
  add column if not exists municipio_id uuid references public.municipios(id) on delete restrict;

create index if not exists sedes_pais_idx on public.sedes (pais_id);
create index if not exists sedes_departamento_id_idx on public.sedes (departamento_id);
create index if not exists sedes_municipio_id_idx on public.sedes (municipio_id);

comment on column public.sedes.pais_id is 'Pais de la sede (catalogo public.paises).';
comment on column public.sedes.departamento_id is 'Departamento de la sede (catalogo public.departamentos).';
comment on column public.sedes.municipio_id is 'Municipio de la sede (catalogo public.municipios).';

-- ============ FK en sedes_relacion_filtros ============
alter table public.sedes_relacion_filtros
  add column if not exists pais_id uuid references public.paises(id) on delete restrict;

alter table public.sedes_relacion_filtros
  add column if not exists departamento_id uuid references public.departamentos(id) on delete restrict;

alter table public.sedes_relacion_filtros
  add column if not exists municipio_id uuid references public.municipios(id) on delete restrict;

create index if not exists sedes_relacion_filtros_pais_id_idx on public.sedes_relacion_filtros (pais_id);
create index if not exists sedes_relacion_filtros_departamento_id_idx on public.sedes_relacion_filtros (departamento_id);
create index if not exists sedes_relacion_filtros_municipio_id_idx on public.sedes_relacion_filtros (municipio_id);

comment on column public.sedes_relacion_filtros.pais_id is 'Pais de la relacion de filtros.';
comment on column public.sedes_relacion_filtros.departamento_id is 'Departamento de la relacion de filtros.';
comment on column public.sedes_relacion_filtros.municipio_id is 'Municipio de la relacion de filtros.';

-- ============ Backfill conservador por nombre ============
-- Iguala los valores de texto existentes a los nuevos catalogos sin romper
-- datos: si no hay coincidencia, la columna FK queda null.

-- Paises en sedes
update public.sedes s
set pais_id = p.id
from public.paises p
where s.pais_id is null
  and s.pais is not null
  and lower(trim(s.pais)) = lower(trim(p.nombre));

-- Departamentos en sedes (solo Colombia por ahora; el nombre es unico global en este seed)
update public.sedes s
set departamento_id = d.id
from public.departamentos d
join public.paises p on p.id = d.pais_id
where s.departamento_id is null
  and s.departamento is not null
  and lower(trim(s.departamento)) = lower(trim(d.nombre));

-- Municipios en sedes
update public.sedes s
set municipio_id = m.id
from public.municipios m
join public.departamentos d on d.id = m.departamento_id
where s.municipio_id is null
  and s.municipio is not null
  and lower(trim(s.municipio)) = lower(trim(m.nombre))
  and (
    s.departamento_id = d.id
    or (
      s.departamento_id is null
      and lower(trim(coalesce(s.departamento, ''))) = lower(trim(d.nombre))
    )
  );

-- Paises en sedes_relacion_filtros (texto departamento/municipio no tiene pais directo;
-- se resuelve el pais del departamento cuando se conoce)
update public.sedes_relacion_filtros srf
set pais_id = p.id
from public.paises p
where srf.pais_id is null;

-- Departamentos y municipios en sedes_relacion_filtros por nombre
update public.sedes_relacion_filtros srf
set departamento_id = d.id,
    municipio_id = m.id
from public.departamentos d
join public.paises p on p.id = d.pais_id
left join public.municipios m
  on m.departamento_id = d.id
  and srf.municipio is not null
  and lower(trim(srf.municipio)) = lower(trim(m.nombre))
where srf.departamento_id is null
  and srf.departamento is not null
  and lower(trim(srf.departamento)) = lower(trim(d.nombre));

-- Asegurar pais en relacion_filtros cuando ya se resolvio departamento
update public.sedes_relacion_filtros srf
set pais_id = d.pais_id
from public.departamentos d
where srf.departamento_id = d.id
  and srf.pais_id is null;

-- ============ Seed inicial: paises ============
insert into public.paises (nombre, codigo_iso) values
  ('Colombia', 'CO'),
  ('Peru', 'PE'),
  ('Republica Dominicana', 'DO')
on conflict (nombre) do nothing;

-- ============ Seed inicial: departamentos de Colombia ============
with co as (
  select id from public.paises where nombre = 'Colombia' limit 1
)
insert into public.departamentos (pais_id, nombre, codigo_dane)
select co.id, d.nombre, d.codigo_dane
from co
cross join (values
  ('Amazonas', '91'),
  ('Antioquia', '05'),
  ('Arauca', '81'),
  ('Atlantico', '08'),
  ('Bogota D.C.', '11'),
  ('Bolivar', '13'),
  ('Boyaca', '15'),
  ('Caldas', '17'),
  ('Caqueta', '18'),
  ('Casanare', '85'),
  ('Cauca', '19'),
  ('Cesar', '20'),
  ('Choco', '27'),
  ('Cordoba', '23'),
  ('Cundinamarca', '25'),
  ('Guainia', '94'),
  ('Guaviare', '95'),
  ('Huila', '41'),
  ('La Guajira', '44'),
  ('Magdalena', '47'),
  ('Meta', '50'),
  ('Narino', '52'),
  ('Norte de Santander', '54'),
  ('Putumayo', '86'),
  ('Quindio', '63'),
  ('Risaralda', '66'),
  ('San Andres y Providencia', '88'),
  ('Santander', '68'),
  ('Sucre', '70'),
  ('Tolima', '73'),
  ('Valle del Cauca', '76'),
  ('Vaupes', '97'),
  ('Vichada', '99')
) as d(nombre, codigo_dane)
on conflict (pais_id, nombre) do nothing;

-- ============ Seed inicial: municipios cabeceras (al menos uno por departamento) ============
with co as (
  select id from public.paises where nombre = 'Colombia' limit 1
), dptos as (
  select d.id as departamento_id, d.nombre as departamento
  from public.departamentos d
  join public.paises p on p.id = d.pais_id
  where p.nombre = 'Colombia'
)
insert into public.municipios (departamento_id, nombre, codigo_dane)
select d.departamento_id, m.nombre, m.codigo_dane
from dptos d
cross join (values
  ('Amazonas', 'Leticia'),
  ('Antioquia', 'Medellin'),
  ('Arauca', 'Arauca'),
  ('Atlantico', 'Barranquilla'),
  ('Bogota D.C.', 'Bogota'),
  ('Bolivar', 'Cartagena'),
  ('Boyaca', 'Tunja'),
  ('Caldas', 'Manizales'),
  ('Caqueta', 'Florencia'),
  ('Casanare', 'Yopal'),
  ('Cauca', 'Popayan'),
  ('Cesar', 'Valledupar'),
  ('Choco', 'Quibdo'),
  ('Cordoba', 'Monteria'),
  ('Cundinamarca', 'Facatativa'),
  ('Guainia', 'Inirida'),
  ('Guaviare', 'San Jose del Guaviare'),
  ('Huila', 'Neiva'),
  ('La Guajira', 'Riohacha'),
  ('Magdalena', 'Santa Marta'),
  ('Meta', 'Villavicencio'),
  ('Narino', 'Pasto'),
  ('Norte de Santander', 'Cucuta'),
  ('Putumayo', 'Mocoa'),
  ('Quindio', 'Armenia'),
  ('Risaralda', 'Pereira'),
  ('San Andres y Providencia', 'San Andres'),
  ('Santander', 'Bucaramanga'),
  ('Sucre', 'Sincelejo'),
  ('Tolima', 'Ibague'),
  ('Valle del Cauca', 'Cali'),
  ('Vaupes', 'Mitú'),
  ('Vichada', 'Puerto Carreno')
) as m(departamento, nombre, codigo_dane)
where lower(trim(d.departamento)) = lower(trim(m.departamento))
on conflict (departamento_id, nombre) do nothing;

commit;

notify pgrst, 'reload schema';
