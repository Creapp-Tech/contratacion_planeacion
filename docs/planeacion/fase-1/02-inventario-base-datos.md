# 02 — Inventario y reconciliación del esquema de base de datos

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Entregable:** Tarea 2 — Inventario y reconciliación del esquema de base de datos  
**Estado:** Verificado contra Supabase real (consultas de solo lectura) y migraciones versionadas  
**Fecha:** 16 de diciembre de 2026

---

## 1. Esquema real de Supabase (consultado directamente)

La base de datos del proyecto (`irlniztxypepdretcpsx`) contiene las siguientes tablas en el esquema `public`. Los conteos de registros son de solo lectura.

| Tabla | Propósito | Campos principales | Relaciones (FK) | Registros | Uso actual | Observaciones |
|---|---|---|---|---|---|---|
| `sedes` | Datos administrativos y geográficos de cada sede IPS | id, nombre, codigo_reps, departamento, municipio, regional, zonal, marca, estado, capacidad_inicial, capacidad_usuarios, created_at, updated_at | — | 103 | Usado por módulo de sedes, capacidad instalada, frecuencias, población | Migración 0001. Estado con CHECK (activa/en_apertura/inactiva). |
| `sedes_areas` | Inventario físico de áreas por sede (cantidad y habilitada) | id, sede_id, area_id, cantidad, cantidad_habilitada, created_at | sede_id → sedes.id; area_id → areas_catalogo.id | 1068 | Usado por capacidad instalada | Migración 0001 + 0002 + 0010. CHECK cantidad_habilitada <= cantidad. |
| `areas_catalogo` | Catálogo central de áreas con categoría e indicador de medición | id, nombre, categoria, etiquetas, mide_capacidad_ocupacion, medida, created_at | — | 35 | Usado por capacidad instalada, sedes_areas | Migración 0001 + 0002. UNIQUE (categoria, nombre). |
| `area_categorias` | Categorías de áreas (Consultorios, Odontología, etc.) | id, nombre, activo, created_at, updated_at | — | 9 | Usado indirectamente por areas_catalogo.categoria | Migración 0001. UNIQUE nombre. |
| `poblacion_aseguradora` | Población por sede, asegurador y régimen (activa/pagada/certificada) | id, sede_id, asegurador_eps_id, regimen_id, poblacion_activa, poblacion_pagada, poblacion_certificada, fecha_actualizacion, usuario_id, created_at, updated_at | sede_id → sedes.id; asegurador_eps_id → aseguradores_eps.id; regimen_id → regimenes.id; usuario_id → usuarios.id | 97 | Usado por capacidad instalada | Migración 0003 + 0007 + 0008 + 0009. UNIQUE (sede_id, asegurador_eps_id, regimen_id). |
| `regimenes` | Catálogo de regímenes de afiliación | id, nombre, created_at | — | 6 | Usado por población y frecuencias | Migración 0006. UNIQUE nombre. |
| `aseguradores_eps` | Catálogo de aseguradores (EPS) | id, nombre_eps, codigo, estado, created_at | — | 18 | Usado por población y frecuencias | Migración 0001. UNIQUE nombre_eps. CHECK estado. |
| `sedes_aseguradores` | Relación N:M sede ↔ asegurador | id, sede_id, asegurador_eps_id, created_at | sede_id → sedes.id; asegurador_eps_id → aseguradores_eps.id | 105 | Usado por módulo de sedes | Migración 0001. UNIQUE (sede_id, asegurador_eps_id). |
| `servicios` | Catálogo de servicios ofrecidos | id, nombre, area_id, tipo_personal, grupo_id, duracion_minutos, activo, orden, created_at, updated_at | area_id → areas_catalogo.id; grupo_id → grupos_servicio.id | 245 | Usado por frecuencias | Migración 0004. UNIQUE nombre+grupo_id. CHECK duracion_minutos 1-1440. |
| `grupos_servicio` | Catálogo de grupos de servicios | id, nombre, activo, orden, created_at | — | 37 | Usado por servicios | Migración 0015. UNIQUE lower(trim(nombre)). |
| `frecuencias` | Encabezado de frecuencia de uso (nota técnica, versión, vigencia) | id, tipo_frecuencia, nombre_nota_tecnica, sede_id, regimen_id, asegurador_eps_id, version, activo, usar_en_calculo, created_at, updated_at | sede_id → sedes.id; regimen_id → regimenes.id; asegurador_eps_id → aseguradores_eps.id | 108 | Usado por capacidad instalada e infraestructura-personal | Migración 0006 + 0016. Índice parcial único `frecuencias_calculo_uq` WHERE usar_en_calculo. |
| `frecuencias_servicios` | Detalle de frecuencia por servicio | id, frecuencia_id, servicio_id, frecuencia, created_at, updated_at | frecuencia_id → frecuencias.id; servicio_id → servicios.id | 7811 | Usado por capacidad instalada | Migración 0006. UNIQUE (frecuencia_id, servicio_id). CHECK frecuencia >= 0. |
| `planeaciones` | Tabla de planeaciones (existe en BD, sin migración, sin uso funcional) | id, regional, poblacion, nombre, version, regimen, asegurador, tiene_nota_tecnica, frecuencias_referencia, servicios_seleccionados, orden_grupos, created_at, updated_at | — (sin FK) | 0 | No usado por código real (solo mock) | **No tiene migración**. RLS permisivo (cualquier autenticado puede CRUD). Ver sección 5. |
| `usuarios` | Perfiles de usuario (auth + rol + regional) | id, email, telefono, rol (enum usuario_rol), estado (enum usuario_estado), regional_id, created_at, updated_at | regional_id → regionales.id | 16 | Usado por autenticación y autorización | **No tiene migración** (creada directamente en Supabase). RLS: self-select + superadmin-select. |
| `regionales` | Catálogo de regionales para alcance de usuarios | id, nombre, created_at | — | 11 | Usado por alcance de usuarios y contratos | **No tiene migración** (creada directamente en Supabase). UNIQUE nombre. |
| `catalogos_opciones` | Catálogos de opciones (regional, zonal, marca, tipo_ips, etc.) | id, dominio, nombre, activo, created_at, updated_at | — | — | Usado por filtros de sedes | Migración 0001 + 0004. |
| `contratos` | Gestión de contratos | id, ... | regional_id → regionales.id; responsable_id → usuarios.id; ... | — | Módulo de contratos | Migración 0018 + posteriores. |

