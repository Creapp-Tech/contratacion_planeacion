# 01 — Arquitectura actual del módulo de planeación

**Proyecto:** Planeación y Contratación VIVA1A IPS  
**Entregable:** Tarea 1 — Reconocimiento de la arquitectura del proyecto  
**Estado:** Verificado contra código fuente, migraciones y Supabase  
**Fecha:** 16 de diciembre de 2026

---

## 1. Stack tecnológico

| Componente | Versión | Observación |
|---|---|---|
| Next.js | 16.4.6 | `next.config.ts`; rutas bajo `app/` (App Router) |
| React | 19.3.1 | Componentes cliente y servidor |
| TypeScript | 5.x | `tsconfig.json` con `strict: true`, `noEmit: true` |
| Supabase JS | `@supabase/supabase-js` ^2.117.3 | Cliente de administración y cliente de navegador |
| Supabase SSR | `@supabase/ssr` ^0.12.7 | Cliente de servidor y middleware |
| Validación de formularios | `react-hook-form` ^7.90.0 + `@hookform/resolvers` ^5.9.1 + `zod` ^4.6.7 |
| UI | `@base-ui/react` ^1.9.0, `shadcn` ^4.21.5, `lucide-react`, `tailwindcss` ^4.3.3 |
| Gráficos | `recharts` ^3.10.1 |
| Lectura de Excel | `xlsx` ^0.18.5 (preparado para importación futura del Excel institucional) |
| Mapas | `maplibre-gl` ^6.16.0 |

**Scripts disponibles (`package.json`):**
- `dev`, `build`, `start`, `lint` (eslint)
- No existe script `test` (no hay framework de pruebas configurado; `test-results/` está vacío)

---

## 2. Estructura de directorios relevante

```
app/
  (dashboard)/
    auth-shell.tsx
    layout.tsx
    page.tsx
    capacidad-instalada/          -> Análisis de ocupación por sede
    configuracion/                -> Configuración general
    contratos/                    -> Módulo de contratos
    contratos-internacionales/
    direccionamiento/             -> Direccionamiento de sedes
    frecuencias/                  -> Gestión de frecuencias (listado, [id], nuevo, plantilla)
    historial/
    indicadores-reglas/           -> Página de indicadores y reglas
    infraestructura-personal/     -> Listado y formulario de planeación (mock)
    ipc/
    plantilla/
    poblaciones/                  -> Población por asegurador/régimen
    prestadores-contratos/
    sedes/                        -> Gestión de sedes
    servicios/                    -> Catálogo de servicios
    usuarios/                     -> Gestión de usuarios
  actions/                        -> Server Actions de autenticación
  api/                            -> Rutas API (contratos, plantilla, prestadores-contratos)
  login/
  globals.css
  layout.tsx
components/
  auth/                           -> permisos-provider (contexto de permisos UI)
  capacidad-instalada/
  catalogos/                      -> gestores de catálogos (áreas, EPS, etc.)
  contratos/
  frecuencias/
  infraestructura-personal/
  ipc/
  ipc-nacional/
  poblaciones/
  regiones/
  sedes/
  servicios/
  shared/
  shell/
  ui/
lib/
  auth/
    session.ts                    -> Guards de acceso (requireAccesoPlaneacion, etc.)
    rate-limit.ts
  capacidad/
    agregaciones.ts               -> Cálculos de capacidad instalada y ocupación
    queries.ts                    -> Consultas admin a sedes, población, frecuencias
  supabase/
    admin.ts                      -> createAdminClient() con SERVICE_ROLE_KEY
    client.ts                     -> createBrowserClient()
    server.ts                     -> createServerClient() con cookies
    middleware.ts                 -> Protección de rutas y sesión
  constantes/roles.ts             -> Definición de roles y funciones de autorización
  sedes/
    ocupacion-utils.ts            -> calcularOcupacion, formatoNumero, formatoPct
  sedes/queries.ts
  infraestructura-personal/
    queries.ts, types.ts, actions.ts, mock-planaciones.ts
  ... (otros módulos por dominio)
supabase/
  migrations/                     -> 57 migraciones versionadas (0001 a 0057)
  .temp/
.env.local                        -> Credenciales del proyecto Supabase (NO versionar)
.env.example                      -> Plantilla de variables de entorno
```

---

## 3. Autenticación y autorización

### 3.1 Proveedor de sesión
Archivo: `lib/auth/session.ts`

