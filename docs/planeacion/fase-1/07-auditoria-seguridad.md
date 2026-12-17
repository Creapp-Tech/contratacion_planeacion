# 07 — Auditoría de seguridad y permisos

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Entregable:** Tarea 7 — Auditoría de seguridad y permisos  
**Estado:** Verificado contra código, políticas RLS de Supabase y migraciones  
**Fecha:** 16 de diciembre de 2026

---

## 1. Roles existentes

Archivo: `lib/constants/roles.ts`

| Rol | Tipo de acceso | Puede acceder planeación | Puede editar planeación |
|---|---|---|---|
| `superadmin` | Escritura total | Sí | Sí |
| `ceo` | Solo lectura todos los módulos | Sí | No |
| `cfo` | Solo lectura todos los módulos | Sí | No |
| `gerente_general` | Solo lectura todos los módulos | Sí | No |
| `gerente_nacional` | Solo lectura todos los módulos | Sí | No |
| `director_nacional` | Solo lectura todos los módulos | Sí | No |
| `gerente_regional` | Lectura + escritura regional | Sí | Sí |
| `analista_contratacion` | Contratación | No | No |
| `juridica` | Solo lectura contratos | No | No |
| `profesional_planeacion` | Lectura planeación | Sí | No |

Roles de solo lectura a todos los módulos (`ROLES_SOLO_LECTURA`): `ceo`, `cfo`, `gerente_general`, `gerente_nacional`.

Roles de planeación (`ROLES_PLANEACION`): superadmin, ceo, cfo, gerente_general, gerente_nacional, director_nacional, gerente_regional, profesional_planeacion.

Roles que pueden editar planeación: solo `superadmin` y `gerente_regional`.

---

## 2. Funciones de autorización utilizadas

Archivo: `lib/constants/roles.ts`

| Función | Rol requerido | Uso |
|---|---|---|
| `puedeAccederPlaneacion(rol)` | ROLES_PLANEACION | Lectura del módulo |
| `puedeEditarPlaneacion(rol)` | superadmin o gerente_regional | Escritura (crear/editar/eliminar) |
| `puedeVerTodoModulos(rol)` | ceo, cfo, gerente_general, gerente_nacional | Solo lectura global |
| `puedeEscribirModulo(rol)` | No es solo-lectura | Ocultar botones de escritura en UI |
| `alcanceTotal(rol)` | No es gerente_regional | Ver todo vs alcance regional |

Archivo: `lib/auth/session.ts`

| Guardia | Comportamiento |
|---|---|
| `requireAccesoPlaneacion()` | Redirect /login si no hay sesión; PerfilError si sin_perfil/inactivo; redirect / si no puedeAccederPlaneacion |
| `requireEditorPlaneacion()` | Mismo + requiere puedeEditarPlaneacion |
| `requireAlcancePlaneacion()` | Acceso planeación + alcance del usuario (ver todo o regional) |
| `requireAdminUsuarios()` | Solo superadmin |

---

## 3. Políticas RLS de las tablas relacionadas con planeación

Todas las tablas tienen RLS habilitado. Patrón estándar: SELECT abierto para `authenticated`; INSERT/UPDATE/DELETE solo para `superadmin` vía `private.is_rol('superadmin')`.

### Tablas con patrón estándar (lectura abierta, escritura superadmin)

| Tabla | POLICY SELECT | POLICY INSERT | POLICY UPDATE | POLICY DELETE |
|---|---|---|---|---|
| `sedes` | authenticated: true | superadmin | superadmin | superadmin |
| `areas_catalogo` | authenticated: true | superadmin | superadmin | superadmin |
| `area_categorias` | authenticated: true | superadmin | superadmin | superadmin |
| `sedes_areas` | authenticated: true | superadmin | superadmin | superadmin |
| `aseguradores_eps` | authenticated: true | superadmin | superadmin | superadmin |
| `sedes_aseguradores` | authenticated: true | superadmin | superadmin | superadmin |
| `poblacion_aseguradora` | authenticated: true | superadmin | superadmin | superadmin |
| `regimenes` | authenticated: true | superadmin | superadmin | superadmin |
| `frecuencias` | authenticated: true | superadmin | superadmin | superadmin |
| `frecuencias_servicios` | authenticated: true | superadmin | superadmin | superadmin |
| `servicios` | authenticated: true | superadmin | superadmin | superadmin |
| `grupos_servicio` | authenticated: true | — | — | — |
| `regionales` | authenticated: true | — | — | — |

