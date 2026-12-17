# 04 — Auditoría de fórmulas y reglas de cálculo

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Entregable:** Tarea 4 — Auditoría de las reglas y fórmulas existentes  
**Estado:** Verificado contra código fuente (sin modificaciones)  
**Fecha:** 16 de diciembre de 2026

---

## 1. Archivos inspeccionados

| Archivo | Ruta | Funciones principales |
|---|---|---|
| Agregaciones de capacidad | `lib/capacidad/agregaciones.ts` | `resumenInfraestructura`, `calcularCapacidadDesdeFreqPop`, `categoriaOcupacion`, `resumenPoblacion` |
| Utilidades de ocupación | `lib/sedes/ocupacion-utils.ts` | `calcularOcupacion`, `colorOcupacion`, `formatoNumero`, `formatoPct`, `resumenMapa` |
| Consultas de capacidad | `lib/capacidad/queries.ts` | `listSedesPoblacion`, `listSedesInfraestructura`, `listFrecuenciasAreas` |

---

## 2. Catálogo de fórmulas documentadas

### FÓRMULA 1 — Ocupación porcentual (mapa y resumen)

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Ocupación porcentual |
| Archivo | `lib/sedes/ocupacion-utils.ts` (líneas 53-59) |
| Entrada | `poblacion` (number), `capacidad` (number \| null \| undefined) |
| Operación | `(poblacion / capacidad) * 100` |
| Unidad de entrada | Población: número de usuarios (pendiente de confirmar). Capacidad: número de usuarios (pendiente de confirmar). |
| Unidad de salida | Porcentaje (number) |
| Redondeo | Sin redondeo explícito; el formateo se aplica en `formatoPct` con 1 decimal |
| Supuestos | Capacidad > 0. Si capacidad <= 0 o es null, retorna null. |
| Estado | Pendiente de validación institucional |

---

### FÓRMULA 2 — Categoría de ocupación (sin / cerca / disp)

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Clasificación de categoría de ocupación |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 267-276) |
| Entrada | `poblacion` (number), `capacidad` (number \| null \| undefined) |
| Operación | `ocupacion = poblacion / capacidad`; si `ocupacion >= 1` → "sin"; si `ocupacion > 0.8` → "cerca"; si no → "disp" |
| Unidad de entrada | Población y capacidad en misma unidad (usuarios) |
| Unidad de salida | Categoría de texto: `"sin"`, `"cerca"`, `"disp"` |
| Redondeo | Sin redondeo (comparación directa) |
| Supuestos | Capacidad > 0. Umbrales fijos: 100% y 80%. |
| Estado | Pendiente de validación institucional |

---

### FÓRMULA 3 — Capacidad desde frecuencia y población (servicios no de enfermería)

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Capacidad desde frecuencia y población (no enfermería) |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 397-406) |
| Entrada | `freqPop` (number = frecuencia × población), `esEnfermeriaArea` (boolean) |
| Operación | `horas = (freqPop * 20) / 60`; `resultado = Math.round((horas / 135 / 2) * 100) / 100` |
| Unidad de entrada | `freqPop`: valor derivado (frecuencia × población, unidad pendiente). 20: minutos por atención. 135: horas base. 2: factor divisor. |
| Unidad de salida | Capacidad requerida (número decimal, 2 decimales) |
| Redondeo | `Math.round(valor * 100) / 100` (2 decimales) |
| Supuestos | Se aplica cuando `esEnfermeriaArea` es falso. Factor 2 no documentado en el código. |
| Estado | Pendiente de validación institucional |

---

### FÓRMULA 4 — Capacidad desde frecuencia y población (enfermería)

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Capacidad desde frecuencia y población (enfermería) |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 397-406) |
| Entrada | `freqPop` (number = frecuencia × población), `esEnfermeriaArea` (boolean = true) |
| Operación | `horas = (freqPop * 20) / 60`; `resultado = Math.round(((60 / 20) * (horas / 540)) * 100) / 100` |
| Unidad de entrada | `freqPop`: valor derivado. 20: minutos por atención. 60: minutos por hora. 540: minutos base (9 horas × 60). |
| Unidad de salida | Capacidad requerida (número decimal, 2 decimales) |
| Redondeo | `Math.round(valor * 100) / 100` (2 decimales) |
| Supuestos | Se aplica cuando el nombre o categoría del área incluye "enfermeria". 540 minutos = 9 horas (supuesto no documentado). |
| Estado | Pendiente de validación institucional |

---

### FÓRMULA 5 — Detección de área de enfermería

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Detección de área de enfermería |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 391-395) |
| Entrada | `nombre` (string del área), `categoria` (string de la categoría) |
| Operación | `n = normalizarArea(nombre)`; `c = normalizarArea(categoria)`; retorna true si `n.includes("enfermeria") || c.includes("enfermeria")` |
| Unidad de entrada | Texto (nombre y categoría del área) |
| Unidad de salida | Booleano |
| Redondeo | N/A |
| Supuestos | Cualquier área con "enfermeria" en nombre o categoría se trata como enfermería para el cálculo. |
| Estado | Pendiente de validación institucional |

