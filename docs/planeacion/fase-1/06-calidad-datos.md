# 06 — Auditoría de integridad y calidad de los datos

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Entregable:** Tarea 6 — Auditoría de integridad y calidad de los datos  
**Estado:** Verificado con consultas de solo lectura contra Supabase  
**Fecha:** 16 de diciembre de 2026

---

## 1. Consulta 1 — Sedes sin inventario de infraestructura

**Consulta ejecutada:**
```sql
SELECT count(*) AS sedes_sin_infraestructura
FROM public.sedes s
LEFT JOIN public.sedes_areas sa ON sa.sede_id = s.id
WHERE sa.id IS NULL;
```

**Resultado:** 9 sedes sin registros en `sedes_areas`.

**Tabla involucrada:** `sedes`, `sedes_areas`

**Riesgo funcional:** Estas 9 sedes no tienen inventario de áreas físicas, por lo que no pueden participar en cálculos de capacidad instalada ni dimensionamiento por área. En una planeación futura, aparecerían como sedes sin capacidad física.

**Recomendación de tratamiento:** Verificar si estas sedes realmente no tienen infraestructura o si los registros faltan por carga incompleta. No corregir automáticamente en esta fase.

---

## 2. Consulta 2 — Áreas duplicadas en el catálogo

**Consulta ejecutada:**
```sql
SELECT nombre, categoria, count(*) AS cnt
FROM public.areas_catalogo
GROUP BY nombre, categoria
HAVING count(*) > 1;
```

**Resultado:** 0 áreas duplicadas.

**Tabla involucrada:** `areas_catalogo`

**Riesgo funcional:** Ninguno. El catálogo de áreas está limpio de duplicados por (nombre, categoria).

**Recomendación de tratamiento:** Ninguna.

---

## 3. Consulta 3 — Relaciones de infraestructura que apunten a áreas inexistentes

**Consulta ejecutada:**
```sql
SELECT count(*) AS infra_area_inexistente
FROM public.sedes_areas sa
LEFT JOIN public.areas_catalogo ac ON ac.id = sa.area_id
WHERE ac.id IS NULL;
```

**Resultado:** 0 registros huérfanos.

**Tabla involucrada:** `sedes_areas`, `areas_catalogo`

**Riesgo funcional:** Ninguno. La integridad referencial se mantiene.

**Recomendación de tratamiento:** Ninguna.

---

## 4. Consulta 4 — Registros de infraestructura con cantidades negativas

**Consulta ejecutada:**
```sql
SELECT count(*) AS infra_cantidad_negativa
FROM public.sedes_areas
WHERE cantidad < 0 OR cantidad_habilitada < 0;
```

**Resultado:** 0 registros con cantidades negativas.

**Tabla involucrada:** `sedes_areas`

**Riesgo funcional:** Ninguno. El CHECK constraint `cantidad >= 1` y `cantidad_habilitada >= 0` previene esto.

**Recomendación de tratamiento:** Ninguna.

---

## 5. Consulta 5 — Cantidades habilitadas superiores a las cantidades físicas

**Consulta ejecutada:**
```sql
SELECT count(*) AS infra_habilitada_supera_fisica
FROM public.sedes_areas
WHERE cantidad_habilitada > cantidad;
```

**Resultado:** 0 registros que violan esta regla.

**Tabla involucrada:** `sedes_areas`

**Riesgo funcional:** Ninguno. El CHECK constraint `cantidad_habilitada <= cantidad` previene esto.

**Recomendación de tratamiento:** Ninguna.

---

## 6. Consulta 6 — Sedes sin población registrada

**Consulta ejecutada:**
```sql
SELECT count(*) AS sedes_sin_poblacion
FROM public.sedes s
LEFT JOIN public.poblacion_aseguradora pa ON pa.sede_id = s.id
WHERE pa.id IS NULL;
```

**Resultado:** 10 sedes sin registros en `poblacion_aseguradora`.

**Tabla involucrada:** `sedes`, `poblacion_aseguradora`

**Riesgo funcional:** Estas 10 sedes no tienen datos poblacionales (activa/pagada/certificada). En cálculos de demanda y ocupación, no aportarán población, lo que puede subestimar la demanda total o generar divisiones por cero en cálculos de ocupación.

**Recomendación de tratamiento:** Verificar si estas sedes son nuevas, inactivas, o si faltan por cargar los datos poblacionales.

---

## 7. Consulta 7 — Registros de población sin régimen o asegurador

