-- 0057_servicios_cups_aseguradores_listado.sql
-- Vista de solo lectura para el módulo Aseguradores y Contratos.
--
-- Motivo: el listado resolvía los filtros en el servidor Node trayendo todos
-- los ids de servicios_cups_aseguradores y volviéndolos a enviar en un
-- `id=in.(...)`, lo que supera el límite de longitud de URL del gateway
-- (HTTP 400 con 1.848 registros) y además queda truncado por el tope de
-- 1.000 filas de PostgREST.
--
-- Esta vista aplana asegurador, contrato, CUPS de resolución y regionales
-- para que el listado, la búsqueda y los KPI se filtren, ordenen y paginen
-- en una sola consulta, sin cadenas de ids.
--
-- No modifica la tabla base, sus datos, triggers, FK ni políticas RLS.
-- `security_invoker = true` mantiene la RLS de las tablas base cuando la
-- vista se consulta con la sesión de un usuario autenticado.

begin;

create or replace view public.servicios_cups_aseguradores_listado
with (security_invoker = true) as
select
  s.id,
  s.asegurador_id,
  a.nombre_eps as asegurador,
  s.contrato_id,
  c.numero_contrato,
  c.nombre as contrato_nombre,
  s.cups_asegurador,
  s.cups_id,
  cp.codigo as cups_codigo,
  cp.nombre as cups_nombre,
  s.frecuencia_uso_contratada,
  s.cme_contratado,
  s.created_by,
  s.updated_by,
  s.created_at,
  s.updated_at,
  coalesce(reg.regionales, '{}'::text[]) as regionales
from public.servicios_cups_aseguradores s
join public.aseguradores_eps a on a.id = s.asegurador_id
join public.contratos c on c.id = s.contrato_id
left join public.cups cp on cp.id = s.cups_id
left join lateral (
  select array_agg(distinct lower(trim(r.nombre))) as regionales
  from (
    select r.nombre
    from public.regionales r
    where r.id = c.regional_id
    union
    select r.nombre
    from public.contrato_regionales cr
    join public.regionales r on r.id = cr.regional_id
    where cr.contrato_id = c.id
  ) r
  where r.nombre is not null and trim(r.nombre) <> ''
) reg on true;

comment on view public.servicios_cups_aseguradores_listado is
  'Servicios CUPS con asegurador, contrato, CUPS de resolución y regionales aplanados. Solo lectura; respeta la RLS de las tablas base (security_invoker).';

revoke all on public.servicios_cups_aseguradores_listado from anon;
grant select on public.servicios_cups_aseguradores_listado to authenticated;
grant select on public.servicios_cups_aseguradores_listado to service_role;

notify pgrst, 'reload schema';

commit;
