# 00 — Revisión de Fase 1

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Fase:** 2 — Persistencia y gestión de planeaciones IPS  
**Estado:** Revisión completada  
**Fecha:** 16 de diciembre de 2026

---

## 1. Propósito

Este documento registra la revisión de los entregables de la Fase 1 antes de iniciar la implementación de la Fase 2, tal como exige el punto 3 del prompt de la fase. Se identifican:

1. Decisiones aprobadas para el modelo de datos.
2. Tablas que pueden reutilizarse.
3. Tablas que deben crearse.
4. Restricciones de seguridad.
5. Problemas que bloquean la implementación.
6. Convenciones de migración.
7. Compatibilidad del modelo propuesto con la base de datos real.

No se inventan decisiones que no estén documentadas en la Fase 1.

---

## 2. Decisiones aprobadas en la Fase 1

Tomadas de `08-modelo-datos-objetivo.md`, `02-inventario-base-datos.md`, `07-auditoria-seguridad.md`, `09-estrategia-migraciones.md` y `03-fuentes-oficiales.md`.

| # | Decisión | Origen |
|---|----------|--------|
| D1 | No reutilizar automáticamente la tabla `planeaciones` existente sin verificar compatibilidad. | 08, 02, 07, 09 |
| D2 | No duplicar catálogos existentes (`sedes`, `areas_catalogo`, `regimenes`, `aseguradores_eps`, `servicios`, `frecuencias`). Reutilizar mediante FK. | 08 |
| D3 | Separar datos maestros de datos históricos: catálogos en tablas existentes; datos de planeación (versiones, escenarios, resultados) en nuevas tablas con versionamiento. | 08 |
| D4 | No crear una página independiente por área. | 08 |
| D5 | Tabla `planeaciones` no se reutiliza automáticamente: carece de migración, FK a `sedes`, `estado`, `responsable_id`, versionamiento; tiene RLS permisivo. | 02, 07, 09 |
| D6 | `usuarios` y `regionales` existen en Supabase pero no tienen migración versionada. | 02, 09 |
| D7 | Numeración de migraciones continua la secuencia existente: `0058_...`, `0059_...`, etc. | 09 |
| D8 | Migraciones idempotentes (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ON CONFLICT DO NOTHING`). | 01, 09 |
| D9 | RLS habilitado en todas las tablas nuevas; SELECT para `authenticated`, escritura restringida. | 01, 09 |
| D10 | Triggers `set_updated_at` para campos de auditoría. | 01, 09 |
| D11 | No operaciones destructivas (`DROP TABLE`, `DROP COLUMN`, `TRUNCATE`). | 01, 02, 09 |
| D12 | No modificar tablas maestras existentes salvo necesidad aprobada. | 05 (Tareas atómicas) |

---

## 3. Tablas que pueden reutilizarse

Tomadas de `02-inventario-base-datos.md` (sección 1) y `09-estrategia-migraciones.md` (sección 4).

| Tabla | Registros | Uso en Fase 2 | Origen |
|---|---|---|---|
| `sedes` | 103 | FK `planeaciones.sede_id`; fuente de nombre, regional, departamento, municipio, marca, capacidad_usuarios. | Existente (mig 0001) |
| `areas_catalogo` | 35 | FK `planeacion_areas.area_id` y `planeacion_resultados.area_id`. | Existente (mig 0001, 0002) |
| `area_categorias` | 9 | Categorización de áreas. | Existente (mig 0001) |
| `sedes_areas` | 1068 | Fuente de cantidad física (`cantidad`) y cantidad habilitada (`cantidad_habilitada`) por sede+área. | Existente (mig 0001, 0002, 0010) |
| `poblacion_aseguradora` | 97 | Fuente de población actual por asegurador+régimen (`poblacion_activa`, `poblacion_pagada`, `poblacion_certificada`). No se modifica. | Existente (mig 0003, 0007, 0008, 0009) |
| `regimenes` | 6 | FK `planeacion_poblacion.regimen_id`. | Existente (mig 0006) |
| `aseguradores_eps` | 18 | FK `planeacion_poblacion.asegurador_eps_id`. | Existente (mig 0001) |
| `usuarios` | 16 | FK `planeaciones.responsable_id` (una vez versionada en mig 0058). | Sin migración (ver D6) |
| `regionales` | 11 | Alcance regional del usuario (una vez versionada en mig 0058). | Sin migración (ver D6) |

---

## 4. Tablas que deben crearse

Tomadas de `08-modelo-datos-objetivo.md` (sección 3) y `09-estrategia-migraciones.md` (sección 6), ajustadas a las decisiones del usuario en la revisión de Fase 2.

| Tabla | Propósito | Tipo |
|---|---|---|
| `planeaciones` (ALTER existente) | Entidad principal de planeación. Se ALTERA la tabla existente para agregar `sede_id`, `responsable_id`, `estado`, `version`, `version_anterior_id`, `descripcion`, `observaciones`, `fecha_creacion`, `fecha_actualizacion`. | Nueva / ajustada |
| `escenarios_poblacion` | Tipos de escenario por planeación (actual, nueva, consolidada). | Nueva |
| `planeacion_poblacion` | Desglose de población por asegurador y régimen para cada escenario. Guarda `poblacion_activa` (snapshot), `poblacion_nueva` (editable) y `poblacion_consolidada` (calculada). | Nueva |
| `planeacion_areas` | Áreas de una planeación con valores físicos de referencia (cantidad física, cantidad habilitada, fecha de captura). Snapshot del inventario maestro de `sedes_areas`. | Nueva |
| `formatos_area` | Formato estándar reutilizable por área (para fases futuras; se crea ahora para completar el modelo objetivo). | Nueva |
| `indicadores` | Catálogo parametrizable de indicadores y reglas (para fases futuras; se crea ahora para completar el modelo objetivo). | Nueva |
| `planeacion_resultados` | Resultados de dimensionamiento por área y formato (para fases futuras; se crea ahora para completar el modelo objetivo). | Nueva |
| `usuarios` (migración 0058) | Versionar tabla existente sin migración. | Nueva (versión) |
| `regionales` (migración 0058) | Versionar tabla existente sin migración. | Nueva (versión) |

> Nota: `formatos_area`, `indicadores` y `planeacion_resultados` se crean en Fase 2 para completar el modelo objetivo aprobado (Tarea 8 de Fase 1), aunque su uso funcional pleno (motor de indicadores) corresponde a Fase 3.

---

## 5. Restricciones de seguridad

Tomadas de `07-auditoria-seguridad.md` y `01-arquitectura-actual.md`.

### 5.1 Roles y autorización

| Rol | Puede acceder planeación | Puede editar planeacion | Alcance |
|---|---|---|---|
| `superadmin` | Sí | Sí | Todo |
| `ceo` | Sí | No | Todo (solo lectura) |
| `cfo` | Sí | No | Todo (solo lectura) |
| `gerente_general` | Sí | No | Todo (solo lectura) |
| `gerente_nacional` | Sí | No | Todo (solo lectura) |
| `director_nacional` | Sí | No | Todo (solo lectura) |
| `gerente_regional` | Sí | Sí | Regional |
| `analista_contratacion` | No | No | — |
| `juridica` | No | No | — |
| `profesional_planeacion` | Sí | No | Todo (solo lectura) |

Funciones existentes en `lib/constants/roles.ts`:
- `puedeAccederPlaneacion(rol)` — lectura del módulo.
- `puedeEditarPlaneacion(rol)` — escritura (solo `superadmin` o `gerente_regional`).
- `puedeVerTodoModulos(rol)` — solo lectura global.
- `alcanceTotal(rol)` — ver todo vs alcance regional.

Guards existentes en `lib/auth/session.ts`:
- `requireAccesoPlaneacion()` — lectura del módulo.
- `requireEditorPlaneacion()` — escritura (crear/editar/eliminar).
- `requireAlcancePlaneacion()` — acceso + alcance regional.

### 5.2 RLS actual de `planeaciones` (problema crítico)

| Política | Comando | Rol | Condición |
|---|---|---|---|
| `planeaciones_select_authenticated` | SELECT | authenticated | `true` |
| `planeaciones_insert_authenticated` | INSERT | authenticated | `true` |
| `planeaciones_update_authenticated` | UPDATE | authenticated | `true` |
| `planeaciones_delete_authenticated` | DELETE | authenticated | `true` |

**Problema:** cualquier usuario autenticado puede CRUD sobre cualquier fila. Fase 2 reemplaza estas políticas por políticas restringidas por propietario y alcance regional.

### 5.3 RLS propuesta para Fase 2

- `planeaciones`: SELECT para roles de planeación con filtro por regional (o todo si `alcanceTotal`); INSERT/UPDATE/DELETE para `superadmin` y `gerente_regional` con filtro por `responsable_id` / alcance regional.
- `escenarios_poblacion`, `planeacion_poblacion`, `planeacion_areas`: SELECT derivado de `planeaciones`; escritura restringida a quienes pueden editar la planeación padre.
- No se desactiva RLS. No se usa `service_role` en el cliente de escritura.

---

## 6. Problemas que bloquean la implementación

| # | Problema | Impacto | Resolución en Fase 2 |
|---|----------|---------|----------------------|
| B1 | Tabla `planeaciones` sin migración, sin FK a `sedes`, RLS permisivo, 0 registros. | Bloqueante para persistencia segura. | ALTER en mig 0059 agregando `sede_id` (FK), `responsable_id` (FK), `estado`, `version`, `version_anterior_id`, etc. Reemplazar RLS permisivo por políticas restringidas. |
| B2 | `usuarios` y `regionales` sin migración. | Riesgo de reproducibilidad en otros entornos; FK a `usuarios` no versionada. | Mig 0058 versionando ambas tablas con enums `usuario_rol` y `usuario_estado`. |
| B3 | `usuarios.id` no tiene `gen_random_uuid` por defecto en BD real. | Inconsistencia con patrón de migraciones. | Documentado; mig 0058 usa `gen_random_uuid()` para nueva creación, sin alterar datos existentes. |
| B4 | No hay framework de pruebas configurado. | No hay pruebas automatizadas para Fase 2. | Pruebas funcionales manuales (escenarios A–H); se documenta como pendiente para Fase 3. |
| B5 | `poblacion_aseguradora` tiene 8 registros sin régimen/asegurador (calidad de datos). | Algunos desgloses de población actual pueden estar incompletos. | La planeación guarda snapshot de los valores existentes; no se corrigen datos maestros. |

---

## 7. Convenciones de migración

Tomadas de `01-arquitectura-actual.md` (sección 8) y `09-estrategia-migraciones.md` (sección 7).

- Directorio: `supabase/migrations/`.
- Numeración secuencial: `0058_...`, `0059_...`, `0060_...`, `0061_...`, `0062_...`.
- Idempotentes: `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, `DROP ... IF EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ON CONFLICT DO NOTHING` para seeds.
- Cada migración incluye: comentarios de propósito, definición de tablas/columnas, comentarios de columnas, índices, triggers `set_updated_at`, políticas RLS, opcionalmente seeds idempotentes.
- Funciones de ayuda: `private.is_rol(rol_nombre)`, `private.set_updated_at()` (ya existen en mig 0001).
- No operaciones destructivas. No modificar tablas maestras existentes salvo `planeaciones` (ALTER aprobado).
- Antes de aplicar, validar compatibilidad en entorno de desarrollo.

---

## 8. Compatibilidad del modelo propuesto con la base de datos real

| Aspecto | Modelo Fase 2 | BD real | Compatibilidad |
|---|---|---|---|
| `planeaciones.sede_id` → `sedes.id` | FK nueva | `sedes.id` (uuid, PK) | ✅ Compatible |
| `planeaciones.responsable_id` → `usuarios.id` | FK nueva | `usuarios.id` (uuid) | ✅ Compatible (mig 0058 versiona) |
| `planeacion_poblacion.asegurador_eps_id` → `aseguradores_eps.id` | FK nueva | `aseguradores_eps.id` (uuid, PK) | ✅ Compatible |
| `planeacion_poblacion.regimen_id` → `regimenes.id` | FK nueva | `regimenes.id` (uuid, PK) | ✅ Compatible |
| `planeacion_areas.area_id` → `areas_catalogo.id` | FK nueva | `areas_catalogo.id` (uuid, PK) | ✅ Compatible |
| `planeacion_areas.sede_id` implícito vía `planeaciones` | Relación | `sedes_areas.sede_id` → `sedes.id` | ✅ Compatible |
| `version_anterior_id` self-FK en `planeaciones` | Nueva | — | ✅ Nueva columna |
| RLS restringida por propietario/regional | Nueva | RLS actual permisivo | ✅ Se reemplaza en mig 0059 |

**Conclusión:** El modelo propuesto es compatible con el esquema real. No se requieren cambios en tablas maestras existentes excepto el ALTER de `planeaciones` (aprobado en Fase 1, decisión D5) y la versionación de `usuarios`/`regionales` (mig 0058).

---

## 9. Decisiones tomadas en la revisión de Fase 2 (pendientes de aplicar)

| # | Decisión | Valor |
|---|----------|-------|
| R1 | Tratamiento de tabla `planeaciones` | ALTER existente (no crear tabla nueva, no destruir). |
| R2 | Estrategia de versionamiento | `version_anterior_id` (self-FK nullable) + `version` (texto). Vigente se determina por cadena hacia atrás. |
| R3 | Población | `poblacion_activa` (snapshot de `poblacion_aseguradora`) + `poblacion_nueva` (editable) + `poblacion_consolidada` (calculada = activa + nueva). |
| R4 | Migración `usuarios`/`regionales` | Sí, crear mig 0058 con enums `usuario_rol`/`usuario_estado` (DO blocks para idempotencia de tipos). |
| R5 | RLS de planeaciones | Políticas por propietario (`responsable_id`) y alcance regional; lectura para roles de planeación, escritura para `superadmin`/`gerente_regional`. |
| R6 | Rutas | Mantener `/dashboard/infraestructura-personal`, `/dashboard/infraestructura-personal/nuevo`, agregar `/dashboard/infraestructura-personal/[id]`. |

---

## 10. Siguiente paso

Se procede a la Tarea 1: definir el modelo de persistencia (`01-modelo-persistencia.md`) y luego a las migraciones (Tarea 2).

---