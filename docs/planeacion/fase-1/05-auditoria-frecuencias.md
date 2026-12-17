# 05 — Auditoría de unidades y vigencias de las frecuencias

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Entregable:** Tarea 5 — Auditoría de unidades y vigencias de las frecuencias  
**Estado:** Verificado contra esquema de Supabase y código fuente  
**Fecha:** 16 de diciembre de 2026

---

## 1. Estructura de las tablas de frecuencias

### `frecuencias` (encabezado)

| Columna | Tipo | Nulo | Default | Descripción |
|---|---|---|---|---|
| id | uuid | NO | gen_random_uuid() | PK |
| tipo_frecuencia | text | NO | null | 'nota_tecnica_viva', 'ejecucion_servicios', 'asegurador' (CHECK) |
| nombre_nota_tecnica | text | NO | null | Nombre de la nota técnica |
| sede_id | uuid | SÍ | null | FK a sedes.id (nullable en BD real; mig 0006 dice NOT NULL) |
| regimen_id | uuid | NO | null | FK a regimenes.id |
| asegurador_eps_id | uuid | NO | null | FK a aseguradores_eps.id |
| version | text | NO | null | Regex: `^[A-Za-z0-9][A-Za-z0-9._-]*$` |
| activo | boolean | NO | true | Indica si la frecuencia está activa |
| created_at | timestamptz | NO | now() | |
| updated_at | timestamptz | NO | now() | |
| usar_en_calculo | boolean | NO | false | Indica si se usa en cálculos de capacidad |

**No tiene columnas de fecha de inicio ni fecha de fin de vigencia.**

### `frecuencias_servicios` (detalle)

| Columna | Tipo | Nulo | Default | Descripción |
|---|---|---|---|---|
| id | uuid | NO | gen_random_uuid() | PK |
| frecuencia_id | uuid | NO | null | FK a frecuencias.id |
| servicio_id | uuid | NO | null | FK a servicios.id |
| frecuencia | numeric | NO | null | Valor numérico (CHECK >= 0) |
| created_at | timestamptz | NO | now() | |
| updated_at | timestamptz | NO | now() | |

**No tiene columna de duración (duracion_minutos está en `servicios`). No tiene campo de unidad.**

---

## 2. Dimensiones identificadas de la frecuencia

| Dimensión | Campo | Estado | Observación |
|---|---|---|---|
| Tipo de frecuencia | `tipo_frecuencia` | Confirmada | Valores: `nota_tecnica_viva`, `ejecucion_servicios`, `asegurador` |
| Unidad de la frecuencia | No existe campo | **PENDIENTE_DE_VALIDACION** | No hay columna que indique si la frecuencia es por usuario, por afiliado, por evento, por día, por mes, etc. |
| Valor numérico | `frecuencias_servicios.frecuencia` | Confirmada | Numérico decimal >= 0, pero sin unidad asociada |
| Duración del servicio | `servicios.duracion_minutos` | Confirmada | Minutos (CHECK > 0 AND <= 1440) |
| Sede | `frecuencias.sede_id` | Confirmada (nullable en BD) | FK a sedes.id |
| Régimen | `frecuencias.regimen_id` | Confirmada | FK a regimenes.id |
| Asegurador | `frecuencias.asegurador_eps_id` | Confirmada | FK a aseguradores_eps.id |
| Versión | `frecuencias.version` | Confirmada | Texto alfanumérico con regex |
| Estado activo | `frecuencias.activo` | Confirmada | Boolean |
| Uso en cálculo | `frecuencias.usar_en_calculo` | Confirmada | Boolean; índice parcial único WHERE usar_en_calculo |

---

## 3. Vigencia de las frecuencias

| Aspecto | Hallazgo | Estado |
|---|---|---|
| Fecha de inicio de vigencia | No existe columna | **PENDIENTE_DE_VALIDACION** |
| Fecha de fin de vigencia | No existe columna | **PENDIENTE_DE_VALIDACION** |
| Campo de versión | `frecuencias.version` (texto) | Confirmada |
| Campo activo | `frecuencias.activo` (boolean) | Confirmada |
| Control de versiones | Solo por texto `version`, sin fechas | Confirmada |
| Múltiples versiones activas para misma combinación | Posible (único por versión diferente) | Confirmada |

**Brecha crítica:** No existe mecanismo de fechas de vigencia (inicio/fin). La única forma de distinguir versiones es el campo `version` (texto) y el booleano `activo`. No se puede determinar programáticamente qué frecuencia estaba vigente en una fecha histórica dada.

---

## 4. Relación de frecuencia con sede, régimen y asegurador

