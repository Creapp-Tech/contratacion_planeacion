# 03 — Fuentes oficiales de información

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Entregable:** Tarea 3 — Definición de fuentes oficiales de información  
**Estado:** Verificado contra código y esquema de Supabase  
**Fecha:** 16 de diciembre de 2026

---

## 1. Matriz de fuentes oficiales por tipo de información

| Información | Fuente principal identificada | Tabla maestra | Usada realmente | Observaciones |
|---|---|---|---|---|
| Datos generales de la sede | `sedes` | `public.sedes` | Sí | Fuente maestra de sedes. 103 registros. |
| Infraestructura física | `sedes_areas` + `areas_catalogo` | `public.sedes_areas` (cantidad, cantidad_habilitada) + `public.areas_catalogo` (nombre, categoria, mide_capacidad_ocupacion, medida) | Sí | 1068 registros de infraestructura; 35 áreas en catálogo. |
| Catálogo de áreas | `areas_catalogo` | `public.areas_catalogo` | Sí | 35 registros. Fuente maestra de áreas. |
| Población por asegurador y régimen | `poblacion_aseguradora` | `public.poblacion_aseguradora` | Sí | 97 registros. Incluye poblacion_activa, pagada, certificada. |
| Regímenes | `regimenes` | `public.regimenes` | Sí | 6 registros (Contributivo, Subsidiado, Especial, Excepción, Particular + 1 más). |
| Aseguradores | `aseguradores_eps` | `public.aseguradores_eps` | Sí | 18 registros. Fuente maestra de EPS. |
| Servicios | `servicios` | `public.servicios` | Sí | 245 registros. Fuente maestra de servicios. |
| Frecuencias de atención | `frecuencias` + `frecuencias_servicios` | `public.frecuencias` (encabezado) + `public.frecuencias_servicios` (detalle) | Sí | 108 encabezados; 7811 registros de detalle. |

---

## 2. Verificación de uso real de cada fuente

| Tabla | Referencias en código | Usada en cálculo actual | Estado |
|---|---|---|---|
| `sedes` | `lib/capacidad/queries.ts` (listSedesPoblacion, listSedesInfraestructura) | Sí | Activa |
| `sedes_areas` | `lib/capacidad/queries.ts` (listSedesInfraestructura) | Sí | Activa |
| `areas_catalogo` | Vía `sedes_areas` join | Sí | Activa |
| `poblacion_aseguradora` | `lib/capacidad/queries.ts` (listSedesPoblacion) | Sí | Activa |
| `regimenes` | `lib/infraestructura-personal/queries.ts` (listFrecuenciasNotaTecnica) | Sí | Activa |
| `aseguradores_eps` | `lib/capacidad/queries.ts`, `lib/infraestructura-personal/queries.ts` | Sí | Activa |
| `servicios` | `lib/capacidad/queries.ts` (listFrecuenciasAreas), `lib/infraestructura-personal/queries.ts` | Sí | Activa |
| `frecuencias` | `lib/capacidad/queries.ts` (listFrecuenciasAreas), `lib/infraestructura-personal/queries.ts` | Sí | Activa |
| `frecuencias_servicios` | `lib/infraestructura-personal/queries.ts` (obtenerServiciosFrecuencia) | Sí | Activa |

Todas las fuentes listadas están siendo utilizadas realmente por al menos un módulo del sistema.

---

## 3. Posibles fuentes duplicadas de información

No se encontraron duplicaciones exactas de datos maestros entre tablas. Sin embargo, se identifican solapamientos conceptuales que deben tenerse en cuenta en la Fase 2:

| Dato | Tablas donde aparece | Nota |
|---|---|---|
| `regional` (texto) | `sedes.regional`, `catalogos_opciones` (dominio='regional'), `regionales.nombre` | `sedes.regional` se normaliza contra `catalogos_opciones` (mig 0012). `regionales` es tabla separada para alcance de usuarios. |
| `nombre_eps` | `aseguradores_eps.nombre_eps`, `poblacion_aseguradora` (vía join) | Fuente maestra: `aseguradores_eps`. |
| `nombre` de régimen | `regimenes.nombre`, `poblacion_aseguradora` (vía join) | Fuente maestra: `regimenes`. |
| `sede_id` | `sedes.id`, `poblacion_aseguradora.sede_id`, `frecuencias.sede_id`, `sedes_areas.sede_id`, `sedes_aseguradores.sede_id` | Fuente maestra: `sedes`. Todas las demás son referencias FK. |

---

## 4. Campos que representan el mismo dato en diferentes tablas

