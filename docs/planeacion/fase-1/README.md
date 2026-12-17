# Fase 1 — Gobierno de datos y reconciliación técnica

**Módulo:** Planeación y Dimensionamiento de IPS — VIVA1A  
**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Estado:** Completada  
**Fecha:** 16 de diciembre de 2026

---

## Objetivo de la fase

Establecer el gobierno de datos, documentar las reglas existentes, identificar inconsistencias y preparar la arquitectura para desarrollar posteriormente el módulo integral de planeación, sin reconstruir el proyecto ni reemplazar funcionalidades existentes.

---

## Resumen ejecutivo

La Fase 1 se completó con éxito. Se inspeccionó la arquitectura real del proyecto (Next.js 16, React 19, TypeScript, Supabase), se verificó el esquema de base de datos directamente contra Supabase, se documentaron las fórmulas de capacidad instalada, se auditó la calidad de los datos y los permisos RLS, y se diseñó el modelo de datos objetivo para las siguientes fases.

**Hallazgo más crítico:** La tabla `planeaciones` existe en Supabase (0 registros) pero no tiene migración, no tiene FK a `sedes`, tiene RLS permisivo (cualquier autenticado puede CRUD) y no es consumida por código real (solo mock). No debe reutilizarse sin cambios significativos.

**Segundo hallazgo crítico:** Las tablas `usuarios` y `regionales` existen en Supabase pero no tienen migración versionada, lo que impide reproducir el entorno en otros despliegues.

**Tercer hallazgo crítico:** Calidad de datos: 9 sedes sin infraestructura, 10 sedes sin población, 150 servicios sin área, 8 registros de población sin régimen/asegurador.

---

## Tareas completadas

| Tarea | Estado | Entregable |
|---|---|---|
| T1. Reconocimiento de arquitectura | ✅ Completada | `01-arquitectura-actual.md` |
| T2. Inventario y reconciliación BD | ✅ Completada | `02-inventario-base-datos.md` |
| T3. Fuentes oficiales de información | ✅ Completada | `03-fuentes-oficiales.md` |
| T4. Auditoría de fórmulas y reglas | ✅ Completada | `04-auditoria-formulas.md` |
| T5. Auditoría de frecuencias | ✅ Completada | `05-auditoria-frecuencias.md` |
| T6. Calidad e integridad de datos | ✅ Completada | `06-calidad-datos.md` |
| T7. Auditoría de seguridad y permisos | ✅ Completada | `07-auditoria-seguridad.md` |
| T8. Modelo de datos objetivo | ✅ Completada | `08-modelo-datos-objetivo.md` |
| T9. Estrategia de migraciones | ✅ Completada | `09-estrategia-migraciones.md` |
| T10. Pruebas y validaciones | ✅ Completada | `10-validacion-final.md` |

---

## Hallazgos críticos

| # | Hallazgo | Impacto | Recomendación |
|---|---|---|---|
| C1 | Tabla `planeaciones` sin migración, sin FK a `sedes`, RLS permisivo, 0 registros, sin uso real | Bloqueante para Fase 2 | Crear nueva migración con `sede_id` (FK), `estado`, `responsable_id`, versionamiento. No reutilizar automáticamente. |
| C2 | Tablas `usuarios` y `regionales` sin migración | Alto (reproducibilidad) | Versionar estas tablas en migraciones propias antes de Fase 2. |
| C3 | 9 sedes sin inventario de infraestructura | Medio | Verificar carga de infraestructura antes de dimensionar. |
| C4 | 10 sedes sin población registrada | Medio | Verificar carga poblacional. |
| C5 | 150 servicios sin área asociada | Alto | Revisar asociación área-servicio para cálculos por área. |
| C6 | 8 registros de población sin régimen/asegurador | Medio | Clasificar registros órfanos. |
| C7 | `frecuencias` sin unidad definida ni fecha de vigencia | Alto | Definir unidad y agregar fechas de vigencia antes de usar en cálculos. |
| C8 | Constantes 20/135/540 codificadas sin soporte documental | Alto | Validar institucionalmente antes de usar como reglas. |
| C9 | Lecturas de capacidad bypassan RLS (cliente admin) | Alto | Asegurar guardias de servidor antes de exponer datos. |

