"use server"

import { createClient } from "@/lib/supabase/server"

/**
 * Devuelve los municipios activos de un departamento (por nombre del departamento).
 * Se usa para el segmentador dependiente Departamento -> Municipio en
 * el analisis de capacidad instalada.
 */
export async function obtenerMunicipiosPorDepartamento(departamento: string) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from("municipios")
      .select("nombre")
      .eq("activo", true)
      .ilike("departamentos.nombre", departamento)

    if (error) {
      return { ok: false, error: error.message }
    }

    const municipios = [
      ...new Set((data ?? []).map((f) => f.nombre).filter(Boolean) as string[]),
    ].sort((a, b) => a.localeCompare(b))
    return { ok: true, data: municipios }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, error: message || "Error al obtener municipios" }
  }
}
