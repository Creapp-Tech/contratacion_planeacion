"use server";

import {
  requireAccesoPlaneacion,
  requireEditorPlaneacion,
  requireAlcancePlaneacion,
} from "@/lib/auth/session";
import {
  listPlaneaciones,
  getPlaneacionById,
  getVersionesHistorial,
  listSedesParaSeleccion,
  listAreasDeSede,
  listPoblacionDeSede,
  listFormatosAreaActivos,
  listAseguradoresActivos,
  listRegimenes,
  crearPlaneacion,
  actualizarPlaneacion,
  crearNuevaVersion,
} from "./planeacion-queries";
import type {
  CrearPlaneacionInput,
  ActualizarPlaneacionInput,
  NuevaVersionInput,
  PlaneacionResumen,
  ListadoFiltros,
} from "./planeacion-types";

export async function listarPlaneacionesAction(
  filtros: Record<string, string | string[] | undefined>
): Promise<PlaneacionResumen[]> {
  await requireAccesoPlaneacion();
  const alcance = await requireAlcancePlaneacion();

  const filtrosLimpios: Record<string, string> = {};
  for (const [key, value] of Object.entries(filtros)) {
    if (typeof value === "string" && value.length > 0) {
      filtrosLimpios[key] = value;
    }
  }

  // Aplicar alcance regional para gerente_regional
  if (!alcance.verTodo && alcance.regional) {
    filtrosLimpios.regional = alcance.regional;
  }

  return await listPlaneaciones(filtrosLimpios as ListadoFiltros);
}

export async function obtenerPlaneacionAction(id: string) {
  await requireAccesoPlaneacion();
  return await getPlaneacionById(id);
}

export async function obtenerHistorialAction(planeacionId: string) {
  await requireAccesoPlaneacion();
  return await getVersionesHistorial(planeacionId);
}

export async function obtenerOpcionesCreacionAction() {
  await requireEditorPlaneacion();
  const [sedes, formatos] = await Promise.all([
    listSedesParaSeleccion(),
    listFormatosAreaActivos(),
  ]);

  return { sedes, formatos };
}

export async function obtenerOpcionesSedeAction(sedeId: string) {
  await requireEditorPlaneacion();
  const [areas, poblacion, formatos, aseguradores, regímenes] =
    await Promise.all([
      listAreasDeSede(sedeId),
      listPoblacionDeSede(sedeId),
      listFormatosAreaActivos(),
      listAseguradoresActivos(),
      listRegimenes(),
    ]);

  return { areas, poblacion, formatos, aseguradores, regímenes };
}

export async function crearPlaneacionAction(
  input: CrearPlaneacionInput
): Promise<{ id: string } | { error: string }> {
  const usuario = await requireEditorPlaneacion();
  return await crearPlaneacion(input, usuario.id);
}

export async function actualizarPlaneacionAction(
  input: ActualizarPlaneacionInput
): Promise<{ ok: boolean } | { error: string }> {
  await requireEditorPlaneacion();
  return await actualizarPlaneacion(input);
}

export async function crearNuevaVersionAction(
  input: NuevaVersionInput
): Promise<{ id: string } | { error: string }> {
  const usuario = await requireEditorPlaneacion();
  return await crearNuevaVersion(input, usuario.id);
}

export async function obtenerServiciosFrecuenciaAction(
  frecuenciaId: string
): Promise<Record<string, number>> {
  const { obtenerServiciosFrecuencia } = await import("./queries");
  return await obtenerServiciosFrecuencia(frecuenciaId);
}
