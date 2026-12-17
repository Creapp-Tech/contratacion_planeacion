"use server"

import { revalidatePath } from "next/cache"

import { requireSuperadmin } from "@/lib/auth/session"
import { createAdminClient } from "@/lib/supabase/admin"
import { municipioSchema, type MunicipioInput } from "@/lib/validaciones/municipio"

export type MunicipioActionResult = { success: true } | { error: string }

const MUNICIPIOS_PATH = "/configuracion/municipios"

export async function crearMunicipio(
  input: MunicipioInput
): Promise<MunicipioActionResult> {
  await requireSuperadmin()

  const parsed = municipioSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" }
  }

  const { error } = await createAdminClient()
    .from("municipios")
    .insert([parsed.data])

  if (error) return { error: error.message }

  revalidatePath(MUNICIPIOS_PATH)
  return { success: true }
}

export async function actualizarMunicipio(
  id: string,
  input: MunicipioInput
): Promise<MunicipioActionResult> {
  await requireSuperadmin()

  const parsed = municipioSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" }
  }

  const { error } = await createAdminClient()
    .from("municipios")
    .update(parsed.data)
    .eq("id", id)

  if (error) return { error: error.message }

  revalidatePath(MUNICIPIOS_PATH)
  return { success: true }
}

export async function eliminarMunicipio(
  id: string
): Promise<MunicipioActionResult> {
  await requireSuperadmin()

  const { error } = await createAdminClient()
    .from("municipios")
    .delete()
    .eq("id", id)

  if (error) return { error: error.message }

  revalidatePath(MUNICIPIOS_PATH)
  return { success: true }
}
