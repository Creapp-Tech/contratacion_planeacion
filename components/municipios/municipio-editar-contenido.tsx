import { notFound } from "next/navigation"

import { requireSuperadmin } from "@/lib/auth/session"
import { getMunicipio } from "@/lib/ubicaciones/queries"

import { MunicipioForm } from "./municipio-form"

export async function MunicipioEditarContenido({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireSuperadmin()

  const { id } = await params
  const municipio = await getMunicipio(id)

  if (!municipio) {
    notFound()
  }

  return <MunicipioForm mode="editar" municipio={municipio} />
}