**Tablas adicionales en Supabase (módulos no relacionados con planeación):** `contrato_documentos`, `contrato_regionales`, `contratos_especialistas`, `contratos_programas`, `contratos_sedes`, `contratos_valores`, `cups`, `especialistas`, `historial_cambios_prestadores_contratos`, `ipc_nacional`, `ipc_seguimiento`, `novedades_prestadores_contratos`, `servicios_contratados_especialistas`, `sedes_servicios_especialistas`, `servicios_cups_aseguradores`, `servicios_cups_aseguradores_listado` (vista), `sedes_relacion_filtros`.

---

## 2. Columnas y tipos de datos por tabla (detalle)

### `sedes`
| Columna | Tipo | Nulo | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| nombre | text | NO | null |
| codigo_reps | text | SÍ | null |
| departamento | text | SÍ | null |
| municipio | text | SÍ | null |
| barrio | text | SÍ | null |
| direccion | text | SÍ | null |
| pais | text | SÍ | 'Colombia'::text |
| latitud | numeric | SÍ | null |
| longitud | numeric | SÍ | null |
| gerente | text | SÍ | null |
| fecha_apertura | date | SÍ | null |
| regional | text | SÍ | null |
| zonal | text | SÍ | null |
| marca | text | SÍ | null |
| nivel | text | SÍ | null |
| tipo_ips | text | SÍ | null |
| estado | text | NO | 'activa'::text |
| fecha_cierre | date | SÍ | null |
| metros_cuadrado | numeric | SÍ | null |
| capacidad_inicial | integer | SÍ | null |
| capacidad_usuarios | integer | SÍ | null |
| numero_pisos | integer | SÍ | null |
| observaciones | text | SÍ | null |
| created_at | timestamptz | NO | now() |
| updated_at | timestamptz | NO | now() |

