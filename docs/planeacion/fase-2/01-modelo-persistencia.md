# 01 — Modelo de persistencia

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Fase:** 2 — Persistencia y gestión de planeaciones IPS  
**Tarea:** T1 — Definir el modelo de persistencia  
**Estado:** Propuesto  
**Fecha:** 16 de diciembre de 2026

---

## 1. Principios de diseño

1. **No reutilizar automáticamente la tabla `planeaciones` existente** sin verificar compatibilidad (ver Fase 1, T2 y T9). Se ALTERA la tabla existente para agregar campos requeridos (decisión R1).
2. **No duplicar catálogos existentes** (`sedes`, `areas_catalogo`, `regimenes`, `aseguradores_eps`). Se reutilizan mediante FK.
3. **Separar datos maestros de datos históricos**: los datos maestros (catálogos) viven en tablas existentes; los datos de planeación (versiones, escenarios, resultados) viven en nuevas tablas con versionamiento.
4. **No crear una página independiente por área**: el formato de área se parametriza en datos.
5. **No inventar datos institucionales**: los valores de indicadores y reglas vendrán del Excel institucional en una fase posterior.
6. **Nunca modificar los datos maestros de la sede** al crear o editar una planeación. Los snapshots conservan los valores del momento.

---

## 2. Diagrama entidad-relación (descripción textual)

```
┌─────────────────┐      ┌──────────────────────┐      ┌─────────────────┐
│     sedes       │      │   planeaciones       │      │   usuarios      │
│   (existente)   │      │   (ALTER existente)  │      │   (existente)   │
└────────┬────────┘      └───────────┬──────────┘      └─────────────────┘
         │ id (PK)                   │ id (PK)          │ id (PK)
         │                           │ sede_id (FK)─────┘
         │                           │ responsable_id (FK)───┘
         │                           │ version_anterior_id (self-FK)
         │                           │ estado
         │                           │ version (texto)
         │                           │ nombre, descripcion, observaciones
         │                           │ fecha_creacion, fecha_actualizacion
         └───────────────────────────┘
                                           │
                                           │ 1:N
                                           ▼
┌──────────────────────┐      ┌──────────────────────┐      ┌─────────────────┐
│ escenarios_poblacion │      │ planeacion_poblacion │      │   regimenes   │
│      (nueva)         │◄─────┤      (nueva)         │◄─────┤   (existente) │
└───────────┬──────────┘      └───────────┬──────────┘      └─────────────────┘
            │ id (PK)                     │ id (PK)          │ id (PK)
            │ planeacion_id (FK)          │ planeacion_id (FK)
            │ tipo_escenario              │ escenario_id (FK)
            │                             │ asegurador_eps_id (FK)
            │                             │ poblacion_activa (snapshot)
            │                             │ poblacion_nueva (editable)
            │                             │ poblacion_consolidada (calc)
            │                             │ fecha_corte
            ▼
┌──────────────────────┐
│   formatos_area      │
│      (nueva)         │
└───────────┬──────────┘
            │ id (PK)
            ▼
┌──────────────────────┐      ┌──────────────────────┐
│  areas_catalogo      │      │   indicadores        │
│    (existente)       │◄─────┤      (nueva)         │
└───────────┬──────────┘      └───────────┬──────────┘
            │ id (PK)                     │ id (PK)
            ▼                             │ formato_area_id (FK)
┌──────────────────────┐                 │ regimen_id (FK, opcional)
│   planeacion_areas   │                 │ nombre, formula, unidad, vigencia
│      (nueva)         │                 │ estado, version
└───────────┬──────────┘
            │ id (PK)
            │ planeacion_id (FK)
            │ area_id (FK)
            │ formato_area_id (FK)
            │ cantidad_fisica (snapshot)
            │ cantidad_habilitada (snapshot)
            │ fecha_captura
            ▼
┌──────────────────────┐
│ planeacion_resultados│
│      (nueva)         │
└──────────────────────┘
```

---

## 3. Descripción de entidades

### 3.1 `planeaciones` (ALTER de la tabla existente)

Entidad principal que representa una versión de planeación de una sede. Cada fila es una versión identificable.

**Justificación:** Es la raíz de todo el módulo de planeación. Agrupa escenarios, áreas y resultados bajo una versión. No se sobrescriben versiones anteriores; se crea una nueva fila con `version_anterior_id` apuntando a la versión previa.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| sede_id | uuid | NO | FK a `sedes.id` |
| nombre | text | NO | Nombre funcional de la planeación |
| descripcion | text | SÍ | Objetivo de la planeación |
| version | text | NO | Versión alfanumérica (ej. "v1.0", "2026-Q1") |
| version_anterior_id | uuid | SÍ | FK self a `planeaciones.id` (versión previa) |
| estado | text | NO | 'borrador', 'en_revision', 'aprobada', 'cerrada', 'anulada' |
| responsable_id | uuid | SÍ | FK a `usuarios.id` |
| observaciones | text | SÍ | Información adicional |
| fecha_creacion | timestamptz | NO | now() |
| fecha_actualizacion | timestamptz | NO | now() |

