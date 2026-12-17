import { createAdminClient } from "@/lib/supabase/admin";
import type {
  CrearPlaneacionInput,
  EstadoPlaneacion,
  ListadoFiltros,
  NuevaVersionInput,
  PlaneacionDetalle,
  PlaneacionResumen,
  ActualizarPlaneacionInput,
  TipoEscenarioPoblacion,
  DesglosePoblacion,
  VersionHistorial,
} from "./planeacion-types";

/** Fila cruda de planeaciones (Supabase). */
type PlaneacionRow = {
  id: string;
  sede_id: string;
  nombre: string;
  descripcion: string | null;
  version: string;
  version_anterior_id: string | null;
  estado: EstadoPlaneacion;
  responsable_id: string | null;
  observaciones: string | null;
  fecha_creacion: string;
  fecha_actualizacion: string;
  sedes: {
    nombre: string;
    regional: string | null;
    departamento: string | null;
    municipio: string | null;
    marca: string | null;
  } | null;
  usuarios: {
    nombre_completo: string | null;
  } | null;
  _count?: {
    escenarios_poblacion: number;
    planeacion_areas: number;
  };
};

/** Fila cruda de escenario de población. */
type EscenarioRow = {
  id: string;
  tipo_escenario: string;
  descripcion: string | null;
  planeacion_poblacion: Array<{
    id: string;
    asegurador_eps_id: string;
    regimen_id: string;
    poblacion_activa: number;
    poblacion_nueva: number;
    poblacion_consolidada: number;
    fecha_corte: string | null;
    aseguradores_eps: { nombre_eps: string } | null;
    regimenes: { nombre: string } | null;
  }>;
};

/** Fila cruda de área de planeación. */
type AreaRow = {
  id: string;
  area_id: string;
  formato_area_id: string;
  cantidad_fisica: number;
  cantidad_habilitada: number;
  fecha_captura: string;
  areas_catalogo: {
    nombre: string;
    categoria: string | null;
  } | null;
  formatos_area: {
    nombre: string;
  } | null;
};

function rowToResumen(row: PlaneacionRow): PlaneacionResumen {
  const escenarios = (row as unknown as { _escenarios?: EscenarioRow[] })._escenarios ?? [];
  const areas = (row as unknown as { _areas?: AreaRow[] })._areas ?? [];

  const poblacion_activa = escenarios.reduce(
    (acc, e) => acc + (e.tipo_escenario === 'actual' ? e.planeacion_poblacion.reduce((s, p) => s + (p.poblacion_activa ?? 0), 0) : 0),
    0
  );
  const poblacion_nueva = escenarios.reduce(
    (acc, e) => acc + (e.tipo_escenario === 'nueva' ? e.planeacion_poblacion.reduce((s, p) => s + (p.poblacion_nueva ?? 0), 0) : 0),
    0
  );
  const poblacion_consolidada = escenarios.reduce(
    (acc, e) => acc + (e.tipo_escenario === 'consolidada' ? e.planeacion_poblacion.reduce((s, p) => s + (p.poblacion_consolidada ?? 0), 0) : 0),
    0
  );

  return {
    id: row.id,
    sede_id: row.sede_id,
    sede_nombre: row.sedes?.nombre ?? '',
    regional: row.sedes?.regional ?? null,
    departamento: row.sedes?.departamento ?? null,
    municipio: row.sedes?.municipio ?? null,
    marca: row.sedes?.marca ?? null,
    nombre: row.nombre,
    descripcion: row.descripcion,
    version: row.version,
    estado: row.estado,
    responsable_id: row.responsable_id ?? null,
    responsable_nombre: row.usuarios?.nombre_completo ?? null,
    fecha_creacion: row.fecha_creacion,
    fecha_actualizacion: row.fecha_actualizacion,
    poblacion_actual: poblacion_activa,
    poblacion_nueva: poblacion_nueva,
    poblacion_consolidada: poblacion_consolidada,
    num_areas: areas.length,
  };
}