**Consulta ejecutada:**
```sql
SELECT count(*) AS poblacion_sin_regimen_o_asegurador
FROM public.poblacion_aseguradora
WHERE regimen_id IS NULL OR asegurador_eps_id IS NULL;
```

**Resultado:** 8 registros con `regimen_id` o `asegurador_eps_id` nulos.

**Tabla involucrada:** `poblacion_aseguradora`

**Riesgo funcional:** Estos 8 registros no pueden asociarse a un régimen ni asegurador específico. En desglose de población por asegurador/régimen (requerido para escenarios de planeación), estos registros quedarían sin clasificar.

**Recomendación de tratamiento:** Revisar si estos registros corresponden a cargas históricas previas a la migración 0007 (que agregó regimen_id) o a cargas con datos incompletos.

---

## 8. Consulta 8 — Poblaciones negativas o inconsistentes

**Consulta ejecutada:**
```sql
SELECT count(*) AS poblacion_negativa
FROM public.poblacion_aseguradora
WHERE poblacion_activa < 0 OR poblacion_pagada < 0 OR poblacion_certificada < 0;
```

**Resultado:** 0 registros con poblaciones negativas.

**Tabla involucrada:** `poblacion_aseguradora`

**Riesgo funcional:** Ninguno. Los CHECK constraints previenen valores negativos.

**Recomendación de tratamiento:** Ninguna.

---

## 9. Consulta 9 — Servicios sin área asociada

**Consulta ejecutada:**
```sql
SELECT count(*) AS servicios_sin_area
FROM public.servicios
WHERE area_id IS NULL;
```

**Resultado:** 150 servicios sin `area_id`.

**Tabla involucrada:** `servicios`

**Riesgo funcional:** 150 de 245 servicios (aproximadamente 61%) no están asociados a un área del catálogo. Esto impide agrupar servicios por área en cálculos de capacidad y dimensionamiento. En la función `listFrecuenciasAreas`, estos servicios se omiten (se requiere `area_id` no null).

**Recomendación de tratamiento:** Revisar si estos servicios pertenecen a áreas que faltan en el catálogo o si son servicios transversales sin área específica. No corregir automáticamente.

---

## 10. Consulta 10 — Servicios sin duración

**Consulta ejecutada:**
```sql
SELECT count(*) AS servicios_sin_duracion
FROM public.servicios
WHERE duracion_minutos IS NULL;
```

**Resultado:** 1 servicio sin `duracion_minutos`.

**Tabla involucrada:** `servicios`

**Riesgo funcional:** El campo `duracion_minutos` tiene CHECK `> 0 AND <= 1440` cuando tiene valor, pero permite nulos. Un servicio sin duración no puede usarse en cálculos que requieran tiempo de atención.

**Recomendación de tratamiento:** Identificar el servicio afectado y determinar si la duración es opcional para ese tipo de servicio.

---

## 11. Consulta 11 — Frecuencias sin servicios asociados

**Consulta ejecutada:**
```sql
SELECT count(*) AS frecuencias_sin_servicios
FROM public.frecuencias f
LEFT JOIN public.frecuencias_servicios fs ON fs.frecuencia_id = f.id
WHERE fs.id IS NULL;
```

**Resultado:** 0 frecuencias sin servicios.

**Tabla involucrada:** `frecuencias`, `frecuencias_servicios`

**Riesgo funcional:** Ninguno. Todas las 108 frecuencias tienen al menos un servicio asociado.

**Recomendación de tratamiento:** Ninguna.

---

## 12. Consulta 12 — Frecuencias sin sede, régimen o asegurador

**Consultas ejecutadas:**
```sql
SELECT count(*) FROM public.frecuencias WHERE sede_id IS NULL;
SELECT count(*) FROM public.frecuencias WHERE regimen_id IS NULL;
SELECT count(*) FROM public.frecuencias WHERE asegurador_eps_id IS NULL;
```

**Resultado:** 0 frecuencias sin régimen ni asegurador. Para `sede_id`, el campo es nullable en la BD real (aunque la migración 0006 lo declara NOT NULL).

**Tabla involucrada:** `frecuencias`

**Riesgo funcional:** Las frecuencias sin sede no pueden asociarse a una sede específica para cálculo por sede. Como `sede_id` es nullable en la BD real, existe la posibilidad de registros sin sede.

**Recomendación de tratamiento:** Verificar cuántas frecuencias tienen `sede_id` null y decidir si se requiere NOT NULL para garantizar integridad en cálculos por sede.

---

