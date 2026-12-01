import "server-only"

import { createAdminClient } from "@/lib/supabase/admin"
import { TAMANO_PAGINA, TAMANO_PAGINA_MAX } from "@/lib/aseguradores-contratos/constantes"
import type {
  AseguradoresContratosFiltros,
  ContratoFiltroOpcion,
  ContratoOpcion,
  ListaResultado,
  OpcionesAseguradoresContratos,
  OpcionesFiltrosConRegionales,
  ResumenAseguradoresContratos,
  ServicioCupsListaFila,
} from "@/lib/aseguradores-contratos/types"

type AdminClient = ReturnType<typeof createAdminClient>

type ContratoCrudo = {
  id: string
  asegurador_id: string
  numero_contrato: string
  nombre: string
  estado: string
  regionales: { nombre: string } | null
  contrato_regionales: { regionales: { nombre: string } | null }[] | null
}

/** Vista de solo lectura creada en 0057. Aplana asegurador, contrato, CUPS y regionales. */
const VISTA_SERVICIOS = "servicios_cups_aseguradores_listado"

const CAMPOS_LISTADO =
  "id, asegurador_id, asegurador, contrato_id, numero_contrato, contrato_nombre, cups_asegurador, cups_id, cups_codigo, cups_nombre, frecuencia_uso_contratada, cme_contratado, created_by, updated_by, created_at, updated_at, regionales"

const CAMPOS_RESUMEN = "id, asegurador_id, contrato_id, cups_id, cme_contratado"

const CAMPOS_FILTROS =
  "asegurador_id, asegurador, contrato_id, numero_contrato, contrato_nombre, regionales"

const CAMPOS_CONTRATO =
  "id, asegurador_id, numero_contrato, nombre, estado, regionales!contratos_regional_id_fkey(nombre), contrato_regionales(regionales(nombre))"

/** Tope de filas por petición de PostgREST; las consultas largas paginan en bloques. */
const TAMANO_LOTE_CONSULTA = 1000

const CAMPOS_BUSQUEDA = [
  "cups_asegurador",
  "cups_codigo",
  "cups_nombre",
  "numero_contrato",
  "contrato_nombre",
  "asegurador",
] as const

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type ServicioListadoCrudo = {
  id: string
  asegurador_id: string
  asegurador: string | null
  contrato_id: string
  numero_contrato: string | null
  contrato_nombre: string | null
  cups_asegurador: string
  cups_id: string | null
  cups_codigo: string | null
  cups_nombre: string | null
  frecuencia_uso_contratada: number | string | null
  cme_contratado: number | string | null
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
  regionales: string[] | null
}

type FilaResumen = {
  id: string
  asegurador_id: string
  contrato_id: string
  cups_id: string | null
  cme_contratado: number | string | null
}

type FilaFiltro = {
  asegurador_id: string
  asegurador: string | null
  contrato_id: string
  numero_contrato: string | null
  contrato_nombre: string | null
  regionales: string[] | null
}

type SupabaseError = {
  code?: string
  message?: string
  details?: string | null
  hint?: string | null
}

/**
 * Registra el error original de Supabase (código, mensaje, detalles y hint) y
 * devuelve un Error real. Antes se lanzaba el objeto plano de PostgREST y las
 * pantallas lo reemplazaban por un mensaje genérico.
 */
function errorConsulta(operacion: string, error: SupabaseError): Error {
  const mensaje =
    error.message?.trim() || "Error desconocido al consultar la base de datos"
  console.error(`[aseguradores-contratos] ${operacion}:`, {
    code: error.code ?? null,
    message: mensaje,
    details: error.details ?? null,
    hint: error.hint ?? null,
  })
  return new Error(error.code ? `${mensaje} (${error.code})` : mensaje)
}

/** PostgREST usa `*` como comodín y `\ ( ) , % _ .` como caracteres especiales. */
function escaparValorLike(valor: string) {
  return valor.replace(/[\\%,()_.]/g, "\\$&")
}

