# 08 — Modelo de datos objetivo (propuesta)

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Entregable:** Tarea 8 — Diseño del modelo de datos objetivo para las siguientes fases  
**Estado:** Propuesta de arquitectura (no implementada)  
**Fecha:** 16 de diciembre de 2026

---

## 1. Principios de diseño

1. **No reutilizar automáticamente la tabla `planeaciones` existente** sin verificar compatibilidad (ver Tarea 2 y Tarea 9).
2. **No duplicar catálogos existentes** (`sedes`, `areas_catalogo`, `regimenes`, `aseguradores_eps`, `servicios`, `frecuencias`). Se reutilizan mediante FK.
3. **Separar datos maestros de datos históricos**: los datos maestros (catálogos) viven en tablas existentes; los datos de planeación (versiones, escenarios, resultados) viven en nuevas tablas con versionamiento.
4. **No crear una página independiente por área**: el formato de área se parametriza en datos y la UI lo interpreta dinámicamente.
5. **No inventar datos institucionales**: los valores de indicadores, talento humano, costos y unidades vendrán del Excel institucional que entregará el usuario posteriormente.

---

## 2. Diagrama entidad-relación (descripción textual)

```
┌─────────────────┐      ┌──────────────────────┐      ┌─────────────────┐
│     sedes       │      │   planeaciones       │      │  usuarios       │
│  (existente)    │      │  (nueva)             │      │  (existente)    │
└────────┬────────┘      └───────────┬──────────┘      └─────────────────┘
         │ id (PK)                   │ id (PK)          │ id (PK)
         │                           │ sede_id (FK)─────┘
         │                           │ responsable_id (FK)
         │                           │ estado
         │                           │ version
         │                           │ fecha_creacion, fecha_actualizacion
         │                           │ escenario_poblacion
         └───────────────────────────┘
                                          │
                                          │ 1:N
                                          ▼
┌──────────────────────┐      ┌──────────────────────┐      ┌─────────────────┐
│ escenarios_poblacion │      │ planeacion_poblacion │      │   regimenes   │
│   (nueva tabla)      │◄─────┤  (detalle)           │◄─────┤  (existente)  │
└───────────┬──────────┘      └───────────┬──────────┘      └─────────────────┘
            │ id (PK)                     │ id (PK)          │ id (PK)
            │ planeacion_id (FK)          │ planeacion_id (FK)
            │ tipo_escenario              │ asegurador_eps_id (FK)
            │                             │ regimen_id (FK)
            │                             │ poblacion_activa
            │                             │ poblacion_pagada
            │                             │ poblacion_certificada
            │                             │ fecha_corte
            ▼
┌──────────────────────┐
│ formatos_area        │
│   (nueva tabla)      │
└───────────┬──────────┘
            │ id (PK)
            │ nombre
            │ unidad_medida
            │ configuracion_campos (jsonb)
            │ es_configurable
            ▼
┌──────────────────────┐      ┌──────────────────────┐
│ areas_catalogo       │      │ indicadores          │
│  (existente)         │◄─────┤   (nueva tabla)      │
└───────────┬──────────┘      └───────────┬──────────┘
            │ id (PK)                     │ id (PK)
            │                             │ formato_area_id (FK)
            │                             │ nombre, descripcion, categoria
            │                             │ regimen_id (FK, opcional)
            │                             │ cargo (opcional)
            │                             │ numerador, denominador
            │                             │ unidad, formula, regla_redondeo
            │                             │ vigencia_desde, vigencia_hasta
            │                             │ fuente, observaciones, estado, version
            ▼
┌──────────────────────┐      ┌──────────────────────┐
│ planeacion_areas     │      │ planeacion_resultados│
│   (nueva tabla)      │      │   (nueva tabla)      │
└───────────┬──────────┘      └───────────┬──────────┘
            │ id (PK)                     │ id (PK)
            │ planeacion_id (FK)          │ planeacion_id (FK)
            │ area_id (FK)                │ area_id (FK)
            │ formato_area_id (FK)        │ formato_area_id (FK)
            │ cantidad_fisica             │ capacidad_fisica_instalada
            │ cantidad_habilitada         │ demanda_actual
            │                             │ demanda_incremental
            │                             │ demanda_consolidada
            │                             │ disponibilidad_proyectada
            │                             │ ocupacion_proyectada
            │                             │ ampliacion_requerida
            │                             │ fecha_calculo
```

---

## 3. Descripción de entidades

### 3.1 `planeaciones` (nueva)

Entidad principal que representa una planeación de dimensionamiento de una sede.

