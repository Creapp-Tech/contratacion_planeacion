import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Municipio } from "@/lib/ubicaciones/queries"

import { MunicipioAcciones } from "./municipio-acciones"

const fecha = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
})

function formatearFecha(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : fecha.format(date)
}

export function MunicipiosTabla({
  municipios,
}: {
  municipios: Municipio[]
}) {
  if (municipios.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
        No hay municipios registrados.
      </div>
    )
  }

  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nombre</TableHead>
            <TableHead>Departamento</TableHead>
            <TableHead>País</TableHead>
            <TableHead>Código DANE</TableHead>
            <TableHead>Creado</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {municipios.map((municipio) => (
            <TableRow key={municipio.id}>
              <TableCell className="font-medium">{municipio.nombre}</TableCell>
              <TableCell className="text-muted-foreground">
                {municipio.departamentos?.nombre ?? "—"}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {municipio.departamentos?.paises?.nombre ?? "—"}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {municipio.codigo_dane ?? "—"}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatearFecha(municipio.created_at)}
              </TableCell>
              <TableCell>
                <MunicipioAcciones id={municipio.id} nombre={municipio.nombre} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