function terminoBusqueda(valor: string | undefined): string | null {
  if (!valor) return null
  const limpio = valor
    .replace(/[*"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
  if (!limpio) return null
  return escaparValorLike(limpio) || null
}

function normalizarRegional(regional: string | null | undefined) {
  const limpio = regional?.trim().toLowerCase()
  return limpio ? limpio : null
}

/** Valor de array literal para el operador `cs` (contains) de PostgREST. */
function valorArrayContiene(valor: string) {
  return `{"${valor.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"}`
}

function etiquetaContrato(fila: ServicioListadoCrudo) {
  const numero = fila.numero_contrato?.trim()
  const nombre = fila.contrato_nombre?.trim()
  if (numero && nombre) return `${numero} · ${nombre}`
  return numero ?? nombre ?? "Contrato no disponible"
}

function mapearServicio(fila: ServicioListadoCrudo): ServicioCupsListaFila {
  return {
    id: fila.id,
    asegurador_id: fila.asegurador_id,
    contrato_id: fila.contrato_id,
    cups_asegurador: fila.cups_asegurador,
    cups_id: fila.cups_id,
    frecuencia_uso_contratada: fila.frecuencia_uso_contratada,
    cme_contratado: fila.cme_contratado,
    created_by: fila.created_by,
    updated_by: fila.updated_by,
    created_at: fila.created_at,
    updated_at: fila.updated_at,
    asegurador: fila.asegurador?.trim() || "Asegurador no disponible",
    contrato: etiquetaContrato(fila),
    contratoRegionales: fila.regionales ?? [],
    cupsResolucion:
      fila.cups_id && fila.cups_codigo
        ? {
            id: fila.cups_id,
            codigo: fila.cups_codigo,
            nombre: fila.cups_nombre,
          }
        : null,
  }
}

function regionalesDeContrato(contrato: ContratoCrudo): string[] {
  return [
    ...new Set(
      [
        contrato.regionales?.nombre,
        ...(contrato.contrato_regionales ?? []).map(
          (item) => item.regionales?.nombre
        ),
      ]
        .map((nombre) => nombre?.trim())
        .filter((nombre): nombre is string => Boolean(nombre))
    ),
  ].sort((a, b) => a.localeCompare(b, "es"))
}

async function contratosConRegionales(
  admin: AdminClient,
  ids?: string[]
): Promise<ContratoCrudo[]> {
  let query = admin.from("contratos").select(CAMPOS_CONTRATO)
  if (ids) {
    if (ids.length === 0) return []
    query = query.in("id", ids)
  }
  const { data, error } = await query
  if (error) throw errorConsulta("contratos con regionales", error)
  return (data ?? []) as unknown as ContratoCrudo[]
}

function consultaListado(admin: AdminClient, regional: string | null) {
  let query = admin
    .from(VISTA_SERVICIOS)
    .select(CAMPOS_LISTADO, { count: "exact" })

  const regionalFiltro = normalizarRegional(regional)
  if (regionalFiltro) {
    query = query.filter("regionales", "cs", valorArrayContiene(regionalFiltro))
  }
  return query
}

function consultaFiltrada(
  admin: AdminClient,
  filtros: AseguradoresContratosFiltros,
  regional: string | null
) {
  let query = consultaListado(admin, regional)

  const aseguradorId = filtros.aseguradorId
  if (aseguradorId && UUID_RE.test(aseguradorId)) {
    query = query.eq("asegurador_id", aseguradorId)
  }

  const contratoId = filtros.contratoId
  if (contratoId && UUID_RE.test(contratoId)) {
    query = query.eq("contrato_id", contratoId)
  }

  const cupsId = filtros.cupsId
  if (cupsId && UUID_RE.test(cupsId)) {
    query = query.eq("cups_id", cupsId)
  }

  const termino = terminoBusqueda(filtros.q)
  if (termino) {
    query = query.or(
      CAMPOS_BUSQUEDA.map((campo) => `${campo}.ilike.%${termino}%`).join(",")
    )
  }

  return query
}

export async function listServiciosCups(
  filtros: AseguradoresContratosFiltros = {},
  regional?: string | null
): Promise<ListaResultado<ServicioCupsListaFila>> {
  const admin = createAdminClient()
  const pageSize = Math.min(
    Math.max(Math.trunc(filtros.pageSize ?? TAMANO_PAGINA), 1),
    TAMANO_PAGINA_MAX
  )
  const page = Math.max(Math.trunc(filtros.page ?? 1), 1)
  const regionalEfectiva = regional ?? filtros.regional ?? null

  const consultarPagina = (pagina: number) => {
    const desde = (pagina - 1) * pageSize
    return consultaFiltrada(admin, filtros, regionalEfectiva)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(desde, desde + pageSize - 1)
  }

  let pagina = page
  let resultado = await consultarPagina(pagina)

  // PGRST103: la URL apuntaba a una página que ya no existe (por ejemplo,
  // después de aplicar un filtro). Se vuelve a la primera página.
  if (resultado.error?.code === "PGRST103" && pagina > 1) {
    pagina = 1
    resultado = await consultarPagina(pagina)
  }

  if (resultado.error) {
    throw errorConsulta("listado de servicios CUPS", resultado.error)
  }

  return {
    rows: ((resultado.data ?? []) as ServicioListadoCrudo[]).map(mapearServicio),
    total: resultado.count ?? 0,
    page: pagina,
    pageSize,
  }
}

export async function getServicioCups(
  id: string
): Promise<ServicioCupsListaFila | null> {
  if (!UUID_RE.test(id)) return null
  const { data, error } = await createAdminClient()
    .from(VISTA_SERVICIOS)
    .select(CAMPOS_LISTADO)
    .eq("id", id)
    .maybeSingle()
  if (error) throw errorConsulta("detalle de servicio CUPS", error)
  if (!data) return null
  return mapearServicio(data as ServicioListadoCrudo)
}

export async function getServicioParaPermisos(id: string): Promise<{
  id: string
  contrato_id: string
  asegurador_id: string
  created_by: string | null
} | null> {
  if (!UUID_RE.test(id)) return null
  const { data, error } = await createAdminClient()
    .from("servicios_cups_aseguradores")
    .select("id, contrato_id, asegurador_id, created_by")
    .eq("id", id)
    .maybeSingle()
  if (error) throw errorConsulta("permisos de servicio CUPS", error)
  return data as {
    id: string
    contrato_id: string
    asegurador_id: string
    created_by: string | null
  } | null
}

/** Regionales del contrato, tanto la principal como las adicionales. */
export async function regionalesDelContrato(
  id: string
): Promise<string[]> {
  const contratos = await contratosConRegionales(createAdminClient(), [id])
  return contratos[0] ? regionalesDeContrato(contratos[0]) : []
}

export async function listOpcionesAseguradoresContratos(): Promise<OpcionesAseguradoresContratos> {
  const admin = createAdminClient()
  const [aseguradoresRes, contratos] = await Promise.all([
    admin
      .from("aseguradores_eps")
      .select("id, nombre_eps, estado")
      .eq("estado", "activo")
      .order("nombre_eps", { ascending: true }),
    contratosConRegionales(admin),
  ])

  if (aseguradoresRes.error) {
    throw errorConsulta("aseguradores activos", aseguradoresRes.error)
  }

  const contratosOpcion: ContratoOpcion[] = contratos
    .map((contrato) => ({
      id: contrato.id,
      asegurador_id: contrato.asegurador_id,
      numero_contrato: contrato.numero_contrato,
      nombre: contrato.nombre,
      estado: contrato.estado,
      regionales: regionalesDeContrato(contrato),
    }))
    .sort((a, b) =>
      `${a.numero_contrato} ${a.nombre}`.localeCompare(
        `${b.numero_contrato} ${b.nombre}`,
        "es"
      )
    )

  return {
    aseguradores: (aseguradoresRes.data ?? []).map((fila) => ({
      id: fila.id as string,
      nombre: fila.nombre_eps as string,
    })),
    contratos: contratosOpcion,
  }
}

/**
 * Opciones de los filtros del listado. A diferencia del catálogo de los
 * formularios, solo devuelve aseguradores y contratos que ya tienen servicios
 * almacenados. Si se indica una regional, las opciones se limitan a ella; la
 * lista de regionales se calcula con todos los datos para que el selector no
 * se quede con una sola opción al filtrar.
 */
export async function listOpcionesFiltrosAseguradoresContratos(
  regional?: string | null
): Promise<OpcionesFiltrosConRegionales> {
  const admin = createAdminClient()
  const regionalFiltro = normalizarRegional(regional)
  const filas: FilaFiltro[] = []

  for (let desde = 0; ; desde += TAMANO_LOTE_CONSULTA) {
    const { data, error } = await admin
      .from(VISTA_SERVICIOS)
      .select(CAMPOS_FILTROS)
      .order("id", { ascending: true })
      .range(desde, desde + TAMANO_LOTE_CONSULTA - 1)

    if (error) {
      throw errorConsulta("opciones de filtros de servicios CUPS", error)
    }

    const lote = (data ?? []) as FilaFiltro[]
    filas.push(...lote)
    if (lote.length < TAMANO_LOTE_CONSULTA) break
  }

  const aseguradores = new Map<string, string>()
  const contratos = new Map<string, ContratoFiltroOpcion>()
  const regionales = new Set<string>()

  for (const fila of filas) {
    const filaRegionales = fila.regionales ?? []

    for (const nombre of filaRegionales) {
      const limpio = nombre.trim().toLowerCase()
      if (limpio) regionales.add(limpio)
    }

    if (regionalFiltro && !filaRegionales.includes(regionalFiltro)) continue

    const nombreAsegurador = fila.asegurador?.trim()
    if (fila.asegurador_id && nombreAsegurador) {
      aseguradores.set(fila.asegurador_id, nombreAsegurador)
    }

    if (!fila.contrato_id) continue

    const existente = contratos.get(fila.contrato_id)
    if (existente) {
      for (const nombre of filaRegionales) {
        if (!existente.regionales.includes(nombre)) {
          existente.regionales.push(nombre)
        }
      }
      continue
    }

    contratos.set(fila.contrato_id, {
      id: fila.contrato_id,
      asegurador_id: fila.asegurador_id,
      numero_contrato: fila.numero_contrato?.trim() || "Sin número",
      nombre: fila.contrato_nombre?.trim() || "Contrato no disponible",
      regionales: [...new Set(filaRegionales)].sort((a, b) =>
        a.localeCompare(b, "es")
      ),
    })
  }

  return {
    opciones: {
      aseguradores: [...aseguradores.entries()]
        .map(([id, nombre]) => ({ id, nombre }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
      contratos: [...contratos.values()].sort((a, b) =>
        `${a.numero_contrato} ${a.nombre}`.localeCompare(
          `${b.numero_contrato} ${b.nombre}`,
          "es"
        )
      ),
    },
    regionales: [...regionales].sort((a, b) => a.localeCompare(b, "es")),
  }
}

export async function resumenServiciosCups(
  regional?: string | null
): Promise<ResumenAseguradoresContratos> {
  const vacio: ResumenAseguradoresContratos = {
    servicios: 0,
    contratos: 0,
    aseguradores: 0,
    conCupsResolucion: 0,
    cmePromedio: 0,
    conCme: 0,
  }
  const admin = createAdminClient()
  const regionalFiltro = normalizarRegional(regional)
  const filas: FilaResumen[] = []

  for (let desde = 0; ; desde += TAMANO_LOTE_CONSULTA) {
    let query = admin
      .from(VISTA_SERVICIOS)
      .select(CAMPOS_RESUMEN)
      .order("id", { ascending: true })
      .range(desde, desde + TAMANO_LOTE_CONSULTA - 1)

    if (regionalFiltro) {
      query = query.filter(
        "regionales",
        "cs",
        valorArrayContiene(regionalFiltro)
      )
    }

    const { data, error } = await query
    if (error) throw errorConsulta("resumen de servicios CUPS", error)

    const lote = (data ?? []) as FilaResumen[]
    filas.push(...lote)
    if (lote.length < TAMANO_LOTE_CONSULTA) break
  }

  if (filas.length === 0) return vacio

  const conCme = filas.filter(
    (fila) => fila.cme_contratado != null && fila.cme_contratado !== ""
  )
  const totalCme = conCme.reduce(
    (suma, fila) => suma + Number(fila.cme_contratado),
    0
  )

  return {
    servicios: filas.length,
    contratos: new Set(filas.map((fila) => fila.contrato_id)).size,
    aseguradores: new Set(filas.map((fila) => fila.asegurador_id)).size,
    conCupsResolucion: filas.filter((fila) => Boolean(fila.cups_id)).length,
    cmePromedio: conCme.length ? totalCme / conCme.length : 0,
    conCme: conCme.length,
  }
}