**Restricciones:**
- `version` no duplicado dentro de una misma cadena de versiones (validación de aplicación; PK es `id`).
- `estado` CHECK: valores válidos ('borrador', 'en_revision', 'aprobada', 'cerrada', 'anulada').
- `version_anterior_id` no puede apuntar a sí misma.

**Datos maestros vs históricos:** `sede_id` y `responsable_id` son referencias a datos maestros. `nombre`, `version`, `estado`, `descripcion`, `observaciones` son datos históricos de esta versión específica.

---

### 3.2 `escenarios_poblacion` (nueva)

Permite distinguir los tipos de población requeridos por planeación.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| planeacion_id | uuid | NO | FK a `planeaciones.id` |
| tipo_escenario | text | NO | 'actual', 'nueva', 'consolidada' |
| descripcion | text | SÍ | Descripción del escenario |

**Restricciones:**
- FK `planeacion_id` → `planeaciones.id` ON DELETE CASCADE.
- UNIQUE (planeacion_id, tipo_escenario) — un escenario de cada tipo por planeación.

---

### 3.3 `planeacion_poblacion` (nueva)

Desglose de población por asegurador y régimen para cada escenario. Guarda los valores utilizados como parte del escenario para conservar su trazabilidad.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| planeacion_id | uuid | NO | FK a `planeaciones.id` |
| escenario_id | uuid | NO | FK a `escenarios_poblacion.id` |
| asegurador_eps_id | uuid | NO | FK a `aseguradores_eps.id` |
| regimen_id | uuid | NO | FK a `regimenes.id` |
| poblacion_activa | integer | NO | Población actual (snapshot de `poblacion_aseguradora`) |
| poblacion_nueva | integer | NO | Población nueva (editable dentro de la planeación) |
| poblacion_consolidada | integer | NO | Población consolidada (activa + nueva, calculada) |
| fecha_corte | date | SÍ | Fecha de corte de la población de referencia |

**Restricciones:**
- FK `planeacion_id` → `planeaciones.id` ON DELETE CASCADE.
- FK `escenario_id` → `escenarios_poblacion.id` ON DELETE CASCADE.
- UNIQUE (planeacion_id, escenario_id, asegurador_eps_id, regimen_id).
- CHECK: `poblacion_activa >= 0`, `poblacion_nueva >= 0`, `poblacion_consolidada >= 0`.
- CHECK (aplicación): `poblacion_consolidada = poblacion_activa + poblacion_nueva`.

**Regla de negocio:** `poblacion_activa` proviene de `poblacion_aseguradora` (fuente maestra) y nunca se modifica. `poblacion_nueva` es editable. `poblacion_consolidada` se calcula. No se modifica `poblacion_aseguradora`.

---

### 3.4 `planeacion_areas` (nueva)

Vincula áreas a una planeación con sus valores físicos de referencia (snapshot del inventario maestro de `sedes_areas`).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| planeacion_id | uuid | NO | FK a `planeaciones.id` |
| area_id | uuid | NO | FK a `areas_catalogo.id` |
| formato_area_id | uuid | NO | FK a `formatos_area.id` |
| cantidad_fisica | integer | NO | Cantidad física (snapshot de `sedes_areas.cantidad`) |
| cantidad_habilitada | integer | NO | Cantidad habilitada (snapshot de `sedes_areas.cantidad_habilitada`) |
| fecha_captura | timestamptz | NO | Fecha en que se capturó el inventario de referencia |

**Restricciones:**
- FK `planeacion_id` → `planeaciones.id` ON DELETE CASCADE.
- FK `area_id` → `areas_catalogo.id`.
- FK `formato_area_id` → `formatos_area.id`.
- UNIQUE (planeacion_id, area_id).
- CHECK: `cantidad_fisica >= 1`, `cantidad_habilitada >= 0`, `cantidad_habilitada <= cantidad_fisica`.

**Regla de negocio:** No se modifica `sedes_areas`. Los valores son un snapshot histórico del momento de creación/edición de la versión.

---

### 3.5 `formatos_area` (nueva)

Define un formato estándar para cada área, reutilizable en diferentes sedes y planeaciones.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| nombre | text | NO | Nombre del formato (ej. "Consulta Externa", "Hospitalización") |
| unidad_medida | text | NO | Unidad de medida (ej. "consultorios", "camas") |
| configuracion_campos | jsonb | NO | Configuración de campos del formulario |
| es_configurable | boolean | NO | Si el formato puede ser configurado por usuario |
| activo | boolean | NO | Si el formato está activo |
| created_at | timestamptz | NO | now() |
| updated_at | timestamptz | NO | now() |