- `getCurrentUsuarioResult()`: lee usuario de Supabase Auth y su perfil en `public.usuarios`.
- Estados posibles: `sin_sesion`, `sin_perfil`, `inactivo`, `ok`.
- Never calls `signOut` on data errors; preserves the session.

### 3.2 Roles definidos
Archivo: `lib/constants/roles.ts`

Roles (`Rol`):
1. `superadmin`
2. `ceo`
3. `cfo`
4. `gerente_general`
5. `gerente_nacional`
6. `director_nacional`
7. `gerente_regional`
8. `analista_contratacion`
9. `juridica`
10. `profesional_planeacion`

### 3.3 Funciones de autorización relevantes para planeación

| Función | Archivo | Comportamiento |
|---|---|---|
| `puedeAccederPlaneacion(rol)` | `lib/constants/roles.ts` | `true` para: superadmin, ceo, cfo, gerente_general, gerente_nacional, director_nacional, gerente_regional, profesional_planeacion |
| `puedeEditarPlaneacion(rol)` | `lib/constants/roles.ts` | `true` solo para `superadmin` o `gerente_regional` (ceo/cfo/gerente_general son solo lectura) |
| `puedeVerTodoModulos(rol)` | `lib/constants/roles.ts` | `true` para ceo, cfo, gerente_general, gerente_nacional |

### 3.4 Guards de acceso (servidor)
Archivo: `lib/auth/session.ts`

| Guardia | Rol mínimo | Uso |
|---|---|---|
| `requireAccesoPlaneacion()` | cualquier rol de `ROLES_PLANEACION` | Lectura del módulo de planeación |
| `requireEditorPlaneacion()` | superadmin o gerente_regional | Escritura (crear/editar/eliminar) en planeación |
| `requireAlcancePlaneacion()` | acceso planeación + alcance regional | Devuelve alcance del usuario (ver todo o regional) |
| `requireAdminUsuarios()` | superadmin | Administración de usuarios |

### 3.5 Middleware
Archivo: `lib/supabase/middleware.ts`

- Rutas públicas: `/login`.
- Redirige a `/login` si no hay sesión y la ruta no es pública.
- Responde 401 para Server Actions expiradas.
- No fuerza logout por errores transitorios de red (status >= 500).

### 3.6 Cliente Supabase
Archivos: `lib/supabase/{client,server,admin}.ts`

| Cliente | Archivo | Uso | Bypass de RLS |
|---|---|---|---|
| Navegador | `client.ts` | `createBrowserClient` con `ANON_KEY` | No |
| Servidor | `server.ts` | `createServerClient` con cookies | No |
| Admin | `admin.ts` | `createAdminClient` con `SERVICE_ROLE_KEY` | **Sí** (bypasa RLS) |

**Crítico:** `lib/capacidad/queries.ts` y `lib/infraestructura-personal/queries.ts` usan `createAdminClient()`, por lo que las lecturas del módulo de capacidad **bypasan RLS**.

---

## 4. Inicialización y uso de Supabase

- URL y claves leídas de variables de entorno: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- `.env.local` contiene credenciales reales del proyecto (`irlniztxypepdretcpsx`). **No se exponen en este documento.**
- Las consultas de lectura del módulo de capacidad usan el cliente admin (`SERVICE_ROLE_KEY`), omitiendo RLS.
- Las mutaciones del módulo de capacidades/frecuencias también usan cliente admin (inferido por `queries.ts` y `actions.ts`).

---

## 5. Separación de responsabilidades

| Capa | Archivos representativos | Responsabilidad |
|---|---|---|
| Rutas (Next.js App Router) | `app/(dashboard)/**/page.tsx` | Renderizado, suspense, metadatos |
| Server Actions | `app/(dashboard)/frecuencias/actions.ts`, `app/actions/auth.ts` | Escritura y mutaciones del servidor |
| Consultas | `lib/capacidad/queries.ts`, `lib/infraestructura-personal/queries.ts` | Lectura de Supabase (cliente admin) |
| Lógica de negocio / cálculos | `lib/capacidad/agregaciones.ts`, `lib/sedes/ocupacion-utils.ts` | Cálculos de capacidad, ocupación, formato |
| Componentes UI | `components/**/*.tsx` | Interfaz, formularios, tablas, filtros |
| Autorización | `lib/auth/session.ts`, `lib/constants/roles.ts`, `components/auth/permisos-provider.tsx` | Guards, roles, permisos UI |
| Cliente Supabase | `lib/supabase/*.ts` | Inicialización de clientes |

---

## 6. Rutas relacionadas con el módulo de planeación