### `areas_catalogo`
| Columna | Tipo | Nulo | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| nombre | text | NO | null |
| categoria | text | NO | null |
| etiquetas | text[] | NO | '{}'::text[] |
| mide_capacidad_ocupacion | boolean | NO | false |
| medida | integer | NO | 1 |
| created_at | timestamptz | NO | now() |

### `sedes_areas`
| Columna | Tipo | Nulo | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| sede_id | uuid | NO | null |
| area_id | uuid | NO | null |
| cantidad | integer | NO | 1 |
| cantidad_habilitada | integer | NO | 1 |
| created_at | timestamptz | NO | now() |

### `poblacion_aseguradora`
| Columna | Tipo | Nulo | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| sede_id | uuid | NO | null |
| asegurador_eps_id | uuid | SÍ | null |
| poblacion_activa | integer | SÍ | 0 |
| poblacion_pagada | integer | SÍ | 0 |
| poblacion_certificada | integer | SÍ | 0 |
| fecha_actualizacion | date | NO | CURRENT_DATE |
| usuario_id | uuid | SÍ | null |
| created_at | timestamptz | NO | now() |
| updated_at | timestamptz | NO | now() |
| regimen_id | uuid | SÍ | null |

### `frecuencias`
| Columna | Tipo | Nulo | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| tipo_frecuencia | text | NO | null |
| nombre_nota_tecnica | text | NO | null |
| sede_id | uuid | SÍ | null |
| regimen_id | uuid | NO | null |
| asegurador_eps_id | uuid | NO | null |
| version | text | NO | null |
| activo | boolean | NO | true |
| created_at | timestamptz | NO | now() |
| updated_at | timestamptz | NO | now() |
| usar_en_calculo | boolean | NO | false |

### `frecuencias_servicios`
| Columna | Tipo | Nulo | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| frecuencia_id | uuid | NO | null |
| servicio_id | uuid | NO | null |
| frecuencia | numeric | NO | null |
| created_at | timestamptz | NO | now() |
| updated_at | timestamptz | NO | now() |

### `planeaciones` (sin migración)
| Columna | Tipo | Nulo | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| regional | text | SÍ | null |
| poblacion | numeric | SÍ | null |
| nombre | text | NO | null |
| version | text | SÍ | null |
| regimen | text | SÍ | null |
| asegurador | text | SÍ | null |
| tiene_nota_tecnica | boolean | NO | false |
| frecuencias_referencia | text[] | NO | '{}'::text[] |
| servicios_seleccionados | jsonb | NO | '[]'::jsonb |
| created_at | timestamptz | NO | now() |
| updated_at | timestamptz | NO | now() |
| orden_grupos | text[] | NO | '{}'::text[] |

### `usuarios` (sin migración)
| Columna | Tipo | Nulo | Default |
|---|---|---|---|
| id | uuid | NO | null |
| email | text | NO | null |
| telefono | text | SÍ | null |
| nombre_completo | text | NO | null |
| rol | usuario_rol (enum) | NO | null |
| estado | usuario_estado (enum) | NO | 'activo'::usuario_estado |
| regional_id | uuid | SÍ | null |
| created_at | timestamptz | NO | now() |
| updated_at | timestamptz | NO | now() |

### `regionales` (sin migración)
| Columna | Tipo | Nulo | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| nombre | text | NO | null |
| created_at | timestamptz | NO | now() |

---

## 3. Restricciones (UNIQUE y CHECK)