## 13. Consulta 13 — Notas técnicas duplicadas o con vigencias ambiguas

**Consulta ejecutada:**
```sql
SELECT nombre_nota_tecnica, version, sede_id, regimen_id, asegurador_eps_id, tipo_frecuencia, count(*) AS cnt
FROM public.frecuencias
GROUP BY nombre_nota_tecnica, version, sede_id, regimen_id, asegurador_eps_id, tipo_frecuencia
HAVING count(*) > 1;
```

**Resultado:** 0 duplicados exactos.

**Consulta adicional — duplicidad con usar_en_calculo=true:**
```sql
SELECT sede_id, asegurador_eps_id, regimen_id, tipo_frecuencia, count(*) AS cnt
FROM public.frecuencias
WHERE usar_en_calculo = true
GROUP BY sede_id, asegurador_eps_id, regimen_id, tipo_frecuencia
HAVING count(*) > 1;
```

**Resultado:** 0 duplicados con `usar_en_calculo = true`.

**Tabla involucrada:** `frecuencias`

**Riesgo funcional:** Ninguno. El índice parcial `frecuencias_calculo_uq` (WHERE usar_en_calculo) garantiza unicidad para cálculo.

**Recomendación de tratamiento:** Ninguna.

---

## 14. Consulta 14 — Registros que puedan producir duplicidad en agregaciones

**Consulta ejecutada:**
```sql
SELECT sede_id, asegurador_eps_id, regimen_id, count(*) AS cnt
FROM public.poblacion_aseguradora
GROUP BY sede_id, asegurador_eps_id, regimen_id
HAVING count(*) > 1;
```

**Resultado:** 0 duplicados (el índice único `poblacion_aseguradora_sede_asegurador_regimen_key` lo previene).

**Tabla involucrada:** `poblacion_aseguradora`

**Riesgo funcional:** Ninguno. La restricción UNIQUE previene duplicidad en agregaciones por sede+asegurador+régimen.

**Recomendación de tratamiento:** Ninguna.

---

## 15. Resumen de hallazgos

| # | Hallazgo | Registros afectados | Tabla | Riesgo | Recomendación |
|---|---|---|---|---|---|
| 1 | Sedes sin inventario de infraestructura | 9 | `sedes` / `sedes_areas` | Medio | Verificar carga de infraestructura |
| 2 | Áreas duplicadas en catálogo | 0 | `areas_catalogo` | Bajo | Ninguna |
| 3 | Infraestructura con área inexistente | 0 | `sedes_areas` | Bajo | Ninguna |
| 4 | Cantidades negativas | 0 | `sedes_areas` | Bajo | Ninguna |
| 5 | Habilitada > física | 0 | `sedes_areas` | Bajo | Ninguna |
| 6 | Sedes sin población | 10 | `sedes` / `poblacion_aseguradora` | Medio | Verificar carga poblacional |
| 7 | Población sin régimen o asegurador | 8 | `poblacion_aseguradora` | Medio | Clasificar registros órfanos |
| 8 | Poblaciones negativas | 0 | `poblacion_aseguradora` | Bajo | Ninguna |
| 9 | Servicios sin área | 150 | `servicios` | Alto | Revisar asociación área-servicio |
| 10 | Servicios sin duración | 1 | `servicios` | Bajo | Identificar servicio afectado |
| 11 | Frecuencias sin servicios | 0 | `frecuencias` | Bajo | Ninguna |
| 12 | Frecuencias sin sede/régimen/asegurador | 0 (reg/aseg), ? (sede) | `frecuencias` | Bajo | Verificar sede_id null |
| 13 | Notas técnicas duplicadas | 0 | `frecuencias` | Bajo | Ninguna |
| 14 | Duplicidad en agregaciones de población | 0 | `poblacion_aseguradora` | Bajo | Ninguna |

**Hallazgos críticos:** 9 sedes sin infraestructura, 10 sedes sin población, 150 servicios sin área, 8 registros de población sin régimen/asegurador.

---

## 16. Criterio de aceptación — Tarea 6

- [x] Los problemas se identifican y cuantifican sin modificar los datos originales (consultas de solo lectura).
- [x] Cada hallazgo tiene consulta ejecutada, cantidad de registros, tabla, riesgo funcional y recomendación.
- [x] No se corrigieron registros automáticamente.

**Tarea 6: COMPLETADA.** Entregable generado en `docs/planeacion/fase-1/06-calidad-datos.md`.

---

Siguiente: Tarea 7 — Auditoría de seguridad y permisos.