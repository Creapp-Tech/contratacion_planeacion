import { listarPlaneacionesAction } from "@/lib/infraestructura-personal/actions";
import { getCurrentUsuario } from "@/lib/auth/session";
import { puedeEditarPlaneacion } from "@/lib/constants/roles";
import type { EstadoPlaneacion } from "@/lib/infraestructura-personal/planeacion-types";
import { InfraestructuraPersonalFiltros } from "./infraestructura-personal-filtros";
import { InfraestructuraPersonalTabla } from "./infraestructura-personal-tabla";

type OpcionesFiltros = {
  aseguradores: string[];
  regímenes: string[];
  regionales: string[];
  zonales: string[];
  sedes: string[];
  estados: string[];
};

const OPCIONES_VACIAS: OpcionesFiltros = {
  aseguradores: [],
  regímenes: [],
  regionales: [],
  zonales: [],
  sedes: [],
  estados: ["borrador", "en_revision", "aprobada", "cerrada", "anulada"],
};

type Params = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function pick(value: string | string[] | undefined) {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export async function InfraestructuraPersonalContenido({
  searchParams,
}: Params) {
  const usuario = await getCurrentUsuario();
  const params = await searchParams;

  const puedeEditar = Boolean(usuario && puedeEditarPlaneacion(usuario.rol));

  const filtros = {
    q: pick(params.q),
    asegurador: pick(params.asegurador),
    regimen: pick(params.regimen),
    regional: pick(params.regional),
    zonal: pick(params.zonal),
    estado: pick(params.estado) as EstadoPlaneacion | undefined,
    sede: pick(params.sede),
  };

  // Consulta real a Supabase (reemplaza el mock PLANEACIONES_EJEMPLO).
  let filas = await listarPlaneacionesAction(filtros);

  if (filtros.q) {
    const q = filtros.q.toLowerCase();
    filas = filas.filter((f) =>
      f.sede_nombre.toLowerCase().includes(q) ||
      f.nombre.toLowerCase().includes(q) ||
      (f.responsable_nombre ?? "").toLowerCase().includes(q)
    );
  }
  if (filtros.asegurador) {
    // El listado no trae asegurador; se deja sin filtrar por este campo hasta que el resumen lo incluya.
  }
  if (filtros.regimen) {
    // Igual que asegurador: sin desglose en el listado resumido.
  }
  if (filtros.regional) {
    filas = filas.filter((f) => f.regional === filtros.regional);
  }
  if (filtros.sede) {
    filas = filas.filter((f) => f.sede_id === filtros.sede);
  }
  if (filtros.estado) {
    filas = filas.filter((f) => f.estado === filtros.estado);
  }

  const opciones: OpcionesFiltros = {
    aseguradores: [],
    regímenes: [],
    regionales: [...new Set(filas.map((f) => f.regional).filter(Boolean))].map(String).sort(),
    zonales: [],
    sedes: [...new Set(filas.map((f) => f.sede_nombre))].sort(),
    estados: OPCIONES_VACIAS.estados,
  };

  return (
    <div className="flex flex-col gap-4">
      <InfraestructuraPersonalFiltros
        opciones={opciones}
        filtros={filtros as Record<string, string | string[] | undefined>}
        opcionesError={false}
      />
      <div className="flex items-center justify-between gap-4">
        <div className="text-sm text-muted-foreground">
          {filas.length} planeación{filas.length !== 1 ? "es" : ""} encontrada{
            filas.length === 0 ? "." : ""
          }
        </div>
      </div>
      <InfraestructuraPersonalTabla
        filas={filas}
        puedeEditar={puedeEditar}
      />
    </div>
  );
}
