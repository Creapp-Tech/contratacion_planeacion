# 02 — Migraciones de base de datos

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Fase:** 2 — Persistencia y gestión de planeaciones IPS  
**Tarea:** T2 — Crear migraciones de base de datos  
**Estado:** Archivos preparados (pendiente de ejecución en Supabase)  
**Fecha:** 16 de diciembre de 2026

---

## 1. Resumen

Se crean 5 migraciones siguiendo la secuencia existente (`0058` a `0062`), con el patrón idempotente del proyecto (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ON CONFLICT DO NOTHING`). No se usan operaciones destructivas (`DROP TABLE`, `DROP COLUMN`, `TRUNCATE`).

| Migración | Contenido | Dependencia |
|---|---|---|
| `0058_versionar_usuarios_regionales.sql` | Versionar tablas `usuarios` y `regionales` con enums `usuario_rol`, `usuario_estado`. | Ninguna |
| `0059_alter_planeaciones.sql` | ALTER de `planeaciones`: agregar `sede_id`, `responsable_id`, `estado`, `version`, `version_anterior_id`, `descripcion`, `observaciones`; reemplazar RLS permisivo por políticas restringidas. | `0058` |
| `0060_crear_escenarios_poblacion.sql` | Crear `escenarios_poblacion` y `planeacion_poblacion`. | `0059`, `0058` |
| `0061_crear_formatos_area_indicadores.sql` | Crear `formatos_area` e `indicadores`. | `0058` |
| `0062_crear_planeacion_areas_resultados.sql` | Crear `planeacion_areas` y `planeacion_resultados`. | `0059`, `0061` |

> **Estado:** Los archivos SQL se preparan en `supabase/migrations/`. Antes de aplicarlos, validar compatibilidad en entorno de desarrollo de Supabase (rama de desarrollo). No afirmar que fueron ejecutadas hasta que se confirmen aplicadas.

---

## 2. Archivos SQL (preparados)

### 2.1 `0058_versionar_usuarios_regionales.sql`

Crea (si no existen) las tablas `usuarios` y `regionales` con sus enums, FKs, índices, triggers `set_updated_at` y políticas RLS. Usa DO blocks para crear enums de forma idempotente (Postgres no tiene `CREATE TYPE IF NOT EXISTS`).

### 2.2 `0059_alter_planeaciones.sql`

ALTER de la tabla existente `planeaciones` (0 registros, sin uso real):
- Agregar columnas: `sede_id` (FK a `sedes.id`), `responsable_id` (FK a `usuarios.id`), `estado` (CHECK valores válidos), `version` (text), `version_anterior_id` (self-FK nullable), `descripcion` (text), `observaciones` (text).
- Reemplazar políticas RLS permisivas por políticas restringidas por propietario y alcance regional.
- Índices en `sede_id`, `responsable_id`, `estado`, `version_anterior_id`.

### 2.3 `0060_crear_escenarios_poblacion.sql`

Crear `escenarios_poblacion` y `planeacion_poblacion` con FKs, UNIQUE constraints, CHECK constraints (poblaciones >= 0), índices y RLS.

### 2.4 `0061_crear_formatos_area_indicadores.sql`

Crear `formatos_area` e `indicadores` con FKs, índices, triggers `set_updated_at` y RLS.

### 2.5 `0062_crear_planeacion_areas_resultados.sql`

Crear `planeacion_areas` y `planeacion_resultados` con FKs, UNIQUE constraints, CHECK constraints, índices y RLS.

---

## 3. Reglas aplicadas

- No operaciones destructivas.
- No modificar tablas maestras existentes excepto `planeaciones` (ALTER aprobado).
- RLS habilitado en todas las tablas nuevas.
- No usar `service_role` en el cliente de escritura.
- Triggers `set_updated_at` para campos de auditoría (`updated_at`).
- Comentarios en tablas y columnas.
- Índices para FKs y consultas frecuentes.

---

## 4. Validación antes de aplicar

1. Ejecutar en rama de desarrollo de Supabase (`supabase branch create`).
2. Verificar que no haya errores de ejecución.
3. Verificar que las consultas existentes del módulo de capacidad siguen funcionando.
4. Verificar que los conteos de registros de tablas existentes no cambian.
5. Revisar que no haya `DROP`, `TRUNCATE`, `ALTER TABLE ... DROP COLUMN`.

---

## 5. Plan de retroceso

Como las migraciones son solo aditivas (CREATE TABLE, ADD COLUMN), el rollback consiste en no aplicar las migraciones nuevas si hay error. Si ya se aplicaron, no se eliminan las tablas nuevas (no hay datos productivos que perder), solo se ignora su uso hasta que estén validadas.

---