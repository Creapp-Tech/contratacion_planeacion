"use client";

import { useRouter } from "next/navigation";
import { MoreHorizontalIcon, EyeIcon, EditIcon, CopyIcon, Trash2Icon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function badgeEstado(estado: string) {
  const variants: Record<string, string> = {
    borrador: "bg-amber-100 text-amber-800 border-amber-200",
    en_revision: "bg-blue-100 text-blue-800 border-blue-200",
    aprobada: "bg-emerald-100 text-emerald-800 border-emerald-200",
    cerrada: "bg-slate-100 text-slate-800 border-slate-200",
    anulada: "bg-rose-100 text-rose-800 border-rose-200",
  };
  return (
    <Badge variant="secondary" className={variants[estado] ?? "bg-gray-100 text-gray-800"}>
      {estado.replace("_", " ")}
    </Badge>
  );
}

import type { PlaneacionResumen } from "@/lib/infraestructura-personal/planeacion-types";

export interface InfraestructuraPersonalTablaProps {
  filas: PlaneacionResumen[];
  puedeEditar: boolean;
  onVer?: (id: string) => void;
  onEditar?: (id: string) => void;
  onNuevaVersion?: (id: string) => void;
  onHistorial?: (id: string) => void;
  onEliminar?: (id: string) => void;
}

export function InfraestructuraPersonalTabla({
  filas,
  puedeEditar,
  onVer,
  onEditar,
  onNuevaVersion,
  onHistorial,
  onEliminar,
}: InfraestructuraPersonalTablaProps) {
  const router = useRouter();

  const ver = (id: string) => {
    if (onVer) { onVer(id); return; }
    router.push(`/dashboard/infraestructura-personal/${id}`);
  };

  const editar = (id: string) => {
    if (onEditar) { onEditar(id); return; }
    router.push(`/dashboard/infraestructura-personal/${id}/editar`);
  };

  const nuevaVersion = (id: string) => {
    if (onNuevaVersion) { onNuevaVersion(id); return; }
    router.push(`/dashboard/infraestructura-personal/nuevo?copiarDe=${id}`);
  };

  const historial = (id: string) => {
    if (onHistorial) { onHistorial(id); return; }
    router.push(`/dashboard/infraestructura-personal/${id}`);
  };

  const anular = (id: string) => {
    if (onEliminar) { onEliminar(id); return; }
    if (window.confirm("¿Anular esta planeación? Se marcará como 'anulada' y no se podrá editar.")) {
      // Se implementa en Tarea 9 (gestión de estados).
      router.push(`/dashboard/infraestructura-personal/${id}`);
    }
  };
  return (
    <div className="rounded-lg border border-border bg-card p-2 shadow-sm overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nombre</TableHead>
            <TableHead>Sede</TableHead>
            <TableHead className="text-center">Regional</TableHead>
            <TableHead className="text-center">Versión</TableHead>
            <TableHead className="text-right">Pob. Actual</TableHead>
            <TableHead className="text-right">Pob. Nueva</TableHead>
            <TableHead className="text-right">Pob. Consolidada</TableHead>
            <TableHead className="text-center">Estado</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="h-32 text-center text-muted-foreground">
                No se encontraron planeaciones con los filtros aplicados.
              </TableCell>
            </TableRow>
          ) : (
            filas.map((fila) => (
              <TableRow key={fila.id}>
                <TableCell className="font-medium">{fila.nombre}</TableCell>
                <TableCell className="text-sm">{fila.sede_nombre}</TableCell>
                <TableCell className="text-center text-sm">
                  {fila.regional ?? "—"}
                </TableCell>
                <TableCell className="text-center text-sm">{fila.version}</TableCell>
                <TableCell className="text-right text-sm">{fila.poblacion_actual.toLocaleString()}</TableCell>
                <TableCell className="text-right text-sm">{fila.poblacion_nueva.toLocaleString()}</TableCell>
                <TableCell className="text-right text-sm font-medium">
                  {fila.poblacion_consolidada.toLocaleString()}
                </TableCell>
                <TableCell className="text-center">{badgeEstado(fila.estado)}</TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Acciones"
                        >
                          <MoreHorizontalIcon className="size-4" />
                        </Button>
                      }
                    />
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => ver(fila.id)}>
                        <EyeIcon className="mr-2 size-4" /> Ver detalle
                      </DropdownMenuItem>
                      {puedeEditar ? (
                        <DropdownMenuItem onSelect={() => editar(fila.id)}>
                          <EditIcon className="mr-2 size-4" /> Editar
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem onSelect={() => nuevaVersion(fila.id)}>
                        <CopyIcon className="mr-2 size-4" /> Nueva versión
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => historial(fila.id)}>
                        Historial de versiones
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {puedeEditar ? (
                        <DropdownMenuItem
                          onSelect={() => anular(fila.id)}
                          className="text-destructive"
                        >
                          <Trash2Icon className="mr-2 size-4" /> Anular
                        </DropdownMenuItem>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