### Tabla `planeaciones` — RLS permisivo (CRÍTICO)

| Política | Comando | Rol | Condición |
|---|---|---|---|
| `planeaciones_select_authenticated` | SELECT | authenticated | `true` |
| `planeaciones_insert_authenticated` | INSERT | authenticated | `true` (with_check) |
| `planeaciones_update_authenticated` | UPDATE | authenticated | `true` (using) / `true` (with_check) |
| `planeaciones_delete_authenticated` | DELETE | authenticated | `true` |

**Problema de seguridad:** Cualquier usuario autenticado puede leer, insertar, actualizar y eliminar cualquier fila de `planeaciones`. No hay restricción por rol, ni por regional, ni por propietario. Esto es una relajación significativa de seguridad comparado con el resto de tablas del sistema.

### Tabla `usuarios` — RLS restringida

| Política | Comando | Rol | Condición |
|---|---|---|---|
| `usuarios_select_self` | SELECT | authenticated | `id = auth.uid()` |
| `usuarios_select_superadmin` | SELECT | authenticated | `es_superadmin()` |

No hay políticas de INSERT/UPDATE/DELETE para `usuarios` (gestionadas vía Auth y Server Actions con SERVICE_ROLE_KEY).

---

## 4. Uso de `SUPABASE_SERVICE_ROLE_KEY`

Archivo: `lib/supabase/admin.ts`

```typescript
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  return createClient(url, serviceRoleKey, { ... })
}
```

El cliente admin **bypasa completamente RLS**. Se utiliza en:

| Archivo | Función | Operación | Bypasa RLS |
|---|---|---|---|
| `lib/capacity/queries.ts` | `listSedesPoblacion()` | SELECT | Sí |
| `lib/capacity/queries.ts` | `listSedesInfraestructura()` | SELECT | Sí |
| `lib/capacity/queries.ts` | `listFrecuenciasAreas()` | SELECT | Sí |
| `lib/infraestructura-personal/queries.ts` | `listFrecuenciasNotaTecnica()` | SELECT | Sí |
| `lib/infraestructura-personal/queries.ts` | `obtenerServiciosFrecuencia()` | SELECT | Sí |

**Riesgo:** Las lecturas del módulo de capacidad y frecuencias bypassan RLS, por lo que un usuario sin permisos podría leer datos a través de estas funciones si las expone sin guardia adicional. Los guards de servidor (`requireAccesoPlaneacion`, etc.) se aplican en las rutas/Server Actions, pero las consultas en sí no filtran por usuario ni regional.

---

## 5. Controles de acceso ejecutados desde servidor

Archivo: `lib/auth/session.ts`

Todos los guards de servidor validan:
1. Sesión activa (`sin_sesion` → redirect `/login`)
2. Perfil de usuario (`sin_perfil` → PerfilError, sin cerrar sesión)
3. Estado activo (`inactivo` → PerfilError)
4. Rol permitido para la acción

Los Server Actions de cada módulo (`app/(dashboard)/**/actions.ts`) deben llamar a los guards correspondientes antes de ejecutar operaciones de escritura.

---

## 6. Equivalencia entre controles de lectura y escritura

| Operación | Control frontend (UI) | Control servidor (guards) | Control BD (RLS) | Equivalente |
|---|---|---|---|---|
| Leer sedes/áreas/población | `usePermisos().puedeEscribir` (ocultar) | `requireAccesoPlaneacion()` | SELECT: authenticated (true) | Parcial (lectura más abierta en BD) |
| Escribir áreas | `puedeEscribirModulo` | `requireEditorPlaneacion()` | INSERT/UPDATE/DELETE: superadmin | Sí (consistente) |
| Leer frecuencias | `usePermisos().puedeEscribir` | `requireAccesoPlaneacion()` | SELECT: authenticated (true) | Parcial |
| Leer planeaciones | UI de infraestructura-personal | No hay guardia real (mock) | SELECT/INSERT/UPDATE/DELETE: authenticated (true) | **No** (RLS demasiado permisivo) |