---

### FÓRMULA 6 — Normalización de nombre de área

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Normalización de texto de área |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 143-149) |
| Entrada | `value` (string) |
| Operación | `trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")` |
| Unidad de entrada | Texto |
| Unidad de salida | Texto normalizado (sin tildes, minúsculas) |
| Redondeo | N/A |
| Supuestos | Se usa para comparación tolerante de nombres de áreas. |
| Estado | Validada (utilidad de texto, no fórmula de negocio) |

---

### FÓRMULA 7 — Población por tipo (activa/pagada/certificada)

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Suma de población por tipo |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 260-265) |
| Entrada | `sede.filasEps` (array de {activa, pagada, certificada}), `tipo` ("activa" \| "pagada" \| "certificada") |
| Operación | `reduce` sumando `fila[tipo]` sobre todas las filas EPS de la sede |
| Unidad de entrada | Números enteros de población |
| Unidad de salida | Número entero (total de población) |
| Redondeo | N/A (suma entera) |
| Supuestos | Cada fila EPS tiene los tres campos poblacionales. |
| Estado | Validada (utilidad de agregación) |

---

### FÓRMULA 8 — Capacidad de una sede (inicial vs actual)

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Selección de capacidad de sede |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 253-258) |
| Entrada | `sede` (con `capacidadInicial` y `capacidadActual`), `tipo` ("inicial" \| "actual") |
| Operación | Retorna `sede.capacidadInicial` si tipo === "inicial", si no `sede.capacidadActual` |
| Unidad de entrada | Números enteros de capacidad |
| Unidad de salida | Número entero o null |
| Redondeo | N/A |
| Supuestos | `capacidadInicial` viene de `sedes.capacidad_inicial`; `capacidadActual` viene de `sedes.capacidad_usuarios`. |
| Estado | Validada (utilidad de selección) |

---

### FÓRMULA 9 — Resumen poblacional agregado

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Resumen agregado de capacidad y población |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 278-301) |
| Entrada | `sedes` (array), `capacidad` (tipo), `poblacion` (tipo) |
| Operación | Suma de capacidades y poblaciones por sede; calcula ocupación total con FÓRMULA 1; cuenta categorías con FÓRMULA 2 |
| Unidad de entrada | Números de capacidad y población |
| Unidad de salida | Objeto {capacidad, poblacion, ocupacion, conteo} |
| Redondeo | Heredado de FÓRMULA 1 |
| Supuestos | Todas las sedes usan la misma unidad de capacidad y población. |
| Estado | Pendiente de validación institucional (hereda supuestos de FÓRMULAS 1 y 2) |

---

### FÓRMULA 10 — Resumen de infraestructura (capacidad por área)

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Resumen de infraestructura por área |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 408-593) |
| Entrada | `sedes` (con `sedes_areas` y `poblacion_aseguradora`), `frecuencias` (filtradas), `filtros` |
| Operación | 1) Suma `cantidad_habilitada` por área → `capacidadActual`. 2) Calcula población por sede según filtro. 3) Multiplica frecuencia por población → `freqPop`. 4) Aplica FÓRMULA 3 o 4 según sea enfermería → `capacidadPlaneacion` y `capacidadEjecucion`. 5) Suma todas las áreas. |
| Unidad de entrada | Cantidades físicas, población, frecuencias |
| Unidad de salida | Objeto `ResumenInfra` con totales y array de `AreaFila` |
| Redondeo | Heredado de FÓRMULAS 3 y 4 |
| Supuestos | Solo áreas con `mide_capacidad_ocupacion = true` se consideran. La población se distribuye por proporción de población activa si es personalizada. |
| Estado | Pendiente de validación institucional (hereda supuestos de fórmulas subyacentes) |

---

### FÓRMULA 11 — Población personalizada por proporción

| Elemento | Descripción |
|---|---|
| Nombre de la fórmula | Distribución de población personalizada por sede |
| Archivo | `lib/capacidad/agregaciones.ts` (líneas 477-492) |
| Entrada | `totalActiva` (number), `pobActivaSede` (number), `personalizada` (number), `filtradas.length` (number) |
| Operación | `proporcion = pobActivaSede / totalActiva`; si `totalActiva > 0`, `poblacionSede = personalizada * proporcion`; si no, `personalizada / filtradas.length` |
| Unidad de entrada | Números de población |
| Unidad de salida | Número de población asignada a la sede |
| Redondeo | N/A |
| Supuestos | La población personalizada se distribuye proporcionalmente a la población activa de cada sede. |
| Estado | Pendiente de validación institucional |

---

## 3. Constantes numéricas codificadas (hardcoded)