| Relación | Campo | Estado | Observación |
|---|---|---|---|
| Frecuencia → Sede | `frecuencias.sede_id` | Confirmada | FK a sedes.id. **Nullable en BD real** (discrepancia con migración 0006 que dice NOT NULL). |
| Frecuencia → Régimen | `frecuencias.regimen_id` | Confirmada | FK a regimenes.id (NOT NULL) |
| Frecuencia → Asegurador | `frecuencias.asegurador_eps_id` | Confirmada | FK a aseguradores_eps.id (NOT NULL) |
| Frecuencia → Servicio | `frecuencias_servicios.servicio_id` | Confirmada | FK a servicios.id |
| Servicio → Área | `servicios.area_id` | Confirmada | FK a areas_catalogo.id (nullable) |

---

## 5. Múltiples notas técnicas activas para misma combinación

El índice `frecuencias_calculo_uq` es un **índice único parcial**:
```
CREATE UNIQUE INDEX frecuencias_calculo_uq ON public.frecuencias
USING btree (sede_id, asegurador_eps_id, regimen_id, tipo_frecuencia)
NULLS NOT DISTINCT WHERE usar_en_calculo;
```

Esto significa:
- Solo puede haber **una** frecuencia con `usar_en_calculo = true` por combinación de (sede_id, asegurador_eps_id, regimen_id, tipo_frecuencia).
- Pero puede haber múltiples registros con `usar_en_calculo = false` para la misma combinación.
- Si `sede_id` es NULL, el índice permite múltiples filas NULL (NULLS NOT DISTINCT).

**Conclusión:** Para cálculo (`usar_en_calculo = true`), no puede haber duplicidad por combinación. Para otros casos, sí puede haber varias notas técnicas activas.

---

## 6. Cómo se seleccionan las frecuencias en el cálculo actual

Archivo: `lib/capacidad/queries.ts`, función `listFrecuenciasAreas()`

El filtro aplicado es:
```sql
.eq("activo", true)
.eq("usar_en_calculo", true)
.in("tipo_frecuencia", ["nota_tecnica_viva", "ejecucion_servicios"])
```

Luego, en el código TypeScript:
- Itera sobre `frecuencias_servicios` de cada frecuencia.
- Solo considera servicios con `area_id` no null y `activo = true`.
- Agrupa por `sedeId | areaId`.
- Suma `frecuencia` por tipo (`notaTecnica` o `ejecucion`).
- Multiplica por población de la sede para obtener `freqPop`.
- Aplica `calcularCapacidadDesdeFreqPop`.

**Selección actual:** Solo frecuencias marcadas como `activo = true` y `usar_en_calculo = true`. No se filtra por fecha de vigencia (no existe).

---

## 7. Registros incompletos o ambiguos

| Hallazgo | Tabla | Cantidad | Riesgo funcional | Recomendación |
|---|---|---|---|---|
| `sede_id` nullable | `frecuencias` | Por verificar | Frecuencias sin sede no pueden asociarse a una sede específica para cálculo | Verificar cuántas tienen sede_id null y por qué |
| Sin unidad de frecuencia | `frecuencias_servicios.frecuencia` | Todos los 7811 registros | No se sabe si el valor es por usuario, por afiliado, por evento, etc. | Definir y documentar la unidad; agregar campo si es necesario |
| Sin fecha de vigencia | `frecuencias` | Todos los 108 registros | No se puede determinar qué frecuencia estaba vigente en una fecha dada | Agregar campos fecha_inicio y fecha_fin |
| `version` como único control de versión | `frecuencias` | 108 registros | El versionamiento es solo textual, sin semántica de fechas | Complementar con fechas de vigencia |
| Múltiples notas activas (usar_en_calculo = false) | `frecuencias` | Por verificar | Puede haber confusión sobre qué nota técnica usar | Documentar regla de selección cuando usar_en_calculo = false |

---

## 8. Unidades marcadas como PENDIENTE_DE_VALIDACION

| Dato | Motivo |
|---|---|
| Unidad de `frecuencias_servicios.frecuencia` | No existe columna que indique si es por usuario, por afiliado, por evento, por día, mes o año. No deducir del valor numérico. |
| Unidad de `freqPop` (resultado de frecuencia × población) | Depende de la unidad de frecuencia, que está indefinida. |
| Unidad de salida de `calcularCapacidadDesdeFreqPop` | Capacidad en qué unidad (consultorios, horas-persona, etc.) no está documentada. |

---

## 9. Criterio de aceptación — Tarea 5

- [x] Cada dimensión de la frecuencia queda identificada (tipo, valor, unidad, sede, régimen, asegurador, versión, activo, usar_en_calculo).
- [x] Las ambigüedades quedan documentadas (sin unidad, sin fecha de vigencia, sede_id nullable).
- [x] Los campos no confirmados están marcados como `PENDIENTE_DE_VALIDACION`.
- [x] No se dedujo la unidad a partir del valor numérico.

**Tarea 5: COMPLETADA.** Entregable generado en `docs/planeacion/fase-1/05-auditoria-frecuencias.md`.

---

Siguiente: Tarea 6 — Auditoría de integridad y calidad de los datos.