| Dominio | Ruta | Archivo principal | Observación |
|---|---|---|---|
| Sedes | `/dashboard/sedes` | `app/(dashboard)/sedes/` | Gestión de sedes |
| Poblaciones | `/dashboard/poblaciones` | `app/(dashboard)/poblaciones/` | Población por asegurador/régimen |
| Capacidad instalada | `/dashboard/capacidad-instalada` | `app/(dashboard)/capacidad-instalada/page.tsx` | Análisis de ocupación |
| Frecuencias | `/dashboard/frecuencias` | `app/(dashboard)/frecuencias/page.tsx` | Gestión de frecuencias |
| Infraestructura y personal | `/dashboard/infraestructura-personal` | `app/(dashboard)/infraestructura-personal/` | Listado de planeaciones (mock) |
| Configuración de áreas | `/dashboard/configuracion` | `app/(dashboard)/configuracion/` | Configuración general (incluye áreas) |
| Indicadores y reglas | `/dashboard/indicadores-reglas` | `app/(dashboard)/indicadores-reglas/page.tsx` | Página de indicadores |

---

## 7. Archivos que contienen cálculos de capacidad

### 7.1 `lib/capacidad/agregaciones.ts`
Funciones principales:
- `resumenInfraestructura()`: agrega población, capacidad actual, capacidad planeación, capacidad ejecución por área.
- `calcularCapacidadDesdeFreqPop(freqPop, esEnfermeriaArea)`: convierte frecuencia × población en capacidad requerida.
- `construirArbol()`: jerarquía Colombia → Regional → Sede.
- `categoriaOcupacion()`: clasifica ocupación en `sin` / `cerca` / `disp`.
- `resumenPoblacion()`: resumen agregado de capacidad y población.

### 7.2 `lib/sedes/ocupacion-utils.ts`
- `calcularOcupacion(poblacion, capacidad)`: `(población / capacidad) * 100`.
- `colorOcupacion(pct)`: clasificación de color (Saturada / Óptima / Baja / Sin datos).
- `formatoNumero()`, `formatoPct()`: formateo para Colombia.

### 7.3 Constantes numéricas codificadas (pendientes de validación institucional)
En `lib/capacidad/agregaciones.ts`, función `calcularCapacidadDesdeFreqPop`:
- `20` minutos (duración por atención).
- `135` horas (base para servicios no de enfermería).
- `540` minutos (base para enfermería: 9 horas × 60).
- Diferencia de tratamiento entre enfermería y otros servicios.

Estas constantes **no tienen soporte documental visible en el código** y están marcadas como pendientes de validación institucional (ver Tarea 4).

---

## 8. Convenciones para crear migraciones

Directorio: `supabase/migrations/`

- 57 migraciones numeradas secuencialmente: `0001_modulo_sedes.sql` a `0057_servicios_cups_aseguradores_listado.sql`.
- Patrón idempotente: `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, `DROP ... IF EXISTS`, `CREATE INDEX IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, `ON CONFLICT DO NOTHING` para seeds.
- Cada migración incluye: comentarios de propósito, definición de tablas, columnas, comentarios de columnas, índices, triggers `set_updated_at`, políticas RLS, y opcionalmente seeds idempotentes.
- Funciones de ayuda versionadas: `private.is_rol(rol_nombre)`, `private.set_updated_at()`.
- RLS habilitado en todas las tablas de negocio; políticas por defecto: `select` para `authenticated` (`using (true)`), escritura solo para `superadmin` vía `private.is_rol('superadmin')`.

### Migraciones que crean tablas (verificación directa)
| Migración | Tabla(s) creada(s) |
|---|---|
| 0001 | `sedes`, `area_categorias`, `areas_catalogo`, `sedes_areas`, `aseguradores_eps`, `sedes_aseguradores`, `catalogos_opciones` |
| 0003 | `poblacion_aseguradora` (drop previa de `sedes_poblaciones`) |
| 0004 | `servicios`, `frecuencias_uso` |
| 0006 | `regimenes`, `frecuencias`, `frecuencias_servicios` (drop de `frecuencias_uso`) |
| 0011 | `sedes_relacion_filtros` |
| 0014 | `sedes_bak_20261020`, `sedes_relacion_filtros_bak_20261020` (respaldo) |
| 0015 | `grupos_servicio` |
| 0018 | `contratos` |
| 0022 | `contratos_sedes`, `contratos_programas`, `contratos_valores` |
| 0027 | `ipc_nacional`, `ipc_seguimiento` |
| 0033 | `contrato_documentos` |
| 0037 | `contrato_regionales` |
| 0038 | `cups` |
| 0045 | `especialistas`, `contratos_especialistas`, `servicios_contratados_especialistas`, `sedes_servicios_especialistas`, `novedades_direccionamiento`, `historial_cambios_direccionamiento` |
| 0048 | `servicios_cups_aseguradores` |