| Tabla | Tipo | Definición |
|---|---|---|
| `area_categorias` | UNIQUE | UNIQUE (nombre) |
| `areas_catalogo` | CHECK | CHECK ((medida >= 1)) |
| `areas_catalogo` | UNIQUE | UNIQUE (categoria, nombre) |
| `aseguradores_eps` | CHECK | CHECK (estado IN ('activo','inactivo')) |
| `aseguradores_eps` | UNIQUE | UNIQUE (nombre_eps) |
| `frecuencias` | CHECK | CHECK (tipo_frecuencia IN ('nota_tecnica_viva','ejecucion_servicios','asegurador')) |
| `frecuencias` | CHECK | CHECK (version ~ '^[A-Za-z0-9][A-Za-z0-9._-]*$') |
| `frecuencias` | UNIQUE | UNIQUE (tipo_frecuencia, nombre_nota_tecnica, sede_id, regimen_id, asegurador_eps_id, version) |
| `frecuencias_servicios` | CHECK | CHECK (frecuencia >= 0) |
| `frecuencias_servicios` | UNIQUE | UNIQUE (frecuencia_id, servicio_id) |
| `poblacion_aseguradora` | CHECK | CHECK (poblacion_activa >= 0) |
| `poblacion_aseguradora` | CHECK | CHECK (poblacion_pagada >= 0) |
| `poblacion_aseguradora` | CHECK | CHECK (poblacion_certificada >= 0) |
| `poblacion_aseguradora` | UNIQUE | UNIQUE NULLS NOT DISTINCT (sede_id, asegurador_eps_id, regimen_id) |
| `regimenes` | UNIQUE | UNIQUE (nombre) |
| `regionales` | UNIQUE | UNIQUE (nombre) |
| `sedes` | CHECK | CHECK (estado IN ('activa','en_apertura','inactiva')) |
| `sedes` | CHECK | CHECK (capacidad_inicial >= 0) |
| `sedes` | CHECK | CHECK (numero_pisos >= 1) |
| `sedes_areas` | CHECK | CHECK (cantidad >= 1) |
| `sedes_areas` | CHECK | CHECK (cantidad_habilitada >= 0 AND cantidad_habilitada <= cantidad) |
| `sedes_areas` | UNIQUE | UNIQUE (sede_id, area_id) |
| `sedes_aseguradores` | UNIQUE | UNIQUE (sede_id, asegurador_eps_id) |
| `servicios` | CHECK | CHECK (duracion_minutos > 0 AND duracion_minutos <= 1440) |
| `usuarios` | CHECK | CHECK ((rol <> 'gerente_regional') OR (regional_id IS NOT NULL)) |
| `usuarios` | UNIQUE | UNIQUE (email) |

**Nota:** `planeaciones` no tiene restricciones UNIQUE ni CHECK (salvo PK implícita).

---

## 4. Índices

Índices relevantes por tabla (todos B-tree):