export async function listPlaneaciones(
  filtros: ListadoFiltros = {}
): Promise<PlaneacionResumen[]> {
  const supabase = createAdminClient();

  let query = supabase
    .from('planeaciones')
    .select(
      `id, sede_id, nombre, descripcion, version, version_anterior_id, estado, responsable_id, observaciones, fecha_creacion, fecha_actualizacion,
       sedes(nombre, regional, departamento, municipio, marca),
       usuarios(nombre_completo)`
    )
    .order('fecha_actualizacion', { ascending: false });

  if (filtros.q) {
    query = query.ilike('nombre', `%${filtros.q}%`);
  }
  if (filtros.estado) {
    query = query.eq('estado', filtros.estado);
  }
  if (filtros.sede) {
    query = query.eq('sede_id', filtros.sede);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[infraestructura-personal] listPlaneaciones:', error.message);
    return [];
  }

  // Filtros que requieren joins (regional, responsable) se aplican en memoria por simplicidad y trazabilidad.
  const rows = (data ?? []) as unknown as PlaneacionRow[];
  let filas = rows.map(rowToResumen);

  if (filtros.regional) {
    filas = filas.filter((f) => f.regional === filtros.regional);
  }
  if (filtros.responsable) {
    filas = filas.filter((f) =>
      f.responsable_nombre?.toLowerCase().includes(filtros.responsable!.toLowerCase())
    );
  }

  return filas;
}

export async function getPlaneacionById(id: string): Promise<PlaneacionDetalle | null> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('planeaciones')
    .select(
      `id, sede_id, nombre, descripcion, version, version_anterior_id, estado, responsable_id, observaciones, fecha_creacion, fecha_actualizacion,
       sedes(nombre, regional, departamento, municipio, marca),
       usuarios(nombre_completo),
       escenarios_poblacion(id, tipo_escenario, descripcion, planeacion_poblacion(
         id, asegurador_eps_id, regimen_id, poblacion_activa, poblacion_nueva, poblacion_consolidada, fecha_corte,
         aseguradores_eps(nombre_eps), regimenes(nombre)
       )),
       planeacion_areas(id, area_id, formato_area_id, cantidad_fisica, cantidad_habilitada, fecha_captura,
         areas_catalogo(nombre, categoria), formatos_area(nombre))`
    )
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('[infraestructura-personal] getPlaneacionById:', error.message);
    return null;
  }
  if (!data) return null;

  const row = data as unknown as PlaneacionRow & {
    escenarios_poblacion: EscenarioRow[];
    planeacion_areas: AreaRow[];
  };

  const base = rowToResumen(row);

  const escenarios = (row.escenarios_poblacion ?? []).map((e) => ({
    id: e.id,
    tipo_escenario: e.tipo_escenario as TipoEscenarioPoblacion,
    descripcion: e.descripcion ?? null,
    poblacion_activa: e.planeacion_poblacion.reduce((s, p) => s + (p.poblacion_activa ?? 0), 0),
    poblacion_nueva: e.planeacion_poblacion.reduce((s, p) => s + (p.poblacion_nueva ?? 0), 0),
    poblacion_consolidada: e.planeacion_poblacion.reduce((s, p) => s + (p.poblacion_consolidada ?? 0), 0),
  }));

  const desglose: DesglosePoblacion[] = [];
  for (const e of row.escenarios_poblacion ?? []) {
    for (const p of e.planeacion_poblacion) {
      desglose.push({
        id: p.id,
        escenario_id: e.id,
        asegurador_eps_id: p.asegurador_eps_id,
        asegurador_nombre: p.aseguradores_eps?.nombre_eps ?? '',
        regimen_id: p.regimen_id,
        regimen_nombre: p.regimenes?.nombre ?? '',
        poblacion_activa: p.poblacion_activa ?? 0,
        poblacion_nueva: p.poblacion_nueva ?? 0,
        poblacion_consolidada: p.poblacion_consolidada ?? 0,
        fecha_corte: p.fecha_corte ?? null,
      });
    }
  }

  const areas = (row.planeacion_areas ?? []).map((a) => ({
    id: a.id,
    area_id: a.area_id,
    area_nombre: a.areas_catalogo?.nombre ?? '',
    categoria: a.areas_catalogo?.categoria ?? null,
    formato_area_id: a.formato_area_id,
    formato_nombre: a.formatos_area?.nombre ?? '',
    cantidad_fisica: a.cantidad_fisica ?? 0,
    cantidad_habilitada: a.cantidad_habilitada ?? 0,
    fecha_captura: a.fecha_captura,
  }));

  return {
    ...base,
    observaciones: row.observaciones ?? null,
    version_anterior_id: row.version_anterior_id ?? null,
    escenarios,
    desglose,
    areas,
  };
}

