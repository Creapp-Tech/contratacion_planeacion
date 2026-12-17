-- 0065_sedes_areas_capacidad_fisica.sql
-- Renombra columnas de capacidad física en sedes_areas para diferenciar
-- capacidad construida vs capacidad en uso, evitando el término "habilitada".
-- No operaciones destructivas: conserva todos los registros existentes.

-- ============ Renombrar columnas ============

alter table public.sedes_areas
  rename column cantidad to cantidad_construida;

alter table public.sedes_areas
  rename column cantidad_habilitada to cantidad_en_uso;

-- ============ Ajustar constraints ============

-- cantidad_construida: entero >= 0 (antes era >= 1)
alter table public.sedes_areas
  drop constraint if exists sedes_areas_cantidad_check;

alter table public.sedes_areas
  add constraint sedes_areas_cantidad_construida_check
  check (cantidad_construida >= 0);

-- cantidad_en_uso: entero >= 0 y <= cantidad_construida
alter table public.sedes_areas
  drop constraint if exists sedes_areas_cantidad_rango_check;

alter table public.sedes_areas
  add constraint sedes_areas_cantidad_en_uso_check
  check (cantidad_en_uso >= 0 and cantidad_en_uso <= cantidad_construida);

-- ============ Columna calculada: espacios disponibles para dotación ============

alter table public.sedes_areas
  add column if not exists cantidad_disponible integer
    generated always as (cantidad_construida - cantidad_en_uso) stored;

-- ============ Comentarios de columnas ============

comment on column public.sedes_areas.cantidad_construida is
  'Número total de espacios físicos construidos para un área o servicio en la sede.';

comment on column public.sedes_areas.cantidad_en_uso is
  'Número de espacios que actualmente cuentan con la dotación o equipamiento necesario y están en uso.';

comment on column public.sedes_areas.cantidad_disponible is
  'Espacios construidos disponibles para dotación (cantidad_construida - cantidad_en_uso). Calculado automáticamente, no editable.';