---

### 3.6 `indicadores` (nueva)

Catálogo parametrizable de indicadores y reglas de cálculo (para Fase 3; se crea ahora para completar el modelo objetivo).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| formato_area_id | uuid | SÍ | FK a `formatos_area.id` |
| nombre | text | NO | Nombre del indicador |
| descripcion | text | SÍ | Descripción funcional |
| categoria | text | SÍ | Categoría del indicador |
| regimen_id | uuid | SÍ | FK a `regimenes.id` (opcional) |
| cargo | text | SÍ | Cargo al que aplica |
| numerador | text | SÍ | Expresión del numerador |
| denominador | text | SÍ | Expresión del denominador |
| unidad | text | SÍ | Unidad de medida del resultado |
| formula | text | SÍ | Fórmula de cálculo |
| regla_redondeo | text | SÍ | Regla de redondeo |
| vigencia_desde | date | SÍ | Fecha de inicio de vigencia |
| vigencia_hasta | date | SÍ | Fecha de fin de vigencia |
| fuente | text | SÍ | Fuente del indicador |
| observaciones | text | SÍ | Observaciones |
| estado | text | NO | 'activo', 'inactivo' |
| version | integer | NO | Número de versión |
| created_at | timestamptz | NO | now() |
| updated_at | timestamptz | NO | now() |

---

### 3.7 `planeacion_resultados` (nueva)

Resultados de dimensionamiento por área y formato (para Fase 3; se crea ahora para completar el modelo objetivo).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| planeacion_id | uuid | NO | FK a `planeaciones.id` |
| area_id | uuid | NO | FK a `areas_catalogo.id` |
| formato_area_id | uuid | NO | FK a `formatos_area.id` |
| indicador_id | uuid | SÍ | FK a `indicadores.id` (opcional) |
| capacidad_fisica_instalada | numeric | SÍ | Capacidad física instalada |
| demanda_actual | numeric | SÍ | Demanda poblacional actual |
| demanda_incremental | numeric | SÍ | Demanda poblacional nueva/incremental |
| demanda_consolidada | numeric | SÍ | Demanda consolidada (actual + incremental) |
| disponibilidad_proyectada | numeric | SÍ | Disponibilidad proyectada |
| ocupacion_proyectada | numeric | SÍ | Porcentaje de ocupación proyectada |
| ampliacion_requerida | numeric | SÍ | Ampliación de infraestructura requerida |
| fecha_calculo | timestamptz | NO | Fecha en que se calcularon los resultados |
| parametros_utilizados | jsonb | SÍ | Parámetros y fórmulas usados para reproducibilidad |

**Restricciones:**
- FK `planeacion_id` → `planeaciones.id` ON DELETE CASCADE.
- UNIQUE (planeacion_id, area_id, formato_area_id).

---

## 4. Relaciones propuestas

| Relación | Cardinalidad | FK | Justificación |
|---|---|---|---|
| `planeaciones` → `sedes` | N:1 | `planeaciones.sede_id` | Una planeación pertenece a una sede |
| `planeaciones` → `usuarios` | N:1 | `planeaciones.responsable_id` | Un responsable por planeación |
| `planeaciones` → `planeaciones` | N:1 (self) | `planeaciones.version_anterior_id` | Versión previa de la misma planeación |
| `escenarios_poblacion` → `planeaciones` | N:1 | `escenarios_poblacion.planeacion_id` | Un escenario pertenece a una planeación |
| `planeacion_poblacion` → `planeaciones` | N:1 | `planeacion_poblacion.planeacion_id` | Desglose poblacional de una planeación |
| `planeacion_poblacion` → `escenarios_poblacion` | N:1 | `planeacion_poblacion.escenario_id` | Cada desglose pertenece a un escenario |
| `planeacion_poblacion` → `aseguradores_eps` | N:1 | `planeacion_poblacion.asegurador_eps_id` | Población por asegurador |
| `planeacion_poblacion` → `regimenes` | N:1 | `planeacion_poblacion.regimen_id` | Población por régimen |
| `planeacion_areas` → `planeaciones` | N:1 | `planeacion_areas.planeacion_id` | Áreas de una planeación |
| `planeacion_areas` → `areas_catalogo` | N:1 | `planeacion_areas.area_id` | Área del catálogo |
| `planeacion_areas` → `formatos_area` | N:1 | `planeacion_areas.formato_area_id` | Formato usado para esta área |
| `planeacion_resultados` → `planeaciones` | N:1 | `planeacion_resultados.planeacion_id` | Resultados de una planeación |
| `planeacion_resultados` → `areas_catalogo` | N:1 | `planeacion_resultados.area_id` | Área del resultado |
| `planeacion_resultados` → `formatos_area` | N:1 | `planeacion_resultados.formato_area_id` | Formato del resultado |
| `planeacion_resultados` → `indicadores` | N:1 | `planeacion_resultados.indicador_id` | Indicador usado en el cálculo |
| `indicadores` → `formatos_area` | N:1 | `indicadores.formato_area_id` | Indicador asociado a un formato |
| `indicadores` → `regimenes` | N:1 | `indicadores.regimen_id` | Indicador puede aplicar a un régimen |

