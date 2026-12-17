"use server"

import {
  listDepartamentosByPais,
  listMunicipiosByDepartamento,
  listPaises,
} from "@/lib/ubicaciones/queries"

export async function obtenerPaises() {
  try {
    const data = await listPaises()
    return { ok: true, data }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, error: message || "Error al obtener países" }
  }
}

export async function obtenerDepartamentosPorPais(paisId: string) {
  try {
    const data = await listDepartamentosByPais(paisId)
    return { ok: true, data }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, error: message || "Error al obtener departamentos" }
  }
}

export async function obtenerMunicipiosPorDepartamento(departamentoId: string) {
  try {
    const data = await listMunicipiosByDepartamento(departamentoId)
    return { ok: true, data }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, error: message || "Error al obtener municipios" }
  }
}
