import { notFound } from "next/navigation"

import { requireAccesoModulo } from "@/lib/auth/session"
import { getMunicipio } from "@/lib/ubicaciones/queries"

const fecha = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "long",
  timeStyle: "short",
})

export async function MunicipioDetalleContenido({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireAccesoModulo()

  const { id } = await params
  const municipio = await getMunicipio(id)

  if (!municipio) {
    notFound()
  }

  const creada = new Date(municipio.created_at)

  return (
    <dl className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <dt className="text-sm font-medium text-muted-foreground">Nombre</dt>
        <dd className="text-base">{municipio.nombre}</dd>
      </div>
      <div className="flex flex-col gap-1">
        <dt className="text-sm font-medium text-muted-foreground">
          Departamento
        </dt>
        <dd className="text-base">{municipio.departamentos?.nombre ?? "—"}</dd>
      </div>
      <div className="flex flex-col gap-1">
        <dt className="text-sm font-medium text-muted-foreground">País</dt>
        <dd className="text-base">
          {municipio.departamentos?.paises?.nombre ?? "—"}
        </dd>
      </div>
      <div className="flex flex-col gap-1">
        <dt className="text-sm font-medium text-muted-foreground">
          Código DANE
        </dt>
        <dd className="text-base">{municipio.codigo_dane ?? "—"}</dd>
      </div>
      <div className="flex flex-col gap-1">
        <dt className="text-sm font-medium text-muted-foreground">
          Fecha de creación
        </dt>
        <dd className="text-base">
          {Number.isNaN(creada.getTime()) ? "—" : fecha.format(creada)}
        </dd>
      </div>
    </dl>
  )
}