---

## 5. Datos maestros vs datos históricos

| Tabla | Tipo de dato | Origen |
|---|---|---|
| `sedes` | Maestro | Existente (mig 0001) |
| `areas_catalogo` | Maestro | Existente (mig 0001, 0002) |
| `area_categorias` | Maestro | Existente (mig 0001) |
| `regimenes` | Maestro | Existente (mig 0006) |
| `aseguradores_eps` | Maestro | Existente (mig 0001) |
| `sedes_areas` | Maestro | Existente (mig 0001, 0002, 0010) |
| `poblacion_aseguradora` | Maestro | Existente (mig 0003, 0007, 0008, 0009) |
| `usuarios` | Maestro | Existente (sin migración → mig 0058) |
| `regionales` | Maestro | Existente (sin migración → mig 0058) |
| `formatos_area` | Maestro | Nueva (configurable por institución) |
| `indicadores` | Maestro | Nueva (parametrizable vía Excel institucional) |
| `planeaciones` | Histórico | ALTER existente (una fila por versión) |
| `escenarios_poblacion` | Histórico | Nueva (vinculado a planeación) |
| `planeacion_poblacion` | Histórico | Nueva (valores poblacionales de la versión) |
| `planeacion_areas` | Histórico | Nueva (valores físicos de la versión) |
| `planeacion_resultados` | Histórico | Nueva (resultados de la versión) |

---

## 6. Estrategia de conservación histórica

1. **Inmutabilidad de versiones:** Una fila de `planeaciones` representa una versión. Nunca se sobrescribe; para evolucionar se crea una nueva fila con `version_anterior_id` apuntando a la versión previa.
2. **Snapshots:** `planeacion_poblacion.poblacion_activa` guarda el valor de `poblacion_aseguradora` en el momento de creación. Si la fuente maestra cambia después, el snapshot histórico no cambia.
3. **Inventario de referencia:** `planeacion_areas` guarda `cantidad_fisica` y `cantidad_habilitada` capturadas de `sedes_areas`. Si `sedes_areas` cambia después, el snapshot no cambia.
4. **Consolidada calculada:** `poblacion_consolidada = poblacion_activa + poblacion_nueva`. Se guarda para trazabilidad, no se recalcula sobre la fuente maestra.
5. **No eliminación física:** Las planeaciones se anulan (`estado = 'anulada'`) o se cierran; nunca se borran físicamente.

---

## 7. Justificación de cada entidad

| Entidad | Justificación |
|---|---|
| `planeaciones` | Raíz del módulo; agrupa versión, estado, responsable, escenario y fechas. Cada fila es una versión. |
| `escenarios_poblacion` | Permite distinguir población actual / nueva / consolidada como requerido en Fase 2. |
| `planeacion_poblacion` | Desglose por asegurador y régimen; conserva trazabilidad de valores usados (snapshot). |
| `formatos_area` | Permite reutilizar el mismo formato de área en diferentes sedes y planeaciones sin crear página por área. |
| `indicadores` | Parametrización de indicadores, fórmulas, unidades y reglas de redondeo sin cambiar código. |
| `planeacion_areas` | Diferencia datos maestros de la sede (`sedes_areas`) de los valores utilizados en una planeación histórica. |
| `planeacion_resultados` | Almacena resultados comparativos (capacidad, demanda, disponibilidad, ocupación, ampliación) para Fase 3. |

---

## 8. Criterio de aceptación — Tarea 1

- [x] El modelo permite desarrollar las fases posteriores sin duplicar catálogos ni crear estructuras diferentes para cada área.
- [x] Incluye diagrama entidad-relación, descripción de entidades, relaciones, campos principales y justificación.
- [x] Identifica datos maestros y datos históricos.
- [x] Define estrategia de versionamiento (`version_anterior_id`).
- [x] Define estrategia de conservación histórica (snapshots, inmutabilidad).
- [x] Compatible con el esquema real de Supabase (ver sección 8 de `00-revision-fase-1.md`).

**Siguiente:** Tarea 2 — Crear migraciones de base de datos (`02-migraciones.md` + archivos SQL `0058` a `0062`).

---