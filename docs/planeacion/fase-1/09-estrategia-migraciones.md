# 09 — Estrategia de migraciones y compatibilidad

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Entregable:** Tarea 9 — Estrategia de migraciones que no afecte datos ni funcionalidades existentes  
**Estado:** Propuesta (no se ejecutan migraciones en esta fase)  
**Fecha:** 16 de diciembre de 2026

---

## 1. Migraciones existentes

Directorio: `supabase/migrations/`

Se identificaron **57 migraciones** numeradas secuencialmente, de `0001_modulo_sedes.sql` a `0057_servicios_cups_aseguradores_listado.sql`.

**Patrón de migración:**
- Idempotente: `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, `DROP ... IF EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ON CONFLICT DO NOTHING`.
- Cada migración incluye: comentarios de propósito, definición de tablas/columnas, comentarios de columnas, índices, triggers `set_updated_at`, políticas RLS, y opcionalmente seeds idempotentes.
- Funciones de ayuda: `private.is_rol(rol_nombre)`, `private.set_updated_at()`.

**Tablas creadas por migración (ver Tarea 2, sección 5.1):**
`sedes`, `area_categorias`, `areas_catalogo`, `sedes_areas`, `aseguradores_eps`, `sedes_aseguradores`, `catalogos_opciones`, `poblacion_aseguradora`, `servicios`, `frecuencias_uso` (eliminada en 0006), `regimenes`, `frecuencias`, `frecuencias_servicios`, `grupos_servicio`, `contratos`, `contratos_sedes`, `contratos_programas`, `contratos_valores`, `ipc_nacional`, `ipc_seguimiento`, `contrato_documentos`, `contrato_regionales`, `cups`, `especialistas`, `contratos_especialistas`, `servicios_contratados_especialistas`, `sedes_servicios_especialistas`, `novedades_direccionamiento`, `historial_cambios_direccionamiento`, `servicios_cups_aseguradores`, entre otras.

---

## 2. Objetos creados directamente en Supabase (no versionados)

Las siguientes tablas existen en Supabase pero **no tienen migración** en el repositorio:

| Tabla | Registros | Uso en código | Riesgo |
|---|---|---|---|
| `usuarios` | 16 | `lib/auth/session.ts`, `lib/usuarios/queries.ts`, `app/login/actions.ts`, `app/(dashboard)/usuarios/actions.ts` | Sin migración → no reproducible en otros entornos |
| `regionales` | 11 | `lib/auth/session.ts`, `lib/regionales/queries.ts`, `app/(dashboard)/configuracion/regionales/actions.ts`, `app/(dashboard)/contratos/actions.ts`, `app/api/plantilla/plantilla-contratos/route.ts`, `app/api/contratos/cargue-masivo/route.ts`, `lib/contratos/queries.ts` | Sin migración → no reproducible |
| `planeaciones` | 0 | Sin consultas reales (solo mock) | Sin migración, RLS permisivo, sin FK a sedes |

Además, pueden existir tablas de módulos de contratos (`historial_cambios_prestadores_contratos`, `novedades_prestadores_contratos`) que requieren verificación.

---

## 3. Diferencias entre esquema real y repositorio

| Tabla | Columna | Migración | BD real | Impacto |
|---|---|---|---|---|
| `frecuencias` | `sede_id` | NOT NULL (mig 0006) | SÍ nullable | Inconsistencia: la BD permite nulos donde la migración no |
| `poblacion_aseguradora` | `asegurador_eps_id` | NOT NULL (mig 0003) | SÍ nullable | Inconsistencia similar |
| `poblacion_aseguradora` | `regimen_id` | NOT NULL (mig 0007) | SÍ nullable | Inconsistencia similar |
| `servicios` | `duracion_minutos` | Sin CHECK (mig 0004) | CHECK > 0 AND <= 1440 | Constraint existe en BD pero no en migración |
| `usuarios` | `id` | No hay migración | default NULL (no gen_random_uuid) | Sin default automático |

---

## 4. Estructuras que pueden reutilizarse

Las siguientes tablas existentes son válidas y deben reutilizarse sin cambios en la Fase 2:

| Tabla | Uso en Fase 2 |
|---|---|
| `sedes` | FK desde `planeaciones.sede_id` |
| `areas_catalogo` | FK desde `planeacion_areas.area_id` y `planeacion_resultados.area_id` |
| `area_categorias` | Categorización de áreas |
| `regimenes` | FK desde `planeacion_poblacion.regimen_id` y `indicadores.regimen_id` |
| `aseguradores_eps` | FK desde `planeacion_poblacion.asegurador_eps_id` |
| `servicios` | Catálogo de servicios (referenciado por frecuencias) |
| `frecuencias` | Datos de frecuencia de referencia |
| `frecuencias_servicios` | Detalle de frecuencias por servicio |
| `usuarios` | FK desde `planeaciones.responsable_id` (una vez versionada) |
| `regionales` | Alcance de usuarios (una vez versionada) |

---

## 5. Estructuras que requieren ajustes

| Estructura | Ajuste requerido | Justificación |
|---|---|---|
| `planeaciones` | Agregar `sede_id` (FK a `sedes`), `estado`, `responsable_id` (FK a `usuarios`), versionamiento de parámetros | La tabla actual no tiene FK a sedes ni campos de trazabilidad suficientes |
| `usuarios` | Crear migración que defina la tabla, enums `usuario_rol` y `usuario_estado` | No está versionada; necesaria para reproducibilidad |
| `regionales` | Crear migración que defina la tabla | No está versionada; necesaria para alcance regional |

---

## 6. Estructuras que deben crearse desde cero

Según el modelo objetivo (Tarea 8), las siguientes tablas son nuevas:

| Tabla | Propósito |
|---|---|
| `escenarios_poblacion` | Tipos de escenario (actual, nueva, consolidada) |
| `planeacion_poblacion` | Desglose de población por asegurador y régimen |
| `formatos_area` | Formato estándar reutilizable por área |
| `indicadores` | Catálogo parametrizable de indicadores y reglas |
| `planeacion_areas` | Áreas de una planeación con valores físicos |
| `planeacion_resultados` | Resultados de dimensionamiento por área |

---

## 7. Estrategia para incorporar las futuras tablas de planeación

### 7.1 Numeración de migraciones

Continuar la secuencia existente: `0058_...`, `0059_...`, etc.

### 7.2 Orden propuesto de migraciones

| Migración | Contenido | Dependencia |
|---|---|---|
| `0058_versionar_usuarios_regionales` | Crear tablas `usuarios` y `regionales` con enums, FKs, RLS | Ninguna (son tablas base) |
| `0059_crear_planeaciones` | Crear tabla `planeaciones` con `sede_id`, `responsable_id`, `estado`, `version`, etc. | `0058` (para `usuarios`) |
| `0060_crear_escenarios_poblacion` | Crear `escenarios_poblacion` y `planeacion_poblacion` | `0059` (planeaciones), `0058` (usuarios) |
| `0061_crear_formatos_area_indicadores` | Crear `formatos_area` e `indicadores` | `0058` (regímenes para indicadores) |
| `0062_crear_planeacion_areas_resultados` | Crear `planeacion_areas` y `planeacion_resultados` | `0059`, `0061` |

### 7.3 Características de las nuevas migraciones

- Idempotentes (`IF NOT EXISTS`, `IF NOT EXISTS` para columnas).
- RLS habilitado en todas las tablas nuevas.
- Políticas RLS consistentes con el patrón existente (SELECT para authenticated, escritura restringida).
- Triggers `set_updated_at` para campos de auditoría.
- Comentarios en tablas y columnas.
- Índices para FKs y consultas frecuentes.
- Constraints UNIQUE para evitar duplicidad lógica.

---

## 8. Estrategia para mantener compatibilidad con módulos actuales

| Principio | Aplicación |
|---|---|
| No modificar tablas existentes | Las nuevas migraciones solo `CREATE TABLE` y `ADD COLUMN`; nunca `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`. |
| No cambiar datos productivos | No se hacen `UPDATE` ni `DELETE` sobre datos existentes en sedes, población, infraestructura o frecuencias. |
| No cambiar fórmulas de capacidad | Las fórmulas actuales en `lib/capacidad/agregaciones.ts` se mantienen sin cambios. |
| No cambiar RLS de tablas existentes | Las políticas RLS de `sedes`, `poblacion_aseguradora`, `frecuencias`, etc. se mantienen igual. |
| RLS de tabla `planeaciones` | Se revisará y restringirá (ver Tarea 7), pero esto no afecta a otras tablas. |
| FKs a tablas existentes | Las nuevas tablas referencian `sedes`, `usuarios`, `regimenes`, `aseguradores_eps`, `areas_catalogo` sin modificarlas. |

---

## 9. Validación de migraciones antes de aplicarlas

### 9.1 Validación en entorno de desarrollo

1. Ejecutar migraciones en una rama de desarrollo de Supabase (`supabase branch create`).
2. Verificar que no haya errores de ejecución.
3. Verificar que las consultas existentes del módulo de capacidad siguen funcionando.
4. Verificar que los conteos de registros de tablas existentes no cambian.

### 9.2 Validación antes de aplicar a producción

1. Ejecutar `supabase db diff` para confirmar que solo se agregan objetos, no se eliminan.
2. Revisar el SQL generado para confirmar ausencia de `DROP`, `TRUNCATE`, `ALTER TABLE ... DROP COLUMN`.
3. Ejecutar en una copia de respaldo de producción (staging) y validar integridad.
4. Verificar que las políticas RLS de las nuevas tablas no sobreexpongan datos.
5. Verificar que los tipos enum (`usuario_rol`, `usuario_estado`) se crean correctamente.

### 9.3 Plan de retroceso (rollback)

Como las migraciones son solo aditivas (CREATE TABLE, ADD COLUMN), el rollback consiste en:
- No aplicar las migraciones nuevas si hay error.
- Si ya se aplicaron, no se eliminan las tablas nuevas (no hay datos productivos que perder), solo se ignora su uso hasta que estén validadas.

---

## 10. Sobre la tabla `planeaciones`

La tabla `planeaciones` existe en Supabase con 0 registros, sin migración, sin FK a `sedes`, con RLS permisivo.

**Decisión:** No reutilizarla automáticamente. Al crear la nueva migración para `planeaciones` (0059), se debe:
1. Verificar si la tabla existente `planeaciones` puede ser alterada para agregar `sede_id` (FK) y otros campos requeridos, o si se debe crear una nueva tabla con nombre diferente y dejar la antigua para depuración posterior.
2. No eliminar la tabla existente `planeaciones` (regla de no destruir).
3. Documentar la decisión de arquitectura antes de implementar.

---

## 11. Criterio de aceptación — Tarea 9

- [x] Existe un plan de evolución de base de datos que evita pérdida de información.
- [x] Permite implementar las siguientes fases de forma controlada.
- [x] No se realizan migraciones estructurales en esta fase (solo documentación de la estrategia).
- [x] No se reutiliza la tabla `planeaciones` hasta documentar su compatibilidad (ver Tarea 2 y esta tarea).

**Tarea 9: COMPLETADA.** Entregable generado en `docs/planeacion/fase-1/09-estrategia-migraciones.md`.

---

Siguiente: Tarea 10 — Preparación de pruebas y validaciones.