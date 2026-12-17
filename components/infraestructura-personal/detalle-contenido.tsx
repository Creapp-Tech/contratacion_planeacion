"use server";

import { obtenerPlaneacionAction, obtenerHistorialAction } from "@/lib/infraestructura-personal/actions";
import type { VersionHistorial } from "@/lib/infraestructura-personal/planeacion-types";
import { RefreshCwIcon } from "lucide-react";

export async function DetalleContenido({ id }: { id: string }) {
  const [planeacion, historial] = await Promise.all([
    obtenerPlaneacionAction(id),
    obtenerHistorialAction(id),
  ]);

  if (!planeacion) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        No se encontró la planeación solicitada.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border bg-card p-4">
        <h2 className="text-lg font-semibold mb-3">Información general</h2>
        <dl className="grid gap-2 sm:grid-cols-2 text-sm">
          <dt className="font-medium text-muted-foreground">Nombre</dt>
          <dd className="font-medium">{planeacion.nombre}</dd>
          <dt className="font-medium text-muted-foreground">Sede</dt>
          <dd>{planeacion.sede_nombre}</dd>
          <dt className="font-medium text-muted-foreground">Regional</dt>
          <dd>{planeacion.regional ?? "—"}</dd>
          <dt className="font-medium text-muted-foreground">Departamento</dt>
          <dd>{planeacion.departamento ?? "—"}</dd>
          <dt className="font-medium text-muted-foreground">Municipio</dt>
          <dd>{planeacion.municipio ?? "—"}</dd>
          <dt className="font-medium text-muted-foreground">Marca</dt>
          <dd>{planeacion.marca ?? "—"}</dd>
          <dt className="font-medium text-muted-foreground">Estado</dt>
          <dd className="font-medium capitalize">{planeacion.estado}</dd>
          <dt className="font-medium text-muted-foreground">Versión</dt>
          <dd>{planeacion.version}</dd>
          <dt className="font-medium text-muted-foreground">Responsable</dt>
          <dd>{planeacion.responsable_nombre ?? "—"}</dd>
          <dt className="font-medium text-muted-foreground">Fecha creación</dt>
          <dd>{new Date(planeacion.fecha_creacion).toLocaleDateString("es-CO")}</dd>
          <dt className="font-medium text-muted-foreground">Última actualización</dt>
          <dd>{new Date(planeacion.fecha_actualizacion).toLocaleDateString("es-CO")}</dd>
          {planeacion.descripcion && (
            <>
              <dt className="font-medium text-muted-foreground">Descripción</dt>
              <dd>{planeacion.descripcion}</dd>
            </>
          )}
          {planeacion.observaciones && (
            <>
              <dt className="font-medium text-muted-foreground">Observaciones</dt>
              <dd>{planeacion.observaciones}</dd>
            </>
          )}
        </dl>
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="text-lg font-semibold mb-3">Población</h2>
        <div className="grid gap-4 sm:grid-cols-3 text-sm mb-4">
          <div className="p-3 rounded border bg-muted/50">
            <div className="text-xs text-muted-foreground">Población actual</div>
            <div className="text-lg font-mono font-medium">
              {planeacion.poblacion_actual.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded border bg-muted/50">
            <div className="text-xs text-muted-foreground">Población nueva</div>
            <div className="text-lg font-mono font-medium text-blue-600">
              {planeacion.poblacion_nueva.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded border bg-emerald-50">
            <div className="text-xs text-emerald-700">Población consolidada</div>
            <div className="text-lg font-mono font-medium text-emerald-700">
              {planeacion.poblacion_consolidada.toLocaleString()}
            </div>
          </div>
        </div>

        <h3 className="text-sm font-semibold mb-2">Desglose por asegurador y régimen</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left text-muted-foreground">Asegurador</th>
                <th className="text-left text-muted-foreground">Régimen</th>
                <th className="text-right text-muted-foreground">Actual</th>
                <th className="text-right text-muted-foreground">Nueva</th>
                <th className="text-right text-muted-foreground">Consolidada</th>
              </tr>
            </thead>
            <tbody>
              {planeacion.desglose.length > 0 ? (
                planeacion.desglose.map((p) => (
                  <tr key={p.id} className="border-b">
                    <td className="p-2">{p.asegurador_nombre}</td>
                    <td className="p-2">{p.regimen_nombre}</td>
                    <td className="p-2 text-right">{p.poblacion_activa.toLocaleString()}</td>
                    <td className="p-2 text-right">{p.poblacion_nueva.toLocaleString()}</td>
                    <td className="p-2 text-right font-medium">
                      {p.poblacion_consolidada.toLocaleString()}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-muted-foreground">
                    Sin desglose de población registrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="text-lg font-semibold mb-3">Infraestructura de referencia</h2>
        <p className="text-sm text-muted-foreground mb-3">
          Valores capturados como snapshot del inventario maestro de la sede al
          crear la planeación. No se modifican los datos maestros.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left text-muted-foreground">Área</th>
                <th className="text-left text-muted-foreground">Categoría</th>
                <th className="text-left text-muted-foreground">Formato</th>
                <th className="text-right text-muted-foreground">Cantidad física</th>
                <th className="text-right text-muted-foreground">Habilitada</th>
                <th className="text-left text-muted-foreground">Fecha captura</th>
              </tr>
            </thead>
            <tbody>
              {planeacion.areas.length > 0 ? (
                planeacion.areas.map((a) => (
                  <tr key={a.id} className="border-b">
                    <td className="p-2">{a.area_nombre}</td>
                    <td className="p-2">{a.categoria ?? "—"}</td>
                    <td className="p-2">{a.formato_nombre}</td>
                    <td className="p-2 text-right">{a.cantidad_fisica.toLocaleString()}</td>
                    <td className="p-2 text-right">{a.cantidad_habilitada.toLocaleString()}</td>
                    <td className="p-2">
                      {new Date(a.fecha_captura).toLocaleDateString("es-CO")}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-muted-foreground">
                    Sin áreas registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <RefreshCwIcon className="size-4" /> Historial de versiones
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left text-muted-foreground">Versión</th>
                <th className="text-left text-muted-foreground">Estado</th>
                <th className="text-left text-muted-foreground">Responsable</th>
                <th className="text-left text-muted-foreground">Creación</th>
                <th className="text-left text-muted-foreground">Actualización</th>
                <th className="text-left text-muted-foreground">Versión previa</th>
              </tr>
            </thead>
            <tbody>
              {(historial as VersionHistorial[]).length > 0 ? (
                (historial as VersionHistorial[]).map((v) => (
                  <tr key={v.id} className="border-b">
                    <td className="p-2 font-medium">{v.version}</td>
                    <td className="p-2 capitalize">{v.estado}</td>
                    <td className="p-2">{v.responsable_nombre ?? "—"}</td>
                    <td className="p-2">
                      {new Date(v.fecha_creacion).toLocaleDateString("es-CO")}
                    </td>
                    <td className="p-2">
                      {new Date(v.fecha_actualizacion).toLocaleDateString("es-CO")}
                    </td>
                    <td className="p-2 text-muted-foreground text-xs">
                      {v.version_anterior_id ?? "—"}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-muted-foreground">
                    Sin historial de versiones.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