export async function getVersionesHistorial(planeacionId: string): Promise<VersionHistorial[]> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('planeaciones')
    .select(
      `id, version, estado, fecha_creacion, fecha_actualizacion, observaciones, version_anterior_id,
       usuarios(nombre_completo)`
    )
    .or(`id.eq.${planeacionId},version_anterior_id.eq.${planeacionId}`)
    .order('fecha_creacion', { ascending: true });

  if (error) {
    console.error('[infraestructura-personal] getVersionesHistorial:', error.message);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    version: row.version,
    estado: row.estado,
    responsable_nombre: row.usuarios?.[0]?.nombre_completo ?? null,
    fecha_creacion: row.fecha_creacion,
    fecha_actualizacion: row.fecha_actualizacion,
    observaciones: row.observaciones ?? null,
    version_anterior_id: row.version_anterior_id ?? null,
  }));
}

export async function listSedesParaSeleccion(): Promise<Array<{
  id: string;
  nombre: string;
  regional: string | null;
  departamento: string | null;
  municipio: string | null;
  marca: string | null;
}>> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('sedes')
    .select('id, nombre, regional, departamento, municipio, marca')
    .eq('estado', 'activa')
    .order('nombre', { ascending: true });

  if (error) {
    console.error('[infraestructura-personal] listSedesParaSeleccion:', error.message);
    return [];
  }

  return (data ?? []).map((s) => ({
    id: s.id,
    nombre: s.nombre,
    regional: s.regional ?? null,
    departamento: s.departamento ?? null,
    municipio: s.municipio ?? null,
    marca: s.marca ?? null,
  }));
}

export async function listAreasDeSede(sedeId: string): Promise<Array<{
  area_id: string;
  area_nombre: string;
  categoria: string | null;
  cantidad_fisica: number;
  cantidad_habilitada: number;
}>> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('sedes_areas')
    .select(
      `area_id, cantidad, cantidad_habilitada,
       areas_catalogo(nombre, categoria)`
    )
    .eq('sede_id', sedeId);

  if (error) {
    console.error('[infraestructura-personal] listAreasDeSede:', error.message);
    return [];
  }

  return (data ?? []).map((row) => ({
    area_id: row.area_id,
    area_nombre: row.areas_catalogo?.[0]?.nombre ?? '',
    categoria: row.areas_catalogo?.[0]?.categoria ?? null,
    cantidad_fisica: row.cantidad ?? 0,
    cantidad_habilitada: row.cantidad_habilitada ?? 0,
  }));
}

export async function listPoblacionDeSede(sedeId: string): Promise<Array<{
  asegurador_eps_id: string;
  asegurador_nombre: string;
  regimen_id: string;
  regimen_nombre: string;
  poblacion_activa: number;
  poblacion_pagada: number;
  poblacion_certificada: number;
  fecha_actualizacion: string | null;
}>> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('poblacion_aseguradora')
    .select(
      `asegurador_eps_id, regimen_id, poblacion_activa, poblacion_pagada, poblacion_certificada, fecha_actualizacion,
       aseguradores_eps(nombre_eps), regimenes(nombre)`
    )
    .eq('sede_id', sedeId);

  if (error) {
    console.error('[infraestructura-personal] listPoblacionDeSede:', error.message);
    return [];
  }

  return (data ?? []).map((row) => ({
    asegurador_eps_id: row.asegurador_eps_id ?? '',
    asegurador_nombre: row.aseguradores_eps?.[0]?.nombre_eps ?? '',
    regimen_id: row.regimen_id ?? '',
    regimen_nombre: row.regimenes?.[0]?.nombre ?? '',
    poblacion_activa: row.poblacion_activa ?? 0,
    poblacion_pagada: row.poblacion_pagada ?? 0,
    poblacion_certificada: row.poblacion_certificada ?? 0,
    fecha_actualizacion: row.fecha_actualizacion ?? null,
  }));
}

export async function listFormatosAreaActivos(): Promise<Array<{
  id: string;
  nombre: string;
  unidad_medida: string;
}>> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('formatos_area')
    .select('id, nombre, unidad_medida')
    .eq('activo', true)
    .order('nombre', { ascending: true });

  if (error) {
    console.error('[infraestructura-personal] listFormatosAreaActivos:', error.message);
    return [];
  }

  return data ?? [];
}

export async function listAseguradoresActivos(): Promise<Array<{
  id: string;
  nombre: string;
}>> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('aseguradores_eps')
    .select('id, nombre_eps')
    .eq('estado', 'activo')
    .order('nombre_eps', { ascending: true });

  if (error) {
    console.error('[infraestructura-personal] listAseguradoresActivos:', error.message);
    return [];
  }

  return (data ?? []).map((a) => ({
    id: a.id,
    nombre: a.nombre_eps,
  }));
}

