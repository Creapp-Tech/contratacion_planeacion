"use server"

import { revalidatePath } from "next/cache"

import { requireSuperadmin } from "@/lib/auth/session"
import { createAdminClient } from "@/lib/supabase/admin"
import { departamentoSchema, type DepartamentoInput } from "@/lib/validaciones/departamento"

export type DepartamentoActionResult = { success: true } | { error: string }

const DEPARTAMENTOS_PATH = "/configuracion/departamentos"

export async function crearDepartamento(
  input: DepartamentoInput
): Promise<DepartamentoActionResult> {
  await requireSuperadmin()

  const parsed = departamentoSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" }
  }

  const { error } = await createAdminClient()
    .from("departamentos")
    .insert([parsed.data])

  if (error) return { error: error.message }

  revalidatePath(DEPARTAMENTOS_PATH)
  return { success: true }
}

export async function actualizarDepartamento(
  id: string,
  input: DepartamentoInput
): Promise<DepartamentoActionResult> {
  await requireSuperadmin()

  const parsed = departamentoSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" }
  }

  const { error } = await createAdminClient()
    .from("departamentos")
    .update(parsed.data)
    .eq("id", id)

  if (error) return { error: error.message }

  revalidatePath(DEPARTAMENTOS_PATH)
  return { success: true }
}

export async function eliminarDepartamento(
  id: string
): Promise<DepartamentoActionResult> {
  await requireSuperadmin()

  const { error } = await createAdminClient()
    .from("departamentos")
    .delete()
    .eq("id", id)

  if (error) return { error: error.message }

  revalidatePath(DEPARTAMENTOS_PATH)
  return { success: true }
}
