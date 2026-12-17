import * as XLSX from "xlsx"
import type { NextRequest } from "next/server"

import { requireEditorPrestadoresContratos } from "@/lib/auth/session"
import { createAdminClient } from "@/lib/supabase/admin"

const COLUMNAS_SERVICIOS = [
  "numero_contrato*",
  "codigo_cups*",
  "agrupador",
  "especialidad",
  "tipo_imagen",
  "manual_tarifario",
  "porcentaje_descuento_incremento",
  "modalidad_contratacion",
  "valor_tarifa",
  "atenciones_por_hora",
  "modalidad_prestacion",
]

const EJEMPLO_SERVICIO: (string | number)[] = [
  "CON-001",
  "000001",
  "",
  "",
  "",
  "",
  0,
  "",
  "",
  "",
  "",
]

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  await requireEditorPrestadoresContratos()

  try {
    return await generarPlantilla(id)
  } catch (err) {
    console.error("Error generando plantilla:", err)
    const mensaje =
      err instanceof Error ? err.message : "Error inesperado generando la plantilla"
    return new Response(JSON.stringify({ error: mensaje }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })
  }
}

async function generarPlantilla(id: string) {
  const admin = createAdminClient()

  // Verificar que el especialista existe.
  const { data: especialista } = await admin
    .from("especialistas")
    .select("id, nombre_completo")
    .eq("id", id)
    .maybeSingle()

  if (!especialista) {
    return new Response("Especialista no encontrado", { status: 404 })
  }

  // Datos reales para las pestañas de consulta de la plantilla.
  const [
    contratosRes,
    cupsRes,
    catalogoRes,
  ] = await Promise.all([
    admin
      .from("contratos_especialistas")
      .select(
        "id, numero_contrato, asegurador_eps_id, aseguradores_eps(nombre_eps)"
      )
      .eq("especialista_id", id)
      .order("numero_contrato", { ascending: true }),
    admin
      .from("cups")
      .select(
        "id, codigo, nombre, descripcion, grupos_servicio(nombre), servicios(nombre)"
      )
      .order("codigo", { ascending: true }),
    admin
      .from("catalogos_opciones")
      .select("dominio, nombre")
      .in("dominio", [
        "modalidad_contratacion",
        "manual_tarifario",
        "tipo_imagen",
        "modalidad_prestacion",
      ])
      .eq("activo", true)
      .order("nombre", { ascending: true }),
  ])

  if (contratosRes.error) throw contratosRes.error
  if (cupsRes.error) throw cupsRes.error
  if (catalogoRes.error) throw catalogoRes.error

  const contratosData = (contratosRes.data ?? []) as unknown as {
    id: string
    numero_contrato: string | null
    asegurador_eps_id: string
    aseguradores_eps: { nombre_eps: string } | null
  }[]

  const cupsData = (cupsRes.data ?? []) as unknown as {
    id: string
    codigo: string
    nombre: string | null
    descripcion: string | null
    grupos_servicio: { nombre: string } | null
    servicios: { nombre: string } | null
  }[]

  const porDominio: Record<string, string[]> = {}
  for (const fila of (catalogoRes.data ?? []) as {
    dominio: string
    nombre: string
  }[]) {
    if (!porDominio[fila.dominio]) porDominio[fila.dominio] = []
    porDominio[fila.dominio].push(fila.nombre)
  }

  const primerContrato = contratosData[0]
  const primerCups = cupsData[0]

  const wb = XLSX.utils.book_new()

  // ============ 1) Servicios (hoja de datos) ============
  const hojaServicios = XLSX.utils.aoa_to_sheet([
    COLUMNAS_SERVICIOS,
    EJEMPLO_SERVICIO,
  ])
  hojaServicios["!cols"] = [
    { wch: 22 },
    { wch: 14 },
    { wch: 20 },
    { wch: 20 },
    { wch: 16 },
    { wch: 18 },
    { wch: 22 },
    { wch: 20 },
    { wch: 14 },
    { wch: 16 },
    { wch: 18 },
  ]
  XLSX.utils.book_append_sheet(wb, hojaServicios, "Servicios")

  // ============ 2) Contratos del especialista ============
  const contratosSheet = XLSX.utils.aoa_to_sheet([
    ["numero_contrato", "asegurador"],
    ...contratosData.map((c) => [
      c.numero_contrato ?? "",
      c.aseguradores_eps?.nombre_eps ?? "",
    ]),
  ])
  contratosSheet["!cols"] = [{ wch: 22 }, { wch: 40 }]
  XLSX.utils.book_append_sheet(wb, contratosSheet, "Contratos")

  // ============ 3) Catálogo CUPS ============
  const cupsSheet = XLSX.utils.aoa_to_sheet([
    ["codigo_cups", "nombre", "agrupador", "especialidad"],
    ...cupsData.map((c) => [
      c.codigo,
      c.nombre ?? "",
      c.grupos_servicio?.nombre ?? "",
      c.servicios?.nombre ?? "",
    ]),
  ])
  cupsSheet["!cols"] = [
    { wch: 14 },
    { wch: 40 },
    { wch: 25 },
    { wch: 25 },
  ]
  XLSX.utils.book_append_sheet(wb, cupsSheet, "CUPS")

  // ============ 4) Listas de catálogo ============
  const listasReales = {
    ModalidadesContratacion: [["valor"], ...((porDominio.modalidad_contratacion ?? []).map((v) => [v]))],
    ManualesTarifario: [["valor"], ...((porDominio.manual_tarifario ?? []).map((v) => [v]))],
    TiposImagen: [["valor"], ...((porDominio.tipo_imagen ?? []).map((v) => [v]))],
    ModalidadesPrestacion: [["valor"], ...((porDominio.modalidad_prestacion ?? []).map((v) => [v]))],
  }
  for (const [nombre, datos] of Object.entries(listasReales)) {
    const ws = XLSX.utils.aoa_to_sheet(datos as unknown as string[][])
    ws["!cols"] = [{ wch: 30 }]
    XLSX.utils.book_append_sheet(wb, ws, nombre)
  }

  // ============ 5) Instrucciones ============
  const ejemploContrato = primerContrato?.numero_contrato ?? "CON-001"
  const ejemploCups = primerCups?.codigo ?? "000001"
  const instrucciones = [
    ["INSTRUCCIONES - Cargue masivo de servicios CUPS"],
    [""],
    ["Hoja 'Servicios': completa una fila por cada servicio que deseas registrar."],
    ["Columnas obligatorias (marcadas con *): numero_contrato y codigo_cups."],
    [
      "- Ejemplo: numero_contrato = " +
        ejemploContrato +
        ", codigo_cups = " +
        ejemploCups +
        ".",
    ],
    [
      "- numero_contrato: debe coincidir exactamente con un contrato del especialista (pestaña 'Contratos').",
    ],
    [
      "- codigo_cups: código de 6 dígitos del catálogo CUPS (pestaña 'CUPS'). Debe existir en el catálogo.",
    ],
    [
      "- Los campos agrupador y especialidad se resuelven automáticamente desde el CUPS; no es necesario diligenciarlos.",
    ],
    ["- tipo_imagen, manual_tarifario, modalidad_contratacion y modalidad_prestacion: usa los valores exactos de sus respectivas pestañas."],
    ["- porcentaje_descuento_incremento: número entre -100 (descuento) y 100 (incremento)."],
    ["- valor_tarifa: número mayor o igual a 0."],
    ["- atenciones_por_hora: número entero mayor o igual a 0."],
    [""],
    ["Reglas de validación:"],
    ["- Un mismo CUPS no puede contratarse dos veces dentro de un mismo contrato."],
    ["- Si una fila tiene errores, se rechaza solo esa fila; las válidas se crean normalmente."],
    ["- Al finalizar, se muestra un resumen de creados y rechazados con detalle por fila."],
    ["- Guarda el archivo como .xlsx antes de subirlo."],
  ]
  const hojaInstr = XLSX.utils.aoa_to_sheet(instrucciones)
  hojaInstr["!cols"] = [{ wch: 120 }]
  XLSX.utils.book_append_sheet(wb, hojaInstr, "Instrucciones")

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" })

  return new Response(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="plantilla-servicios-cups-${id}.xlsx"`,
    },
  })
}
