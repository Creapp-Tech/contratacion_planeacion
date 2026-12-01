import { alcancePrestadoresContratos } from "@/lib/auth/session"
import {
  TAMANO_PAGINA,
  TAMANO_PAGINA_MAX,
} from "@/lib/aseguradores-contratos/constantes"
import { puedeEditarServicioAsegurador } from "@/lib/aseguradores-contratos/permisos"
import {
  listOpcionesFiltrosAseguradoresContratos,
  listServiciosCups,
  resumenServiciosCups,
} from "@/lib/aseguradores-contratos/queries"
import {
  OPCIONES_FILTROS_VACIAS,
  type AseguradoresContratosFiltros,
  type OpcionesFiltrosAseguradoresContratos,
  type ResumenAseguradoresContratos,
} from "@/lib/aseguradores-contratos/types"

import { FiltrosServicios } from "./filtros"
import { KpisServicios } from "./kpis"
import { TablaServiciosCups } from "./tabla"

const RESUMEN_VACIO: ResumenAseguradoresContratos = {
  servicios: 0,
  contratos: 0,
  aseguradores: 0,
  conCupsResolucion: 0,
  cmePromedio: 0,
  conCme: 0,
}

function pick(value: string | string[] | undefined) {
  return typeof value === "string" && value.trim() !== ""
    ? value.trim()
    : undefined
}

function pickNumero(value: string | string[] | undefined) {
  const texto = pick(value)
  if (!texto) return undefined
  const numero = Number(texto)
  return Number.isInteger(numero) && numero > 0 ? numero : undefined
}

/** La vista normaliza las regionales a minúsculas; se comparan así. */
function normalizarRegional(valor: string | null | undefined) {
  const limpio = valor?.trim().toLowerCase()
  return limpio ? limpio : undefined
}

/**
 * Las consultas pueden lanzar un Error real o un objeto de error de Supabase.
 * Se extrae el mensaje en ambos casos para no ocultar la causa.
 */
function mensajeDeError(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === "string" && error.trim()) return error
  if (error && typeof error === "object" && "message" in error) {
    const mensaje = (error as { message?: unknown }).message
    if (typeof mensaje === "string" && mensaje.trim()) return mensaje
  }
  return "No se pudieron cargar los servicios CUPS."
}

/**
 * Descarta filtros que ya no existen en los datos almacenados y mantiene
 * coherente la pareja asegurador/contrato. Si el asegurador es válido, manda
 * sobre un contrato de otro asegurador; si solo hay contrato, se deriva su
 * asegurador.
 */
function normalizarFiltros(
  filtros: AseguradoresContratosFiltros,
  opciones: OpcionesFiltrosAseguradoresContratos
): AseguradoresContratosFiltros {
  const asegurador = opciones.aseguradores.find(
    (item) => item.id === filtros.aseguradorId
  )
  const contrato = opciones.contratos.find(
    (item) => item.id === filtros.contratoId
  )
  const aseguradorId = asegurador?.id ?? contrato?.asegurador_id

  const contratoId =
    aseguradorId && contrato && contrato.asegurador_id !== aseguradorId
      ? undefined
      : contrato?.id

  return { ...filtros, aseguradorId, contratoId }
}

export async function AseguradoresContratosContenido({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [alcance, params] = await Promise.all([
    alcancePrestadoresContratos(),
    searchParams,
  ])

  // La regional efectiva no depende de lo que venga en la URL.
  const regional = alcance.verTodo
    ? normalizarRegional(pick(params.regional))
    : normalizarRegional(alcance.regional)

  const filtrosSolicitados: AseguradoresContratosFiltros = {
    q: pick(params.q),
    aseguradorId: pick(params.asegurador),
    contratoId: pick(params.contrato),
    regional,
    page: pickNumero(params.page),
    pageSize: pickNumero(params.pageSize),
  }
  let filtros = filtrosSolicitados

  let lista: Awaited<ReturnType<typeof listServiciosCups>> = {
    rows: [],
    total: 0,
    page: 1,
    pageSize: TAMANO_PAGINA,
  }
  let opciones: OpcionesFiltrosAseguradoresContratos = OPCIONES_FILTROS_VACIAS
  let regionales: string[] = []
  let resumen = RESUMEN_VACIO
  let errorMessage: string | null = null

  try {
    const opcionesRes = await listOpcionesFiltrosAseguradoresContratos(regional)
    opciones = opcionesRes.opciones
    regionales = alcance.verTodo ? opcionesRes.regionales : []
    filtros = normalizarFiltros(filtrosSolicitados, opciones)

    const [listaRes, resumenRes] = await Promise.all([
      listServiciosCups(filtros, regional),
      resumenServiciosCups(regional),
    ])
    lista = listaRes
    resumen = resumenRes
  } catch (error) {
    errorMessage = mensajeDeError(error)
  }

  const editables = lista.rows
    .filter((fila) =>
      puedeEditarServicioAsegurador(
        alcance.usuario.rol,
        alcance.regional,
        fila.contratoRegionales,
        fila.created_by,
        alcance.usuario.id
      )
    )
    .map((fila) => fila.id)

  // Fuerza el remontaje del formulario cuando el servidor devuelve otros
  // filtros (por ejemplo, al limpiar o al cambiar de regional).
  const claveFiltros = [
    filtros.q,
    filtros.aseguradorId,
    filtros.contratoId,
    filtros.regional,
  ].join("|")

  return (
    <div className="flex flex-col gap-4">
      <FiltrosServicios
        key={claveFiltros}
        filtros={filtros}
        opciones={opciones}
        regionales={regionales}
        verRegional={alcance.verTodo}
      />
      {errorMessage ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          No se pudieron cargar los datos. {errorMessage}
        </div>
      ) : null}
      <KpisServicios resumen={resumen} />
      <TablaServiciosCups
        filas={lista.rows}
        total={lista.total}
        page={lista.page}
        pageSize={Math.min(lista.pageSize, TAMANO_PAGINA_MAX)}
        filtros={filtros}
        editables={editables}
      />
    </div>
  )
}