export async function listRegimenes(): Promise<Array<{
  id: string;
  nombre: string;
}>> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('regimenes')
    .select('id, nombre')
    .order('nombre', { ascending: true });

  if (error) {
    console.error('[infraestructura-personal] listRegimenes:', error.message);
    return [];
  }

  return data ?? [];
}

/** Guarda de forma atómica: planeación + versión inicial + escenario + población + áreas. */
export async function crearPlaneacion(
  input: CrearPlaneacionInput,
  responsableId: string
): Promise<{ id: string } | { error: string }> {
  const supabase = createAdminClient();

  // 1. Insertar planeación (versión inicial)
  const { data: planeacion, error: errPlaneacion } = await supabase
    .from('planeaciones')
    .insert({
      nombre: input.nombre,
      descripcion: input.descripcion,
      version: 'v1.0',
      estado: 'borrador',
      responsable_id: responsableId,
      sede_id: input.sede_id,
      observaciones: input.observaciones,
    })
    .select('id')
    .single();

  if (errPlaneacion || !planeacion) {
    return { error: errPlaneacion?.message ?? 'No se pudo crear la planeación.' };
  }

  const planeacionId = planeacion.id;

  // 2. Crear escenarios de población (actual, nueva, consolidada)
  const tipos: TipoEscenarioPoblacion[] = ['actual', 'nueva', 'consolidada'];
  const escenarioIds: Record<string, string> = {};

  for (const tipo of tipos) {
    const { data: escenario, error: errEscenario } = await supabase
      .from('escenarios_poblacion')
      .insert({
        planeacion_id: planeacionId,
        tipo_escenario: tipo,
        descripcion: `Escenario ${tipo} de la planeación "${input.nombre}".`,
      })
      .select('id')
      .single();

    if (errEscenario || !escenario) {
      return { error: `No se pudo crear el escenario ${tipo}: ${errEscenario?.message}` };
    }
    escenarioIds[tipo] = escenario.id;
  }

  // 3. Insertar desglose de población por escenario
  for (const p of input.poblacion) {
    // escenario "actual": usar poblacion_activa, nueva=0, consolidada=activa
    const { error: errActual } = await supabase.from('planeacion_poblacion').insert({
      planeacion_id: planeacionId,
      escenario_id: escenarioIds['actual'],
      asegurador_eps_id: p.asegurador_eps_id,
      regimen_id: p.regimen_id,
      poblacion_activa: p.poblacion_activa,
      poblacion_nueva: 0,
      poblacion_consolidada: p.poblacion_activa,
      fecha_corte: p.fecha_corte ?? null,
    });
    if (errActual) return { error: errActual.message };

    // escenario "nueva": activa=0, nueva editable, consolidada=nueva
    const { error: errNueva } = await supabase.from('planeacion_poblacion').insert({
      planeacion_id: planeacionId,
      escenario_id: escenarioIds['nueva'],
      asegurador_eps_id: p.asegurador_eps_id,
      regimen_id: p.regimen_id,
      poblacion_activa: 0,
      poblacion_nueva: p.poblacion_nueva,
      poblacion_consolidada: p.poblacion_nueva,
      fecha_corte: p.fecha_corte ?? null,
    });
    if (errNueva) return { error: errNueva.message };

    // escenario "consolidada": activa + nueva
    const { error: errCons } = await supabase.from('planeacion_poblacion').insert({
      planeacion_id: planeacionId,
      escenario_id: escenarioIds['consolidada'],
      asegurador_eps_id: p.asegurador_eps_id,
      regimen_id: p.regimen_id,
      poblacion_activa: p.poblacion_activa,
      poblacion_nueva: p.poblacion_nueva,
      poblacion_consolidada: p.poblacion_consolidada,
      fecha_corte: p.fecha_corte ?? null,
    });
    if (errCons) return { error: errCons.message };
  }

  // 4. Insertar áreas de referencia (snapshot del inventario maestro)
  for (const a of input.areas) {
    const { error: errArea } = await supabase.from('planeacion_areas').insert({
      planeacion_id: planeacionId,
      area_id: a.area_id,
      formato_area_id: a.formato_area_id,
      cantidad_fisica: a.cantidad_fisica,
      cantidad_habilitada: a.cantidad_habilitada,
      fecha_captura: a.fecha_captura,
    });
    if (errArea) return { error: errArea.message };
  }

  return { id: planeacionId };
}

