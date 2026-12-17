import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Departamento } from "@/lib/ubicaciones/queries"

import { DepartamentoAcciones } from "./departamento-acciones"

const fecha = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
})

function formatearFecha(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : fecha.format(date)
}

export function DepartamentosTabla({
  departamentos,
}: {
  departamentos: Departamento[]
}) {
  if (departamentos.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
        No hay departamentos registrados.
      </div>
    )
  }

  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nombre</TableHead>
            <TableHead>País</TableHead>
            <TableHead>Código DANE</TableHead>
            <TableHead>Creado</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {departamentos.map((departamento) => (
            <TableRow key={departamento.id}>
              <TableCell className="font-medium">{departamento.nombre}</TableCell>
              <TableCell className="text-muted-foreground">
                {departamento.paises?.nombre ?? "—"}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {departamento.codigo_dane ?? "—"}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatearFecha(departamento.created_at)}
              </TableCell>
              <TableCell>
                <DepartamentoAcciones
                  id={departamento.id}
                  nombre={departamento.nombre}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