**Justificación:** Es la raíz de todo el módulo de planeación. Agrupa escenarios, áreas, indicadores y resultados bajo una versión identificable.

**Campos principales:**

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| sede_id | uuid | NO | FK a `sedes.id` |
| nombre | text | NO | Nombre funcional de la planeación |
| version | text | NO | Versión alfanumérica (ej. "v1.0", "2026-Q1") |
| estado | text | NO | 'borrador', 'en_revision', 'aprobada', 'archivada' |
| responsable_id | uuid | SÍ | FK a `usuarios.id` |
| escenario_poblacion | text | NO | 'actual', 'incremental', 'consolidada' |
| fecha_creacion | timestamptz | NO | now() |
| fecha_actualizacion | timestamptz | NO | now() |
| poblacion_referencia | integer | SÍ | Población total de referencia |
| parametros_institucionales | jsonb | SÍ | Parámetros del Excel institucional (áreas, indicadores, etc.) |

**Datos maestros vs históricos:** `sede_id` y `responsable_id` son referencias a datos maestros. `nombre`, `version`, `estado`, `escenario_poblacion` son datos históricos de esta planeación específica.

---

### 3.2 `escenarios_poblacion` (nueva)

Permite distinguir los tres tipos de población requeridos.

**Justificación:** La arquitectura debe permitir diferenciar población actual, nueva/incremental y consolidada. La población consolidada = actual + incremental.

**Campos principales:**

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| planeacion_id | uuid | NO | FK a `planeaciones.id` |
| tipo_escenario | text | NO | 'actual', 'nueva', 'consolidada' |
| descripcion | text | SÍ | Descripción del escenario |

**Relación:** 1:N con `planeacion_poblacion` (un escenario puede tener múltiples desgloses por asegurador/régimen).

---

### 3.3 `planeacion_poblacion` (nueva)

Desglose de población por asegurador y régimen para cada escenario.

**Justificación:** La población no es homogénea; debe desglosarse por asegurador y régimen. No se asume que toda la población nueva pertenezca a un único régimen o asegurador.

**Campos principales:**

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| planeacion_id | uuid | NO | FK a `planeaciones.id` |
| escenario_id | uuid | NO | FK a `escenarios_poblacion.id` |
| asegurador_eps_id | uuid | NO | FK a `aseguradores_eps.id` |
| regimen_id | uuid | NO | FK a `regimenes.id` |
| poblacion_activa | integer | NO | Población activa |
| poblacion_pagada | integer | NO | Población pagada |
| poblacion_certificada | integer | NO | Población certificada |
| fecha_corte | date | SÍ | Fecha de corte de esta población |

**Restricción:** UNIQUE (planeacion_id, escenario_id, asegurador_eps_id, regimen_id).

---

### 3.4 `formatos_area` (nueva)

Define un formato estándar para cada área, reutilizable en diferentes sedes y planeaciones.

**Justificación:** Evita crear una página independiente por área. La UI futura interpreta la configuración del área y presenta el formulario correspondiente.

**Campos principales:**

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| nombre | text | NO | Nombre del formato (ej. "Consulta Externa", "Hospitalización") |
| unidad_medida | text | NO | Unidad de medida (ej. "consultorios", "camas", "puestos") |
| configuracion_campos | jsonb | NO | Configuración de campos del formulario (jsonb) |
| es_configurable | boolean | NO | Si el formato puede ser configurado por usuario |
| activo | boolean | NO | Si el formato está activo |
| created_at | timestamptz | NO | now() |

**Ejemplo de configuracion_campos:**
```json
{
  "campos": [
    {"nombre": "cantidad_fisica", "tipo": "integer", "unidad": "consultorios", "obligatorio": true},
    {"nombre": "cantidad_habilitada", "tipo": "integer", "unidad": "consultorios", "obligatorio": true}
  ]
}
```

---

### 3.5 `indicadores` (nueva)

Catálogo parametrizable de indicadores y reglas de cálculo.

**Justificación:** Permite parametrizar indicadores sin cambiar código. Los valores del Excel institucional se cargan aquí.