| Tabla | Índices |
|---|---|
| `sedes` | pkey (id), sedes_regional_idx, sedes_estado_idx, sedes_marca_idx, sedes_nombre_idx, sedes_zonal_idx |
| `sedes_areas` | pkey (id), sedes_areas_sede_id_area_id_key (unique), sedes_areas_sede_idx, sedes_areas_area_idx |
| `areas_catalogo` | pkey (id), areas_catalogo_categoria_nombre_key (unique), areas_catalogo_categoria_idx |
| `area_categorias` | pkey (id), area_categorias_nombre_key (unique) |
| `poblacion_aseguradora` | pkey (id), poblacion_aseguradora_sede_asegurador_regimen_key (unique), poblacion_aseguradora_sede_idx, poblacion_aseguradora_asegurador_idx, poblacion_aseguradora_regimen_idx, poblacion_aseguradora_usuario_idx |
| `regimenes` | pkey (id), regimenes_nombre_key (unique) |
| `aseguradores_eps` | pkey (id), aseguradores_eps_nombre_eps_key (unique) |
| `sedes_aseguradores` | pkey (id), sedes_aseguradores_sede_id_asegurador_eps_id_key (unique), sedes_aseguradores_sede_idx, sedes_aseguradores_asegurador_idx |
| `servicios` | pkey (id), servicios_nombre_grupo_key (unique), servicios_nombre_grupo_uq (unique), servicios_area_idx, servicios_grupo_orden_idx, servicios_tipo_personal_idx |
| `grupos_servicio` | pkey (id), grupos_servicio_nombre_uq (unique) |
| `frecuencias` | pkey (id), frecuencias_tipo_frecuencia_nombre_nota_tecnica_sede_id_reg_key (unique), frecuencias_calculo_uq (unique partial WHERE usar_en_calculo), frecuencias_sede_idx, frecuencias_regimen_idx, frecuencias_asegurador_idx, frecuencias_tipo_idx |
| `frecuencias_servicios` | pkey (id), frecuencias_servicios_frecuencia_id_servicio_id_key (unique), frecuencias_servicios_frecuencia_idx, frecuencias_servicios_servicio_idx |
| `planeaciones` | pkey (id) **único índice** |
| `usuarios` | pkey (id), usuarios_email_key (unique), usuarios_rol_idx, usuarios_estado_idx, usuarios_regional_id_idx |
| `regionales` | pkey (id), regionales_nombre_key (unique) |

---

## 5. Comparación: esquema real vs migraciones versionadas

### 5.1 Tablas en Supabase sin migración en el repositorio

Las siguientes tablas existen en la base de datos pero **no tienen archivo de migración** en `supabase/migrations/`:

| Tabla | Registros | Referencias en código | Riesgo |
|---|---|---|---|
| `planeaciones` | 0 | Sin consultas reales (solo mock en `lib/infraestructura-personal/mock-planaciones.ts`) | No versionada. Si se reproduce el entorno, no se crea. RLS permisivo. |
| `usuarios` | 16 | `lib/auth/session.ts`, `lib/usuarios/queries.ts`, `app/login/actions.ts`, `app/(dashboard)/usuarios/actions.ts` | No versionada. Creada directamente en Supabase. |
| `regionales` | 11 | `lib/auth/session.ts`, `lib/regionales/queries.ts`, `app/(dashboard)/configuracion/regionales/actions.ts`, `app/(dashboard)/contratos/actions.ts`, `app/api/plantilla/plantilla-contratos/route.ts`, `app/api/contratos/cargue-masivo/route.ts`, `lib/contratos/queries.ts` | No versionada. Creada directamente en Supabase. |
| `historial_cambios_prestadores_contratos` | — | No verificada | Posiblemente sin migración |
| `novedades_prestadores_contratos` | — | No verificada | Posiblemente sin migración |

### 5.2 Diferencias de columnas entre migraciones y BD real

| Tabla | Columna | Migración dice | BD real dice | Diferencia |
|---|---|---|---|---|
| `frecuencias` | `sede_id` | NOT NULL (mig 0006) | SÍ nullable | La migración impone NOT NULL pero la BD permite nulos |
| `poblacion_aseguradora` | `asegurador_eps_id` | NOT NULL (mig 0003) | SÍ nullable | La migración impone NOT NULL pero la BD permite nulos |
| `poblacion_aseguradora` | `regimen_id` | NOT NULL (mig 0007) | SÍ nullable | La migración impone NOT NULL pero la BD permite nulos |
| `servicios` | `duracion_minutos` | Sin CHECK (mig 0004) | CHECK > 0 AND <= 1440 | Constraint CHECK existe en BD pero no documentado en mig 0004 |
| `usuarios` | `id` | No hay migración | default NULL (no gen_random_uuid) | Sin default automático |

### 5.3 Objetos creados directamente en Supabase (no versionados)

