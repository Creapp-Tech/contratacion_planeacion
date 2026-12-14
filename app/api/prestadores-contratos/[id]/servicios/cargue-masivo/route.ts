import { NextRequest, NextResponse } from "next/server"
import * as XLSX from "xlsx"
import { z } from "zod"

import {
  alcanceDelUsuario,
  requireEditorPrestadoresContratos,
  type CurrentUsuario,
} from "@/lib/auth/session"
import { puedeEditarRegistroPrestadoresContratos } from "@/lib/prestadores-contratos/permisos"
import { createAdminClient } from "@/lib/supabase/admin"

// ============================ Esquema de importación ============================

const textoOpcional = z.preprocess(
  (value) =>
    value === "" || value === null || value === undefined ? null : value,
  z.string().trim().max(300).nullable()
)

const porcentaje = z.preprocess(
  (value) =>
    value === "" || value === null || value === undefined ? 0 : Number(value),
  z
    .number({ error: "Ingresa un porcentaje válido" })
    .min(-100, "El descuento no puede superar el 100%")
    .max(100, "El incremento no puede superar el 100%")
    .nullable()
)

const numeroOpcional = z.preprocess(
  (value) =>
    value === "" || value === null || value === undefined ? null : Number(value),
  z.number({ error: "Ingresa un número válido" }).nullable()
)

const enteroOpcional = z.preprocess(
  (value) =>
    value === "" || value === null || value === undefined ? null : Number(value),
  z
    .number({ error: "Ingresa un número válido" })
    .int("Debe ser un número entero")
    .nullable()
)

export const servicioImportSchema = z.object({
  numero_contrato: z.string().trim().min(1, "Ingresa el número de contrato"),
  codigo_cups: z
    .string()
    .trim()
    .min(1, "Ingresa el código CUPS")
    .max(6, "El código CUPS debe tener 6 dígitos")
    .regex(/^\d{6}$/, "El código CUPS debe contener solo 6 dígitos numéricos"),
  agrupador: textoOpcional,
  especialidad: textoOpcional,
  tipo_imagen: textoOpcional,
  manual_tarifario: textoOpcional,
  porcentaje_descuento_incremento: porcentaje,
  modalidad_contratacion: textoOpcional,
  valor_tarifa: numeroOpcional,
  atenciones_por_hora: enteroOpcional,
  modalidad_prestacion: textoOpcional,
})

type ServicioImportInput = z.infer<typeof servicioImportSchema>

// ============================ Helpers ============================

function aNumero(
  v: string | number | boolean | null | undefined
): number | null {
  if (v === null || v === undefined || v === "") return null
  const n = Number(v)
  return Number.isNaN(n) ? null : n
}

function filaAObjeto(
  fila: (string | number | boolean | null | undefined)[]
): Record<string, string | number | boolean | null | undefined> {
  return {
    numero_contrato: fila[0],
    codigo_cups: fila[1],
    agrupador: fila[2],
    especialidad: fila[3],
    tipo_imagen: fila[4],
    manual_tarifario: fila[5],
    porcentaje_descuento_incremento: fila[6],
    modalidad_contratacion: fila[7],
    valor_tarifa: fila[8],
    atenciones_por_hora: fila[9],
    modalidad_prestacion: fila[10],
  }
}

function mensajeErrorSupabase(error: {
  code?: string | null
  message: string
  details?: string | null
}): string {
  if (error.code === "23505") {
    const detalle = `${error.details ?? ""} ${error.message ?? ""}`
    if (detalle.includes("servicios_contratados_especialistas_uq")) {
      return "Ese servicio CUPS ya está contratado en este contrato."
    }
    return "Ya existe un registro con esos datos."
  }
  if (error.code === "23503") {
    return "Uno de los valores seleccionados ya no existe en el catálogo."
  }
  return error.message || "No se pudo guardar la información."
}