**Campos principales:**

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| formato_area_id | uuid | SÍ | FK a `formatos_area.id` (opcional, si aplica a un formato específico) |
| nombre | text | NO | Nombre del indicador |
| descripcion | text | SÍ | Descripción funcional |
| categoria | text | SÍ | Categoría del indicador |
| regimen_id | uuid | SÍ | FK a `regimenes.id` (opcional, si aplica a un régimen específico) |
| cargo | text | SÍ | Cargo al que aplica (ej. "Enfermera jefe") |
| numerador | text | SÍ | Expresión del numerador |
| denominador | text | SÍ | Expresión del denominador |
| unidad | text | SÍ | Unidad de medida del resultado |
| formula | text | SÍ | Fórmula de cálculo |
| regla_redondeo | text | SÍ | Regla de redondeo (ej. "2_decimales", "entero_superior") |
| vigencia_desde | date | SÍ | Fecha de inicio de vigencia |
| vigencia_hasta | date | SÍ | Fecha de fin de vigencia |
| fuente | text | SÍ | Fuente del indicador |
| observaciones | text | SÍ | Observaciones |
| estado | text | NO | 'activo', 'inactivo' |
| version | integer | NO | Número de versión |
| created_at | timestamptz | NO | now() |
| updated_at | timestamptz | NO | now() |

**Ejemplos conceptuales (NO insertar como reglas definitivas):**
- Atención al usuario: Subsidiado 1:15.000, Contributivo 1:5.000, Especial 1:4.000
- Enfermera jefe: Subsidiado 1:15.000, Contributivo 1:15.000, Especial 1:15.000

---

### 3.6 `planeacion_areas` (nueva)

Vincula áreas a una planeación con sus valores físicos de referencia.

**Justificación:** Diferencia los datos maestros de la sede (`sedes_areas`) de los valores utilizados en una planeación histórica.

**Campos principales:**

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id | uuid | NO | PK |
| planeacion_id | uuid | NO | FK a `planeaciones.id` |
| area_id | uuid | NO | FK a `areas_catalogo.id` |
| formato_area_id | uuid | NO | FK a `formatos_area.id` |
| cantidad_fisica | integer | NO | Cantidad física (datos maestros de la sede) |
| cantidad_habilitada | integer | NO | Cantidad habilitada (datos maestros de la sede) |
| capacidad_disponible | integer | SÍ | Capacidad disponible calculada |
| es_editable | boolean | NO | Si los valores pueden ser modificados en esta planeación |

**Restricción:** UNIQUE (planeacion_id, area_id).

---

### 3.7 `planeacion_resultados` (nueva)

Resultados de dimensionamiento por área y formato.

**Justificación:** Permite comparar capacidad física, demanda actual, demanda incremental, demanda consolidada, disponibilidad, ocupación y ampliación requerida.

**Campos principales:**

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

**Restricción:** UNIQUE (planeacion_id, area_id, formato_area_id).

---

## 4. Relaciones propuestas

| Relación | Cardinalidad | FK | Justificación |
|---|---|---|---|
| `planeaciones` → `sedes` | N:1 | `planeaciones.sede_id` | Una planeación pertenece a una sede |
| `planeaciones` → `usuarios` | N:1 | `planeaciones.responsable_id` | Un responsable por planeación |
| `escenarios_poblacion` → `planeaciones` | N:1 | `escenarios_poblacion.planeacion_id` | Un escenario pertenece a una planeación |
| `planeacion_poblacion` → `planeaciones` | N:1 | `planeacion_poblacion.planeacion_id` | Desglose poblacional de una planeación |
| `planeacion_poblacion` → `escenarios_poblacion` | N:1 | `planeacion_poblacion.escenario_id` | Cada desglose pertenece a un escenario |
| `planeacion_poblacion` → `aseguradores_eps` | N:1 | `planeacion_poblacion.asegurador_eps_id` | Población por asegurador |
| `planeacion_poblacion` → `regimenes` | N:1 | `planeacion_poblacion.regimen_id` | Población por régimen |
| `formatos_area` → (autoreferencial opcional) | — | — | Formatos pueden heredar de otros |
| `indicadores` → `formatos_area` | N:1 | `indicadores.formato_area_id` | Indicador asociado a un formato de área |
| `indicadores` → `regimenes` | N:1 | `indicadores.regimen_id` | Indicador puede aplicar a un régimen |
| `planeacion_areas` → `planeaciones` | N:1 | `planeacion_areas.planeacion_id` | Áreas de una planeación |
| `planeacion_areas` → `areas_catalogo` | N:1 | `planeacion_areas.area_id` | Área del catálogo |
| `planeacion_areas` → `formatos_area` | N:1 | `planeacion_areas.formato_area_id` | Formato usado para esta área |
| `planeacion_resultados` → `planeaciones` | N:1 | `planeacion_resultados.planeacion_id` | Resultados de una planeación |
| `planeacion_resultados` → `areas_catalogo` | N:1 | `planeacion_resultados.area_id` | Área del resultado |
| `planeacion_resultados` → `formatos_area` | N:1 | `planeacion_resultados.formato_area_id` | Formato del resultado |
| `planeacion_resultados` → `indicadores` | N:1 | `planeacion_resultados.indicador_id` | Indicador usado en el cálculo |