| Constante | Valor | Archivo | Línea | Contexto | Estado |
|---|---|---|---|---|---|
| Minutos por atención | 20 | `lib/capacidad/agregaciones.ts` | 401 | `horas = (freqPop * 20) / 60` | Pendiente de validación |
| Horas base (no enfermería) | 135 | `lib/capacidad/agregaciones.ts` | 405 | `horas / 135 / 2` | Pendiente de validación |
| Minutos base (enfermería) | 540 | `lib/capacidad/agregaciones.ts` | 403 | `horas / 540` | Pendiente de validación |
| Minutos por hora | 60 | `lib/capacidad/agregaciones.ts` | 401, 403 | Conversión minutos→horas | Validada (constante matemática) |
| Factor divisor (no enfermería) | 2 | `lib/capacidad/agregaciones.ts` | 405 | `horas / 135 / 2` | Pendiente de validación |
| Umbral ocupación "sin" | 100% (>= 1) | `lib/capacidad/agregaciones.ts` | 273 | `ocupacion >= 1` | Pendiente de validación |
| Umbral ocupación "cerca" | 80% (> 0.8) | `lib/capacidad/agregaciones.ts` | 274 | `ocupacion > 0.8` | Pendiente de validación |
| Decimales de redondeo | 2 | `lib/capacidad/agregaciones.ts` | 403, 405 | `Math.round(x * 100) / 100` | Validada (implementación) |

**Importante:** Las constantes 20, 135, 540 y el factor 2 **no tienen soporte documental visible en el código ni en las migraciones**. No se asumen como reglas institucionales aprobadas. Están marcadas como `PENDIENTE_DE_VALIDACION`.

---

## 4. Unidades utilizadas

| Variable | Unidad identificada | Estado |
|---|---|---|
| `poblacion_activa`, `poblacion_pagada`, `poblacion_certificada` | Número de usuarios/afiliados | Pendiente de confirmar |
| `capacidad_inicial`, `capacidad_usuarios` | Número de usuarios | Pendiente de confirmar |
| `cantidad`, `cantidad_habilitada` | Cantidad física de unidades (consultorios, camas, etc.) | Pendiente de confirmar |
| `frecuencia` (frecuencias_servicios) | Valor numérico decimal sin unidad definida | PENDIENTE_DE_VALIDACION |
| `duracion_minutos` (servicios) | Minutos | Confirmada (columna con nombre explícito) |
| 20, 540 | Minutos | Pendiente de validación (constante codificada) |
| 135 | Horas | Pendiente de validación (constante codificada) |

---

## 5. Reglas de redondeo identificadas

| Regla | Archivo | Línea | Descripción |
|---|---|---|---|
| Redondeo a 2 decimales | `lib/capacidad/agregaciones.ts` | 403, 405 | `Math.round(valor * 100) / 100` aplicado en `calcularCapacidadDesdeFreqPop` |
| Formato porcentual 1 decimal | `lib/sedes/ocupacion-utils.ts` | 87-90 | `Intl.NumberFormat` con `maximumFractionDigits: 1` |
| Formato número entero | `lib/sedes/ocupacion-utils.ts` | 80-83 | `Intl.NumberFormat("es-CO")` sin decimales |

---

## 6. Diferencias de tratamiento entre enfermería y otros servicios

| Aspecto | Enfermería | Otros servicios |
|---|---|---|
| Detectado por | `esEnfermeria()`: nombre o categoría incluye "enfermeria" | Todo lo demás |
| Fórmula base | `(60 / 20) * (horas / 540)` | `horas / 135 / 2` |
| Constante de tiempo base | 540 minutos | 135 horas |
| Factor adicional | 60/20 (3 atenciones por hora) | 1/2 (factor 2 no documentado) |

Esta diferencia está implementada en `lib/capacidad/agregaciones.ts`, función `calcularCapacidadDesdeFreqPop`, y no tiene soporte documental visible.

---

## 7. Supuestos sin soporte documental

1. Que 20 minutos es la duración estándar por atención.
2. Que 135 horas es la base de cálculo para servicios no de enfermería.
3. Que 540 minutos (9 horas) es la base para enfermería.
4. Que el factor 2 en la fórmula no-enfermería tiene una justificación operativa.
5. Que los umbrales 80% y 100% de ocupación son los criterios institucionales para categorizar sedes.
6. Que la población personalizada se distribuye proporcionalmente a la población activa.
7. Que todas las frecuencias se expresan en la misma unidad (por usuario, por afiliado, etc.) — no confirmado.

---

## 8. Criterio de aceptación — Tarea 4

- [x] Las fórmulas están documentadas de forma reproducible (archivo, línea, entrada, operación, unidades, redondeo, supuestos, estado).
- [x] No se presentan supuestos como reglas institucionales aprobadas (todos marcados como pendientes).
- [x] No se modifica el comportamiento del módulo actual (solo lectura y documentación).

**Tarea 4: COMPLETADA.** Entregable generado en `docs/planeacion/fase-1/04-auditoria-formulas.md`.

---

Siguiente: Tarea 5 — Auditoría de unidades y vigencias de las frecuencias.