async function especialistaAccesibleEscribir(
  admin: ReturnType<typeof createAdminClient>,
  id: string,
  usuario: CurrentUsuario
): Promise<{ ok: true } | { error: string }> {
  const { data: especialista } = await admin
    .from("especialistas")
    .select("id, created_by")
    .eq("id", id)
    .maybeSingle()

  if (!especialista) {
    return { error: "No se encontró el especialista." }
  }

  const alcance = await alcanceDelUsuario(usuario)

  // Obtener regionales derivadas de las sedes asignadas al especialista.
  const { data: asignaciones } = await admin
    .from("sedes_servicios_especialistas")
    .select("sedes(regional)")
    .eq("especialista_id", id)

  const filasAsignacion = (asignaciones ?? []) as unknown as {
    sedes: { regional: string | null } | null
  }[]

  const regionales = [
    ...new Set(
      filasAsignacion
        .map((a) => a.sedes?.regional?.trim())
        .filter((regional): regional is string => Boolean(regional))
    ),
  ]

  const permitido = puedeEditarRegistroPrestadoresContratos(
    usuario.rol,
    alcance.regional,
    regionales,
    especialista.created_by,
    usuario.id
  )

  if (!permitido) {
    return { error: "No tienes permiso para gestionar este especialista." }
  }
  return { ok: true }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: especialistaId } = await params

  const usuario = await requireEditorPrestadoresContratos()

  const admin = createAdminClient()

  // Verificar que el usuario puede editar este especialista.
  const acceso = await especialistaAccesibleEscribir(
    admin,
    especialistaId,
    usuario
  )
  if ("error" in acceso) {
    return NextResponse.json({ error: acceso.error }, { status: 403 })
  }

  try {
    const formData = await req.formData()
    const archivo = formData.get("archivo") as File | null
    if (!archivo) {
      return NextResponse.json(
        { error: "No se envió ningún archivo" },
        { status: 400 }
      )
    }

    const arrayBuffer = await archivo.arrayBuffer()
    const wb = XLSX.read(arrayBuffer, { type: "buffer" })
    const ws = wb.Sheets["Servicios"] as XLSX.WorkSheet | undefined
    if (!ws) {
      return NextResponse.json(
        { error: "No se encontró la pestaña 'Servicios'" },
        { status: 400 }
      )
    }

    const datosExcel: (string | number | boolean | null | undefined)[][] =
      XLSX.utils.sheet_to_json(ws, { header: 1 })
    if (datosExcel.length < 2) {
      return NextResponse.json(
        { error: "No hay datos en la plantilla" },
        { status: 400 }
      )
    }

    // Cargar contratos del especialista (map: numero_contrato -> id).
    const { data: contratosData, error: errorContratos } = await admin
      .from("contratos_especialistas")
      .select("id, numero_contrato")
      .eq("especialista_id", especialistaId)

    if (errorContratos) {
      return NextResponse.json(
        { error: errorContratos.message },
        { status: 500 }
      )
    }

    const contratoPorNumero = new Map(
      (contratosData ?? []).map((c) => [
        (c.numero_contrato ?? "").trim(),
        c.id,
      ])
    )

    // Cargar catálogo CUPS (map: codigo -> { id, agrupador, especialidad }).
    const { data: cupsData, error: errorCups } = await admin
      .from("cups")
      .select("id, codigo, grupos_servicio(nombre), servicios(nombre)")
      .eq("activo", true)

    if (errorCups) {
      return NextResponse.json({ error: errorCups.message }, { status: 500 })
    }

    const cupsCrudo = (cupsData ?? []) as unknown as {
      id: string
      codigo: string
      grupos_servicio: { nombre: string } | null
      servicios: { nombre: string } | null
    }[]

    const cupsPorCodigo = new Map(
      cupsCrudo.map((c) => [
        c.codigo,
        {
          id: c.id,
          agrupador: c.grupos_servicio?.nombre?.trim() || null,
          especialidad: c.servicios?.nombre?.trim() || null,
        },
      ])
    )

    const resultados = {
      creados: 0,
      rechazados: 0,
      errores: [] as { fila: number; motivo: string; campos?: string[] }[],
      detalles: [] as {
        fila: number
        numero_contrato?: string
        codigo_cups?: string
        creado: boolean
        mensaje?: string
      }[],
    }

    // Procesar fila por fila (desde fila 2 en Excel).
    for (let i = 1; i < datosExcel.length; i++) {
      const filaExcel = datosExcel[i]
      const filaNum = i + 1 // número real en Excel (1-based, encabezado fila 1)

      if (
        !filaExcel ||
        filaExcel.length === 0 ||
        filaExcel.every(
          (v) => v === null || v === undefined || String(v).trim() === ""
        )
      ) {
        continue // Fila vacía, ignorar
      }

      const raw = filaAObjeto(filaExcel)
      const numeroContrato = String(raw.numero_contrato || "").trim()
      const codigoCups = String(raw.codigo_cups || "").trim()

      const inputZod: ServicioImportInput = {
        numero_contrato: numeroContrato,
        codigo_cups: codigoCups,
        agrupador: raw.agrupador
          ? String(raw.agrupador).trim() || null
          : null,
        especialidad: raw.especialidad
          ? String(raw.especialidad).trim() || null
          : null,
        tipo_imagen: raw.tipo_imagen
          ? String(raw.tipo_imagen).trim() || null
          : null,
        manual_tarifario: raw.manual_tarifario
          ? String(raw.manual_tarifario).trim()
          : null,
        porcentaje_descuento_incremento: aNumero(
          raw.porcentaje_descuento_incremento
        ),
        modalidad_contratacion: raw.modalidad_contratacion
          ? String(raw.modalidad_contratacion).trim()
          : null,
        valor_tarifa: aNumero(raw.valor_tarifa),
        atenciones_por_hora: aNumero(raw.atenciones_por_hora),
        modalidad_prestacion: raw.modalidad_prestacion
          ? String(raw.modalidad_prestacion).trim()
          : null,
      }

      // 1) Validación Zod.
      const parsed = servicioImportSchema.safeParse(inputZod)
      if (!parsed.success) {
        const messages = parsed.error.issues
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
          .join("; ")
        resultados.rechazados++
        resultados.errores.push({ fila: filaNum, motivo: messages })
        resultados.detalles.push({
          fila: filaNum,
          numero_contrato: numeroContrato,
          codigo_cups: codigoCups,
          creado: false,
          mensaje: messages,
        })
        continue
      }

      const datos = parsed.data

      // 2) Validaciones referenciales en DB.
      const erroresReferencia: string[] = []
      const camposErroneos: string[] = []

      // Contrato: debe existir y pertenecer al especialista.
      const contratoId = contratoPorNumero.get(datos.numero_contrato)
      if (!contratoId) {
        erroresReferencia.push(
          "El número de contrato no existe para este especialista."
        )
        camposErroneos.push("numero_contrato")
      }

      // CUPS: debe existir en el catálogo activo.
      const cups = cupsPorCodigo.get(datos.codigo_cups)
      if (!cups) {
        erroresReferencia.push(
          "El código CUPS no existe en el catálogo o no está activo."
        )
        camposErroneos.push("codigo_cups")
      }

      if (erroresReferencia.length > 0) {
        resultados.rechazados++
        resultados.errores.push({
          fila: filaNum,
          motivo: erroresReferencia.join("; "),
          campos: [...new Set(camposErroneos)],
        })
        resultados.detalles.push({
          fila: filaNum,
          numero_contrato: datos.numero_contrato,
          codigo_cups: datos.codigo_cups,
          creado: false,
          mensaje: erroresReferencia.join("; "),
        })
        continue
      }

      // 3) Insertar servicio contratado.
      const { data: insertado, error: errorInsert } = await admin
        .from("servicios_contratados_especialistas")
        .insert({
          contrato_especialista_id: contratoId,
          cups_id: cups!.id,
          agrupador: cups!.agrupador,
          especialidad: cups!.especialidad,
          tipo_imagen: datos.tipo_imagen,
          manual_tarifario: datos.manual_tarifario,
          porcentaje_descuento_incremento: datos.porcentaje_descuento_incremento ?? 0,
          modalidad_contratacion: datos.modalidad_contratacion,
          valor_tarifa: datos.valor_tarifa,
          atenciones_por_hora: datos.atenciones_por_hora,
          modalidad_prestacion: datos.modalidad_prestacion,
          created_by: usuario.id,
          updated_by: usuario.id,
        })
        .select("id")
        .single()

      if (errorInsert || !insertado) {
        resultados.rechazados++
        resultados.errores.push({
          fila: filaNum,
          motivo: mensajeErrorSupabase(errorInsert),
          campos: ["base"],
        })
        resultados.detalles.push({
          fila: filaNum,
          numero_contrato: datos.numero_contrato,
          codigo_cups: datos.codigo_cups,
          creado: false,
          mensaje: mensajeErrorSupabase(errorInsert),
        })
        continue
      }

      resultados.creados++
      resultados.detalles.push({
        fila: filaNum,
        numero_contrato: datos.numero_contrato,
        codigo_cups: datos.codigo_cups,
        creado: true,
      })
    }

    return NextResponse.json({
      creados: resultados.creados,
      rechazados: resultados.rechazados,
      errores: resultados.errores,
      detalles: resultados.detalles,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error interno" },
      { status: 500 }
    )
  }
}
