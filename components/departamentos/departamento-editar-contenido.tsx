import { notFound } from "next/navigation"

import { requireSuperadmin } from "@/lib/auth/session"
import { getDepartamento } from "@/lib/ubicaciones/queries"

import { DepartamentoForm } from "./departamento-form"

export async function DepartamentoEditarContenido({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireSuperadmin()

  const { id } = await params
  const departamento = await getDepartamento(id)

  if (!departamento) {
    notFound()
  }

  return <DepartamentoForm mode="editar" departamento={departamento} />
}