---

## 5. Datos maestros vs datos históricos

| Tabla | Tipo de dato | Origen |
|---|---|---|
| `sedes` | Maestro | Existente (migración 0001) |
| `areas_catalogo` | Maestro | Existente (migración 0001) |
| `area_categorias` | Maestro | Existente (migración 0001) |
| `regimenes` | Maestro | Existente (migración 0006) |
| `aseguradores_eps` | Maestro | Existente (migración 0001) |
| `servicios` | Maestro | Existente (migración 0004) |
| `frecuencias` | Maestro | Existente (migración 0006) |
| `formatos_area` | Maestro | Nueva (configurable por institución) |
| `indicadores` | Maestro | Nueva (parametrizable vía Excel institucional) |
| `planeaciones` | Histórico | Nueva (una versión por planeación) |
| `escenarios_poblacion` | Histórico | Nueva (vinculado a planeación) |
| `planeacion_poblacion` | Histórico | Nueva (valores poblacionales de la versión) |
| `planeacion_areas` | Histórico | Nueva (valores físicos de la versión) |
| `planeacion_resultados` | Histórico | Nueva (resultados de la versión) |

---

## 6. Estrategia de versionamiento

1. **Versión de planeación:** Cada planeación tiene un campo `version` (texto) y `estado`. Se puede crear una nueva versión copiando una planeación aprobada e incrementando la versión.
2. **Versionamiento de indicadores:** La tabla `indicadores` tiene campo `version` (integer). Cuando se modifica un indicador, se crea una nueva versión en lugar de actualizar en su lugar.
3. **Trazabilidad de resultados:** `planeacion_resultados.parametros_utilizados` (jsonb) almacena los parámetros, fórmulas y constantes usados en el cálculo, permitiendo reproducir los resultados incluso si cambian los datos maestros o indicadores posteriores.
4. **Inmutabilidad de resultados:** Una vez calculados, los resultados de una planeación aprobada no se modifican; se crea una nueva versión de la planeación.

---

## 7. Dependencias entre fases

| Fase | Dependencia | Tablas nuevas requeridas |
|---|---|---|
| Fase 1 (actual) | — | Ninguna (solo documentación) |
| Fase 2 | Modelo de datos aprobado | `planeaciones`, `escenarios_poblacion`, `planeacion_poblacion`, `formatos_area`, `indicadores`, `planeacion_areas`, `planeacion_resultados` |
| Fase 3 | CRUD de planeaciones | Todas las de Fase 2 + RLS policies |
| Fase 4 | Motor de dimensionamiento | Todas las de Fase 2 + lógica de cálculo |
| Fase 5 | Excel institucional | `indicadores` (carga de parámetros), `formatos_area` (configuración) |

---

## 8. Justificación de cada entidad

| Entidad | Justificación |
|---|---|
| `planeaciones` | Raíz del módulo; agrupa versión, estado, responsable, escenario y fechas. |
| `escenarios_poblacion` | Permite distinguir población actual / nueva / consolidada como requerido. |
| `planeacion_poblacion` | Desglose por asegurador y régimen; evita asumir un único régimen para población nueva. |
| `formatos_area` | Permite reutilizar el mismo formato de área en diferentes sedes y planeaciones sin crear página por área. |
| `indicadores` | Parametrización de indicadores, fórmulas, unidades y reglas de redondeo sin cambiar código. |
| `planeacion_areas` | Diferencia datos maestros de la sede de los valores utilizados en una planeación histórica. |
| `planeacion_resultados` | Almacena resultados comparativos (capacidad, demanda, disponibilidad, ocupación, ampliación). |

---

## 9. Criterio de aceptación — Tarea 8

- [x] El modelo permite desarrollar las fases posteriores sin duplicar catálogos ni crear estructuras diferentes para cada área.
- [x] Incluye diagrama entidad-relación, descripción de entidades, relaciones, campos principales y justificación.
- [x] Identifica datos maestros y datos históricos.
- [x] Define estrategia de versionamiento.
- [x] Identifica dependencias entre fases.
- [x] No se implementa el modelo (solo propuesta).

**Tarea 8: COMPLETADA.** Entregable generado en `docs/planeacion/fase-1/08-modelo-datos-objetivo.md`.

---

Siguiente: Tarea 9 — Estrategia de migraciones y compatibilidad.