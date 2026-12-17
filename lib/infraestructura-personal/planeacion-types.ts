export type EstadoPlaneacion =
  | 'borrador'
  | 'en_revision'
  | 'aprobada'
  | 'cerrada'
  | 'anulada';

export type TipoEscenarioPoblacion = 'actual' | 'nueva' | 'consolidada';

export interface PlaneacionResumen {
  id: string;
  sede_id: string;
  sede_nombre: string;
  regional: string | null;
  departamento: string | null;
  municipio: string | null;
  marca: string | null;
  nombre: string;
  descripcion: string | null;
  version: string;
  estado: EstadoPlaneacion;
  responsable_id: string | null;
  responsable_nombre: string | null;
  fecha_creacion: string;
  fecha_actualizacion: string;
  poblacion_actual: number;
  poblacion_nueva: number;
  poblacion_consolidada: number;
  num_areas: number;
}

export interface PlaneacionDetalle extends PlaneacionResumen {
  observaciones: string | null;
  version_anterior_id: string | null;
  escenarios: EscenarioPoblacionResumen[];
  desglose: DesglosePoblacion[];
  areas: PlaneacionAreaResumen[];
}

export interface EscenarioPoblacionResumen {
  id: string;
  tipo_escenario: TipoEscenarioPoblacion;
  descripcion: string | null;
  poblacion_activa: number;
  poblacion_nueva: number;
  poblacion_consolidada: number;
}

export interface DesglosePoblacion {
  id: string;
  escenario_id: string;
  asegurador_eps_id: string;
  asegurador_nombre: string;
  regimen_id: string;
  regimen_nombre: string;
  poblacion_activa: number;
  poblacion_nueva: number;
  poblacion_consolidada: number;
  fecha_corte: string | null;
}

export interface PlaneacionAreaResumen {
  id: string;
  area_id: string;
  area_nombre: string;
  categoria: string | null;
  formato_area_id: string;
  formato_nombre: string;
  cantidad_fisica: number;
  cantidad_habilitada: number;
  fecha_captura: string;
}

export interface VersionHistorial {
  id: string;
  version: string;
  estado: EstadoPlaneacion;
  responsable_nombre: string | null;
  fecha_creacion: string;
  fecha_actualizacion: string;
  observaciones: string | null;
  version_anterior_id: string | null;
}

export interface CrearPlaneacionInput {
  nombre: string;
  descripcion: string | null;
  sede_id: string;
  observaciones: string | null;
  poblacion: Array<{
    asegurador_eps_id: string;
    regimen_id: string;
    poblacion_activa: number;
    poblacion_nueva: number;
    poblacion_consolidada: number;
    fecha_corte: string | null;
  }>;
  areas: Array<{
    area_id: string;
    formato_area_id: string;
    cantidad_fisica: number;
    cantidad_habilitada: number;
    fecha_captura: string;
  }>;
}

export interface ActualizarPlaneacionInput {
  id: string;
  nombre?: string;
  descripcion?: string | null;
  observaciones?: string | null;
  estado?: EstadoPlaneacion;
  poblacion?: Array<{
    id?: string;
    escenario_id?: string;
    asegurador_eps_id: string;
    regimen_id: string;
    poblacion_activa: number;
    poblacion_nueva: number;
    poblacion_consolidada: number;
    fecha_corte: string | null;
  }>;
  areas?: Array<{
    id?: string;
    area_id: string;
    formato_area_id: string;
    cantidad_fisica: number;
    cantidad_habilitada: number;
    fecha_captura: string;
  }>;
}

export interface NuevaVersionInput {
  planeacion_id: string;
  nombre: string;
  descripcion: string | null;
  observaciones: string | null;
  poblacion: Array<{
    asegurador_eps_id: string;
    regimen_id: string;
    poblacion_activa: number;
    poblacion_nueva: number;
    poblacion_consolidada: number;
    fecha_corte: string | null;
  }>;
  areas: Array<{
    area_id: string;
    formato_area_id: string;
    cantidad_fisica: number;
    cantidad_habilitada: number;
    fecha_captura: string;
  }>;
}

export interface ListadoFiltros {
  q?: string;
  regional?: string;
  sede?: string;
  estado?: EstadoPlaneacion;
  responsable?: string;
}