**Brecha:** La tabla `planeaciones` tiene RLS que permite a cualquier autenticado hacer CRUD, mientras que el resto de tablas restringe escritura a superadmin. Esto es inconsistente con el modelo de seguridad del proyecto.

---

## 7. Diferencias entre permisos frontend, backend y RLS

| Aspecto | Frontend (UI) | Backend (guards) | RLS (BD) | Brecha |
|---|---|---|---|---|
| Ver módulo planeación | Oculta tarjetas si no tiene acceso | `requireAccesoPlaneacion()` | SELECT: true (authenticated) | Ninguna crítica |
| Editar planeación | Oculta botones si `!puedeEditarPlaneacion` | `requireEditorPlaneacion()` | INSERT/UPDATE/DELETE: true (authenticated) | **Crítica**: RLS permite a cualquier autenticado escribir |
| Leer áreas | — | `requireAccesoPlaneacion()` | SELECT: true | Ninguna |
| Escribir áreas | Oculta botones | `requireEditorPlaneacion()` | superadmin | Ninguna |
| Alcance regional | — | `alcanceDelUsuario()` | Sin filtro por regional en RLS | Parcial: RLS no filtra por regional |

---

## 8. Permisos de áreas (crear, modificar, eliminar)

Archivo: `components/areas/area-acciones.tsx`, `components/areas/area-form.tsx`, `components/areas/areas-contenido.tsx`

- UI usa `SoloEscritura` (componente de permisos) para ocultar acciones de escritura a roles de solo lectura.
- Servidor: `requireEditorPlaneacion()` (solo superadmin o gerente_regional).
- RLS: solo `superadmin` puede INSERT/UPDATE/DELETE en `areas_catalogo`, `area_categorias`, `sedes_areas`.

**Consistencia:** Frontend, backend y RLS están alineados para áreas (escritura restringida a roles administrativos).

---

## 9. Estado de seguridad de la tabla `planeaciones`

| Aspecto | Estado |
|---|---|
| RLS habilitado | Sí |
| Políticas | SELECT/INSERT/UPDATE/DELETE para `authenticated` con condición `true` |
| Restricción por rol | Ninguna |
| Restricción por regional | Ninguna |
| Restricción por propietario | Ninguna |
| Índices | Solo PK en `id` |
| Restricciones UNIQUE/CHECK | Ninguna (salvo PK) |
| Referencias en código real | Ninguna (solo mock) |

**Evaluación:** La tabla `planeaciones` tiene el RLS más permisivo de todo el esquema. Cualquier usuario autenticado puede crear, leer, actualizar y eliminar planeaciones. Esto es un riesgo de seguridad que debe corregirse antes de usar la tabla en producción.

---

## 10. Inconsistencias identificadas

| # | Inconsistencia | Gravedad | Recomendación |
|---|---|---|---|
| 1 | `planeaciones` RLS permite CRUD a cualquier autenticado | Crítica | Revisar y restringir políticas RLS de `planeaciones` al menos al nivel de otras tablas (superadmin para escritura, authenticated para lectura con filtro si es necesario) |
| 2 | Lecturas de capacidad/frecuencias bypassan RLS (cliente admin) | Alta | Asegurar que los Server Actions que llaman a estas consultas apliquen guardias de rol y alcance regional antes de ejecutar |
| 3 | `sede_id` nullable en `frecuencias` (BD real) vs NOT NULL (migración 0006) | Media | Alinear BD con migración o viceversa; documentar decisión |
| 4 | `usuarios` y `regionales` sin migración | Media | Versionar estas tablas para reproducibilidad de entornos |
| 5 | `planeaciones` sin FK a `sedes` | Alta | Agregar `sede_id` como FK cuando se versione la tabla |

---

## 11. Criterio de aceptación — Tarea 7

- [x] Los permisos y riesgos quedan documentados por tabla y operación.
- [x] No se relajaron permisos para facilitar el desarrollo.
- [x] Las inconsistencias se documentaron y se propuso corrección (no se implementó automáticamente).
- [x] Se revisó específicamente el estado de seguridad de `planeaciones`.

**Tarea 7: COMPLETADA.** Entregable generado en `docs/planeacion/fase-1/07-auditoria-seguridad.md`.

---

Siguiente: Tarea 8 — Diseño del modelo de datos objetivo.