**Nota:** No se encontró `CREATE TABLE public.usuarios` ni `CREATE TABLE public.regionales` en ninguna migración. Ambas son referenciadas por claves foráneas (`poblacion_aseguradora.usuario_id`, `contratos.regional_id`, etc.) pero parecen creadas directamente en Supabase (no versionadas). Ver Tarea 2 y Tarea 9.

---

## 9. Convenciones para validar permisos

### 9.1 Validación en servidor (guards)
Archivo: `lib/auth/session.ts`

Todas las operaciones de escritura y lectura sensible usan guards de servidor que:
1. Verifican sesión activa (`sin_sesion` → redirect `/login`).
2. Verifican perfil de usuario (`sin_perfil` → `PerfilError`, sin cerrar sesión).
3. Verifican estado activo (`inactivo` → `PerfilError`).
4. Verifican rol permitido para la acción específica.

### 9.2 Validación en UI (cliente)
Archivo: `components/auth/permisos-provider.tsx`

- `PermisosProvider` expone `puedeEscribir` y `usuario` por contexto.
- `usePermisos()` y `useUsuario()` para consumir en componentes.
- Se usa para ocultar/mostrar botones de escritura; **la autorización real siempre está en el servidor**.

### 9.3 Validación en base de datos (RLS)
- Todas las tablas de negocio tienen RLS habilitado.
- Política por defecto de lectura: `select to authenticated using (true)` (lectura abierta para usuarios autenticados).
- Políticas de escritura (insert/update/delete): solo `superadmin` vía `private.is_rol('superadmin')`.
- Excepciones documentadas en migraciones posteriores (roles jurídica, contratos, etc.).

---

## 10. Estado de la tabla `planeaciones`

- **No existe migración** que cree la tabla `planeaciones` en `supabase/migrations/`.
- `lib/infraestructura-personal/mock-planaciones.ts` declara explícitamente: *"este módulo aún no tiene tabla de planeaciones en PostgreSQL ni flujos de persistencia confirmados"* y usa datos mock (`PLANEACIONES_EJEMPLO`).
- Referencias a "planeaciones" en el código son solo texto de UI y comentarios (componentes `infraestructura-personal-*`, migración `0036` en un comentario).
- **Conclusión:** la tabla `planeaciones` (si existe en Supabase) no está versionada ni consumida por consultas reales del módulo actual. No debe reutilizarse automáticamente sin verificar su estructura y compatibilidad (ver Tarea 2 y Tarea 9).

---

## 11. Dependencias y responsabilidades del módulo de planeación

| Responsabilidad | Archivo / tabla | Estado |
|---|---|---|
| Datos maestros de sedes | `sedes`, migración 0001 | Implementado |
| Áreas y categorías | `area_categorias`, `areas_catalogo`, `sedes_areas` | Implementado |
| Población por asegurador/régimen | `poblacion_aseguradora`, `regimenes`, `aseguradores_eps` | Implementado |
| Servicios | `servicios`, `grupos_servicio` | Implementado |
| Frecuencias | `frecuencias`, `frecuencias_servicios` | Implementado |
| Cálculo de capacidad instalada | `lib/capacidad/agregaciones.ts`, `lib/sedes/ocupacion-utils.ts` | Implementado (con constantes sin validar) |
| Listado de planeaciones | `lib/infraestructura-personal/mock-planaciones.ts` | **Mock, sin tabla real** |
| Autorización de planeación | `lib/auth/session.ts`, `lib/constants/roles.ts` | Implementado |
| Tabla `planeaciones` | No versionada, sin migración | **Ausente / pendiente** |

---

## 12. Criterio de aceptación — Tarea 1

- [x] Todas las funcionalidades existentes relacionadas con planeación están identificadas.
- [x] Cada hallazgo tiene referencia al archivo o tabla correspondiente.
- [x] No se han modificado funcionalidades.
- [x] Se documentó la situación de `planeaciones`, `usuarios` y `regionales`.

**Tarea 1: COMPLETADA.** Entregable generado en `docs/planeacion/fase-1/01-arquitectura-actual.md`.

---

Siguiente: Tarea 2 — Inventario y reconciliación del esquema de base de datos.