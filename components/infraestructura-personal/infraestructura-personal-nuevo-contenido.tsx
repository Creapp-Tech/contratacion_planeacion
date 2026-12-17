"use server";

import { requireEditorPlaneacion } from "@/lib/auth/session";
import {
  obtenerOpcionesCreacionAction,
} from "@/lib/infraestructura-personal/actions";
import type { SedeOpcion, FormatoOpcion } from "./formulario-creacion-planeacion";
import { FormularioCreacionPlaneacion } from "./formulario-creacion-planeacion";

export async function InfraestructuraPersonalNuevoContenido() {
  await requireEditorPlaneacion();

  const resultado = await obtenerOpcionesCreacionAction();

  const sedes: SedeOpcion[] = resultado.sedes ?? [];
  const formatos: FormatoOpcion[] = resultado.formatos ?? [];

  return (
    <FormularioCreacionPlaneacion
      sedes={sedes}
      formatos={formatos}
    />
  );
}