---

## Riesgos pendientes

1. **Sin framework de pruebas:** No hay pruebas automatizadas. El motor de dimensionamiento de Fase 2 no tendrá cobertura de pruebas inicial.
2. **Unidad de frecuencia indefinida:** Sin saber si la frecuencia es por usuario, afiliado o evento, los cálculos de demanda no pueden validarse.
3. **Constantes sin validar:** Los valores 20, 135, 540 minutos/horas no tienen soporte institucional documentado.
4. **Tabla `planeaciones` sin versionar:** Si se reproduce el entorno, la tabla no se crea.

---

## Decisiones que requieren aprobación institucional

1. Validar las constantes 20 min, 135 horas, 540 minutos como reglas de cálculo oficiales (o rechazarlas y definir otras).
2. Definir la unidad de medida de las frecuencias (por usuario, por afiliado, por evento, etc.).
3. Aprobar el modelo de datos objetivo (Tarea 8) antes de desarrollar Fase 2.
4. Aprobar la estrategia de migraciones y el tratamiento de la tabla `planeaciones` existente.
5. Definir el tratamiento de los 150 servicios sin área y las 9 sedes sin infraestructura.

---

## Dependencias para la Fase 2

1. **Aprobación del modelo de datos objetivo** (documento 08).
2. **Validación institucional de constantes y fórmulas** (documento 04).
3. **Definición de unidad de frecuencias** (documento 05).
4. **Archivo Excel con parametrización institucional** (áreas, indicadores, talento humano, costos administrativos) — pendiente de entrega por el usuario.
5. **Creación de migraciones** para `usuarios`, `regionales`, `planeaciones`, `escenarios_poblacion`, `planeacion_poblacion`, `formatos_area`, `indicadores`, `planeacion_areas`, `planeacion_resultados`.
6. **Configuración de framework de pruebas** (Jest/Vitest/Playwright).

---

## Estructura de documentación

```
docs/planeacion/fase-1/
├── README.md
├── 01-arquitectura-actual.md
├── 02-inventario-base-datos.md
├── 03-fuentes-oficiales.md
├── 04-auditoria-formulas.md
├── 05-auditoria-frecuencias.md
├── 06-calidad-datos.md
├── 07-auditoria-seguridad.md
├── 08-modelo-datos-objetivo.md
├── 09-estrategia-migraciones.md
└── 10-validacion-final.md
```

---

## Restricciones cumplidas

- ✅ No se eliminaron tablas, columnas, registros ni relaciones existentes.
- ✅ No se modificó información productiva de sedes, población, infraestructura ni frecuencias.
- ✅ No se cambiaron las fórmulas actuales de capacidad instalada.
- ✅ No se modificaron políticas RLS sin justificación.
- ✅ No se usaron `DROP TABLE`, `DROP COLUMN`, `TRUNCATE` ni operaciones destructivas.
- ✅ No se creó información ficticia para completar catálogos.
- ✅ No se inventaron unidades, frecuencias, indicadores ni reglas institucionales.
- ✅ No se asumió que las fórmulas actuales son normativas.
- ✅ No se implementaron cálculos de talento humano, costos administrativos ni ampliaciones de infraestructura.
- ✅ No se crearon interfaces nuevas de las siguientes fases.
- ✅ No se expusieron credenciales de `.env.local` en ningún documento.

---

## Siguiente paso

La Fase 1 está lista para revisión y aprobación. Una vez aprobada, se puede iniciar la Fase 2 (CRUD de planeaciones, motor de dimensionamiento, formularios configurables).