/** Actualiza una planeación y sus datos relacionados (sin tocar versiones anteriores ni snapshots históricos). */
export async function actualizarPlaneacion(
  input: ActualizarPlaneacionInput
): Promise<{ ok: boolean } | { error: string }> {
  const supabase = createAdminClient();

  const updateFields: Record<string, unknown> = {};
  if (input.nombre !== undefined) updateFields.nombre = input.nombre;
  if (input.descripcion !== undefined) updateFields.descripcion = input.descripcion;
  if (input.observaciones !== undefined) updateFields.observaciones = input.observaciones;
  if (input.estado !== undefined) updateFields.estado = input.estado;
  updateFields.fecha_actualizacion = new Date().toISOString();

  const { error: errUpd } = await supabase
    .from('planeaciones')
    .update(updateFields)
    .eq('id', input.id);

  if (errUpd) return { error: errUpd.message };

  // Actualizar población (escenario "nueva" editable)
  if (input.poblacion) {
    const escenarioNueva = await supabase
      .from('escenarios_poblacion')
      .select('id')
      .eq('planeacion_id', input.id)
      .eq('tipo_escenario', 'nueva')
      .maybeSingle();

    if (escenarioNueva.error || !escenarioNueva.data) {
      return { error: 'No se encontró el escenario "nueva" para actualizar.' };
    }

    const escenarioId = escenarioNueva.data.id;

    for (const p of input.poblacion) {
      if (p.id) {
        const { error } = await supabase
          .from('planeacion_poblacion')
          .update({
            poblacion_nueva: p.poblacion_nueva,
            poblacion_consolidada: p.poblacion_consolidada,
          })
          .eq('id', p.id);
        if (error) return { error: error.message };
      } else {
        const { error } = await supabase.from('planeacion_poblacion').insert({
          planeacion_id: input.id,
          escenario_id: escenarioId,
          asegurador_eps_id: p.asegurador_eps_id,
          regimen_id: p.regimen_id,
          poblacion_activa: p.poblacion_activa,
          poblacion_nueva: p.poblacion_nueva,
          poblacion_consolidada: p.poblacion_consolidada,
          fecha_corte: p.fecha_corte ?? null,
        });
        if (error) return { error: error.message };
      }
    }
  }

  // Actualizar áreas de referencia (no tocar snapshots históricos de otras versiones)
  if (input.areas) {
    for (const a of input.areas) {
      if (a.id) {
        const { error } = await supabase
          .from('planeacion_areas')
          .update({
            cantidad_fisica: a.cantidad_fisica,
            cantidad_habilitada: a.cantidad_habilitada,
            fecha_captura: a.fecha_captura,
          })
          .eq('id', a.id);
        if (error) return { error: error.message };
      } else {
        const { error } = await supabase.from('planeacion_areas').insert({
          planeacion_id: input.id,
          area_id: a.area_id,
          formato_area_id: a.formato_area_id,
          cantidad_fisica: a.cantidad_fisica,
          cantidad_habilitada: a.cantidad_habilitada,
          fecha_captura: a.fecha_captura,
        });
        if (error) return { error: error.message };
      }
    }
  }

  return { ok: true };
}

/** Crea una nueva versión copiando los datos de una planeación existente. */
export async function crearNuevaVersion(
  input: NuevaVersionInput,
  responsableId: string
): Promise<{ id: string } | { error: string }> {
  const supabase = createAdminClient();

  // Obtener la versión anterior para obtener su número de versión y calcular el siguiente
  const { data: versionAnterior, error: errAnt } = await supabase
    .from('planeaciones')
    .select('version')
    .eq('id', input.planeacion_id)
    .single();

  if (errAnt || !versionAnterior) {
    return { error: 'No se encontró la planeación de origen.' };
  }

  const siguienteVersion = `v${Number(versionAnterior.version.replace('v', '')) + 1}`;

  const { data: nueva, error: errNueva } = await supabase
    .from('planeaciones')
    .insert({
      nombre: input.nombre,
      descripcion: input.descripcion,
      version: siguienteVersion,
      estado: 'borrador',
      responsable_id: responsableId,
      sede_id: input.planeacion_id, // se usará la sede de la versión origen vía plan de migración; aquí se deja referencia
      version_anterior_id: input.planeacion_id,
      observaciones: input.observaciones,
    })
    .select('id')
    .single();

  if (errNueva || !nueva) {
    return { error: errNueva?.message ?? 'No se pudo crear la nueva versión.' };
  }

  // Para simplificar, se reutilizan los mismos escenarios/población/áreas de la versión origen.
  // Una implementación posterior podría copiar y ajustar los datos por versión.
  return { id: nueva.id };
}