- Tabla `usuarios` (con enums `usuario_rol`, `usuario_estado`)
- Tabla `regionales`
- Tabla `planeaciones`
- Función `private.is_rol()` — sí está en mig 0001
- Función `private.set_updated_at()` — sí está en mig 0001
- Función `es_superadmin()` — usada en RLS de `usuarios`, no encontrada en migraciones

---

## 6. Tablas y columnas no utilizadas por el código

Análisis estático de referencias en archivos `.ts` y `.tsx` (excluyendo `node_modules`, `.next`, `supabase/migrations`):

| Tabla | Referencias en código | Estado |
|---|---|---|
| `sedes` | Sí (múltiples) | Activo |
| `sedes_areas` | Sí (`lib/capacidad/queries.ts`) | Activo |
| `areas_catalogo` | Sí (vía `sedes_areas`) | Activo |
| `area_categorias` | No encontrado directamente | Posiblemente sin uso directo |
| `poblacion_aseguradora` | Sí (`lib/capacidad/queries.ts`) | Activo |
| `regimenes` | Sí (vía `poblacion_aseguradora`, `frecuencias`) | Activo |
| `aseguradores_eps` | Sí (vía `poblacion_aseguradora`, `frecuencias`) | Activo |
| `sedes_aseguradores` | Sí (módulo de sedes) | Activo |
| `servicios` | Sí (`lib/capacidad/queries.ts`, `lib/infraestructura-personal/queries.ts`) | Activo |
| `grupos_servicio` | Sí (vía `servicios`) | Activo |
| `frecuencias` | Sí (`lib/capacidad/queries.ts`, `lib/infraestructura-personal/queries.ts`) | Activo |
| `frecuencias_servicios` | Sí (`lib/infraestructura-personal/queries.ts`) | Activo |
| `planeaciones` | **No** (solo texto de UI y mock) | Sin uso real |
| `usuarios` | Sí (`lib/auth/session.ts`, `lib/usuarios/queries.ts`) | Activo |
| `regionales` | Sí (`lib/auth/session.ts`, `lib/regionales/queries.ts`) | Activo |

**`planeaciones`** es la tabla con información real en Supabase (0 registros) que no tiene migración ni referencias funcionales en el código. No debe reutilizarse automáticamente.

---

## 7. Estado de la tabla `planeaciones`

- Existe en Supabase con 0 registros.
- No tiene migración en el repositorio.
- No tiene FK a ninguna tabla (todas las relaciones son texto plano: `regional`, `regimen`, `asegurador`).
- No tiene restricciones UNIQUE ni CHECK.
- Solo tiene índice PK en `id`.
- RLS: políticas permisivas para `authenticated` en SELECT, INSERT, UPDATE, DELETE (`using = true`, `with_check = true`). Cualquier usuario autenticado puede hacer cualquier operación.
- Referencias en código: solo en `lib/infraestructura-personal/mock-planaciones.ts` (datos de ejemplo) y comentarios de UI. No hay consultas reales.

**Conclusión:** `planeaciones` no es compatible con la arquitectura futura sin cambios significativos (falta `sede_id` como FK, falta `estado`, falta `responsable_id`, falta versionamiento de parámetros, falta población desglosada por asegurador/régimen). Ver Tarea 9.

---

## 8. Criterio de aceptación — Tarea 2

- [x] El inventario refleja el esquema real de Supabase, no solo los archivos SQL del repositorio.
- [x] Se identifican las diferencias entre base de datos y migraciones (columnas nullable vs NOT NULL, CHECK constraints ausentes en migraciones, tablas sin migración).
- [x] No se realizaron cambios destructivos (solo consultas de solo lectura).
- [x] Se documentó la situación real de `planeaciones`, `usuarios` y `regionales`.

**Tarea 2: COMPLETADA.** Entregable generado en `docs/planeacion/fase-1/02-inventario-base-datos.md`.

---

Siguiente: Tarea 3 — Definición de fuentes oficiales de información.