| Dato | Tabla A | Tabla B | Consideración |
|---|---|---|---|
| Identificador de sede | `sedes.id` (uuid) | `poblacion_aseguradora.sede_id`, `frecuencias.sede_id`, `sedes_areas.sede_id`, `sedes_aseguradores.sede_id` | Todas son FK a `sedes.id`. |
| Identificador de asegurador | `aseguradores_eps.id` (uuid) | `poblacion_aseguradora.asegurador_eps_id`, `frecuencias.asegurador_eps_id`, `sedes_aseguradores.asegurador_eps_id` | Todas son FK a `aseguradores_eps.id`. |
| Identificador de régimen | `regimenes.id` (uuid) | `poblacion_aseguradora.regimen_id`, `frecuencias.regimen_id` | Todas son FK a `regimenes.id`. |
| Identificador de área | `areas_catalogo.id` (uuid) | `sedes_areas.area_id`, `servicios.area_id` | Todas son FK a `areas_catalogo.id`. |
| Nombre de regional (texto) | `catalogos_opciones.nombre` (dominio='regional') | `regionales.nombre`, `sedes.regional` | `sedes.regional` se normaliza a `catalogos_opciones` (mig 0012). |

---

## 5. Tabla fuente maestra por dato

| Dato | Tabla fuente maestra | Justificación |
|---|---|---|
| Datos generales de la sede | `sedes` | Es la tabla transaccional de sedes con PK id. |
| Infraestructura física | `sedes_areas` | Registra cantidad y cantidad_habilitada por sede+área. |
| Catálogo de áreas | `areas_catalogo` | Define nombre, categoría, mide_capacidad_ocupacion, medida. |
| Población por asegurador | `poblacion_aseguradora` | Registro único por sede+asegurador+régimen con 3 tipos de población. |
| Regímenes | `regimenes` | Catálogo de regímenes de afiliación. |
| Aseguradores (EPS) | `aseguradores_eps` | Catálogo de aseguradores con código y estado. |
| Servicios | `servicios` | Catálogo de servicios con área, tipo_personal, duración. |
| Frecuencias de atención | `frecuencias` + `frecuencias_servicios` | Encabezado + detalle de frecuencias por servicio. |

---

## 6. Datos que requieren fecha de actualización o vigencia

| Dato | Tabla | Campo de vigencia | Observación |
|---|---|---|---|
| Población | `poblacion_aseguradora` | `fecha_actualizacion` (date, default CURRENT_DATE) | Fecha de corte de la información poblacional. No hay campo de fecha de fin de vigencia. |
| Frecuencias | `frecuencias` | No tiene fecha de inicio ni fin | Tiene `version` (texto) y `activo` (boolean), pero no fechas de vigencia. |
| Frecuencias por servicio | `frecuencias_servicios` | No tiene fecha de vigencia | Solo `created_at` y `updated_at`. |
| Sedes | `sedes` | `fecha_apertura`, `fecha_cierre` | Fecha de apertura y cierre de la sede. |
| Aseguradores | `aseguradores_eps` | `estado` (activo/inactivo) | No hay fecha de vigencia, solo estado. |

**Brecha identificada:** `frecuencias` no tiene campo de fecha de inicio ni fecha de fin de vigencia. Solo existe `version` (texto alfanumérico) y `activo` (boolean). Esto dificulta determinar qué frecuencia está vigente en una fecha determinada sin apoyo externo.

---

## 7. Datos que no tienen una fuente definida

| Dato | Estado | Justificación |
|---|---|---|
| Constante 20 minutos (duración por atención) | PENDIENTE | Codificada en `lib/capacidad/agregaciones.ts` sin referencia a tabla de configuración. |
| Constante 135 horas (base no-enfermería) | PENDIENTE | Codificada en `lib/capacidad/agregaciones.ts` sin referencia a tabla de configuración. |
| Constante 540 minutos (base enfermería) | PENDIENTE | Codificada en `lib/capacidad/agregaciones.ts` sin referencia a tabla de configuración. |
| Reglas de redondeo de capacidad | PENDIENTE | Implementadas en código (`Math.round(... * 100) / 100`) sin tabla de parámetros. |
| Categorías de ocupación (sin/cerca/disp) | PENDIENTE | Umbrales (100%, 80%) codificados en `lib/capacidad/agregaciones.ts`. |
| Umbral de población por indicador (ej. 1 por cada 15.000 usuarios) | PENDIENTE | No existe tabla de indicadores parametrizados en el esquema actual. |

Estos datos están codificados directamente en el frontend/backend y no tienen tabla de parámetros institucional asociada. Ver Tarea 4 y Tarea 5.

---

## 8. Criterio de aceptación — Tarea 3

- [x] Cada dato utilizado en una futura planeación tiene una fuente identificada o está expresamente marcado como pendiente de definición.
- [x] No se cambiaron datos ni se fusionaron tablas.
- [x] Se identificaron fuentes duplicadas y campos que representan el mismo dato.

**Tarea 3: COMPLETADA.** Entregable generado en `docs/planeacion/fase-1/03-fuentes-oficiales.md`.

---

Siguiente: Tarea 4 — Auditoría de las reglas y fórmulas existentes.