"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { Loader2Icon, SaveIcon } from "lucide-react";

import { crearPlaneacionAction, obtenerOpcionesSedeAction } from "@/lib/infraestructura-personal/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { CrearPlaneacionInput } from "@/lib/infraestructura-personal/planeacion-types";

export type SedeOpcion = {
  id: string;
  nombre: string;
  regional: string | null;
  departamento: string | null;
  municipio: string | null;
  marca: string | null;
};

export type PoblacionSede = {
  asegurador_eps_id: string;
  asegurador_nombre: string;
  regimen_id: string;
  regimen_nombre: string;
  poblacion_activa: number;
  poblacion_pagada: number;
  poblacion_certificada: number;
  fecha_actualizacion: string | null;
};

export type AreaSede = {
  area_id: string;
  area_nombre: string;
  categoria: string | null;
  cantidad_fisica: number;
  cantidad_habilitada: number;
};

export type FormatoOpcion = {
  id: string;
  nombre: string;
  unidad_medida: string;
};

export const formSchema = z.object({
  nombre: z.string().min(1, "El nombre es obligatorio."),
  descripcion: z.string().optional(),
  sede_id: z.string().min(1, "Selecciona una sede."),
  observaciones: z.string().optional(),
  poblacion: z.array(
    z.object({
      asegurador_eps_id: z.string().min(1),
      regimen_id: z.string().min(1),
      poblacion_activa: z.number().min(0, "No permite negativos."),
      poblacion_nueva: z.number().min(0, "No permite negativos."),
      poblacion_consolidada: z.number().min(0),
      fecha_corte: z.string().optional(),
    })
  ),
  areas: z.array(
    z.object({
      area_id: z.string().min(1),
      formato_area_id: z.string().min(1),
      cantidad_fisica: z.number().min(1, "Debe ser al menos 1."),
      cantidad_habilitada: z.number().min(0),
      fecha_captura: z.string(),
    })
  ),
});

type FormValues = z.infer<typeof formSchema>;

type FormularioCreacionPlaneacionProps = {
  sedes: SedeOpcion[];
  formatos: FormatoOpcion[];
  sedeSeleccionadaId?: string | null;
};

export function FormularioCreacionPlaneacion({
  sedes,
  formatos,
  sedeSeleccionadaId,
}: FormularioCreacionPlaneacionProps) {
  const router = useRouter();
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [mensajeGuardado, setMensajeGuardado] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const sedeInicial = sedeSeleccionadaId
    ? sedes.find((s) => s.id === sedeSeleccionadaId) ?? null
    : null;

  const [sedeActiva, setSedeActiva] = useState<SedeOpcion | null>(
    sedeInicial ?? null
  );
  const [poblacionSede, setPoblacionSede] = useState<PoblacionSede[]>([]);
  const [areasSede, setAreasSede] = useState<AreaSede[]>([]);

  const cargarDatosSede = async (sedeId: string) => {
    try {
      const resultado = await obtenerOpcionesSedeAction(sedeId);
      setPoblacionSede(
        (resultado.poblacion ?? []).map((p) => ({
          asegurador_eps_id: p.asegurador_eps_id,
          asegurador_nombre: p.asegurador_nombre,
          regimen_id: p.regimen_id,
          regimen_nombre: p.regimen_nombre,
          poblacion_activa: p.poblacion_activa,
          poblacion_pagada: p.poblacion_pagada,
          poblacion_certificada: p.poblacion_certificada,
          fecha_actualizacion: p.fecha_actualizacion ?? null,
        }))
      );
      setAreasSede(
        (resultado.areas ?? []).map((a) => ({
          area_id: a.area_id,
          area_nombre: a.area_nombre,
          categoria: a.categoria ?? null,
          cantidad_fisica: a.cantidad_fisica,
          cantidad_habilitada: a.cantidad_habilitada,
        }))
      );
    } catch (error) {
      setErrorGuardado(
        error instanceof Error
          ? error.message
          : "No se pudieron cargar los datos de la sede."
      );
    }
  };

  const formatoPorDefecto = formatos.length > 0 ? formatos[0].id : "";

  const valoresIniciales: FormValues = {
    nombre: "",
    descripcion: "",
    sede_id: sedeActiva?.id ?? "",
    observaciones: "",
    poblacion: poblacionSede.map((p) => ({
      asegurador_eps_id: p.asegurador_eps_id,
      regimen_id: p.regimen_id,
      poblacion_activa: p.poblacion_activa,
      poblacion_nueva: 0,
      poblacion_consolidada: p.poblacion_activa,
      fecha_corte: p.fecha_actualizacion ?? "",
    })),
    areas: areasSede.map((a) => ({
      area_id: a.area_id,
      formato_area_id: formatoPorDefecto,
      cantidad_fisica: a.cantidad_fisica,
      cantidad_habilitada: a.cantidad_habilitada,
      fecha_captura: new Date().toISOString(),
    })),
  };

  const form = useForm<FormValues>({
    defaultValues: valoresIniciales,
    mode: "onChange",
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    getValues,
  } = form;

  const poblacionActualTotal = getValues("poblacion").reduce(
    (acc, p) => acc + p.poblacion_activa,
    0
  );
  const poblacionNuevaTotal = getValues("poblacion").reduce(
    (acc, p) => acc + p.poblacion_nueva,
    0
  );
  const poblacionConsolidadaTotal = getValues("poblacion").reduce(
    (acc, p) => acc + p.poblacion_consolidada,
    0
  );

  const onCambiarPoblacionNueva = (index: number, valor: number) => {
    const poblacion = [...getValues("poblacion")];
    poblacion[index].poblacion_nueva = Math.max(0, valor);
    poblacion[index].poblacion_consolidada =
      poblacion[index].poblacion_activa + poblacion[index].poblacion_nueva;
    setValue("poblacion", poblacion);
  };

  async function onSubmit(values: FormValues) {
    setErrorGuardado(null);
    setMensajeGuardado(null);

    const poblacionValida = values.poblacion.every(
      (p) => p.poblacion_consolidada === p.poblacion_activa + p.poblacion_nueva
    );
    if (!poblacionValida) {
      setErrorGuardado(
        "La población consolidada debe ser igual a la suma de la actual y la nueva en cada asegurador/régimen."
      );
      return;
    }

    const claves = values.poblacion.map(
      (p) => `${p.asegurador_eps_id}|${p.regimen_id}`
    );
    if (new Set(claves).size !== claves.length) {
      setErrorGuardado(
        "No se permiten combinaciones duplicadas de asegurador y régimen."
      );
      return;
    }

    const areasValidas = values.areas.every(
      (a) => a.cantidad_habilitada <= a.cantidad_fisica && a.cantidad_fisica >= 1
    );
    if (!areasValidas) {
      setErrorGuardado(
        "La cantidad habilitada no puede superar la cantidad física, y la física debe ser ≥ 1."
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload: CrearPlaneacionInput = {
        nombre: values.nombre,
        descripcion: values.descripcion || null,
        sede_id: values.sede_id,
        observaciones: values.observaciones || null,
        poblacion: values.poblacion.map((p) => ({
          asegurador_eps_id: p.asegurador_eps_id,
          regimen_id: p.regimen_id,
          poblacion_activa: p.poblacion_activa,
          poblacion_nueva: p.poblacion_nueva,
          poblacion_consolidada: p.poblacion_consolidada,
          fecha_corte: p.fecha_corte || null,
        })),
        areas: values.areas.map((a) => ({
          area_id: a.area_id,
          formato_area_id: a.formato_area_id,
          cantidad_fisica: a.cantidad_fisica,
          cantidad_habilitada: a.cantidad_habilitada,
          fecha_captura: a.fecha_captura,
        })),
      };

      const resultado = await crearPlaneacionAction(payload);
      if ("error" in resultado) {
        setErrorGuardado(resultado.error);
      } else {
        setMensajeGuardado("Planeación guardada correctamente.");
        setSubmitting(false);
        router.push(`/dashboard/infraestructura-personal/${resultado.id}`);
      }
    } catch (error) {
      setErrorGuardado(
        error instanceof Error ? error.message : "Error al guardar la planeación."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      {errorGuardado ? (
        <Alert variant="destructive">
          <AlertDescription>{errorGuardado}</AlertDescription>
        </Alert>
      ) : null}

      {/* Sección A. Información general */}
      <Card>
        <CardHeader>
          <CardTitle className="font-heading">A. Información general</CardTitle>
          <CardDescription>
            Nombre de la planeación, sede y descripción.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.nombre}>
            <FieldLabel>Nombre de la planeación</FieldLabel>
            <Input {...register("nombre")} placeholder="Ej. Ampliación sede Centro" />
            <FieldError errors={[errors.nombre]} />
          </Field>

          <Field data-invalid={!!errors.sede_id}>
            <FieldLabel>Sede</FieldLabel>
            <Select
              onValueChange={(value) => {
                setValue("sede_id", value ?? "");
                const s = sedes.find((x) => x.id === (value ?? ""));
                setSedeActiva(s ?? null);
                cargarDatosSede(value ?? "");
              }}
              value={sedeActiva?.id ?? ""}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Selecciona la sede" />
              </SelectTrigger>
              <SelectContent>
                {sedes.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError errors={[errors.sede_id]} />
          </Field>

          <Field>
            <FieldLabel>Regional</FieldLabel>
            <Input
              value={sedeActiva?.regional ?? ""}
              readOnly
              className="bg-muted/50"
            />
            <span className="text-xs text-muted-foreground">
              Dato de referencia de la sede (no editable).
            </span>
          </Field>

          <Field>
            <FieldLabel>Departamento / Municipio</FieldLabel>
            <Input
              value={
                sedeActiva
                  ? `${sedeActiva.departamento ?? ""} / ${
                      sedeActiva.municipio ?? ""
                    }`
                  : ""
              }
              readOnly
              className="bg-muted/50"
            />
            <span className="text-xs text-muted-foreground">
              Dato de referencia de la sede (no editable).
            </span>
          </Field>

          <Field>
            <FieldLabel>Descripción</FieldLabel>
            <Textarea
              {...register("descripcion")}
              placeholder="Objetivo de la planeación..."
              className="min-h-[80px]"
            />
          </Field>

          <Field>
            <FieldLabel>Observaciones</FieldLabel>
            <Textarea
              {...register("observaciones")}
              placeholder="Información adicional..."
              className="min-h-[80px]"
            />
          </Field>
        </CardContent>
      </Card>

      {sedeActiva ? (
        <>
          <Separator />

          {/* Sección B. Población */}
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">B. Población de la sede</CardTitle>
              <CardDescription>
                Población actual (referencia, no editable), población nueva
                (editable) y consolidada (calculada).
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left text-muted-foreground">Asegurador</th>
                    <th className="text-left text-muted-foreground">Régimen</th>
                    <th className="text-right text-muted-foreground">
                      Población actual
                    </th>
                    <th className="text-right text-muted-foreground">
                      Población nueva
                    </th>
                    <th className="text-right text-muted-foreground">
                      Consolidada
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {poblacionSede.length > 0 ? (
                    poblacionSede.map((p, i) => {
                      const valores = getValues("poblacion")[i];
                      return (
                        <tr key={`p-${i}`} className="border-b">
                          <td className="p-2">{p.asegurador_nombre}</td>
                          <td className="p-2">{p.regimen_nombre}</td>
                          <td className="p-2 text-right">
                            {p.poblacion_activa.toLocaleString()}
                          </td>
                          <td className="p-2 text-right">
                            <Input
                              type="number"
                              min={0}
                              value={valores?.poblacion_nueva ?? 0}
                              onChange={(e) =>
                                onCambiarPoblacionNueva(
                                  i,
                                  Number(e.target.value) || 0
                                )
                              }
                              className="w-24 text-right"
                            />
                          </td>
                          <td className="p-2 text-right font-medium">
                            {(valores?.poblacion_consolidada ??
                              p.poblacion_activa).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-muted-foreground">
                        Sin población registrada para esta sede.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <div className="mt-3 flex justify-between text-sm font-medium">
                <div>Total actual:{poblacionActualTotal.toLocaleString()}</div>
                <div>
                  Total nueva:{poblacionNuevaTotal.toLocaleString()}
                </div>
                <div className="font-semibold">
                  Total consolidada:{poblacionConsolidadaTotal.toLocaleString()}
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                La población actual proviene de la fuente maestra y no se
                modifica. La consolidada = actual + nueva.
              </p>
            </CardContent>
          </Card>

          <Separator />

          {/* Sección C. Inventario físico de referencia */}
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">
                C. Inventario físico de referencia
              </CardTitle>
              <CardDescription>
                Áreas de la sede con cantidad física y habilitada (snapshot).
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left text-muted-foreground">Área</th>
                    <th className="text-left text-muted-foreground">Categoría</th>
                    <th className="text-left text-muted-foreground">Formato</th>
                    <th className="text-right text-muted-foreground">
                      Cantidad física
                    </th>
                    <th className="text-right text-muted-foreground">
                      Habilitada
                    </th>
                    <th className="text-left text-muted-foreground">Fecha ref.</th>
                  </tr>
                </thead>
                <tbody>
                  {areasSede.length > 0 ? (
                    areasSede.map((a, i) => {
                      const valores = getValues("areas")[i];
                      return (
                        <tr key={`a-${i}`} className="border-b">
                          <td className="p-2">{a.area_nombre}</td>
                          <td className="p-2">{a.categoria ?? "—"}</td>
                          <td className="p-2">
                            <Select
                              value={
                                valores?.formato_area_id ?? formatoPorDefecto
                              }
                              onValueChange={(val) =>
                                setValue(
                                  `areas.${i}.formato_area_id`,
                                  val ?? formatoPorDefecto
                                )
                              }
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue placeholder="Formato" />
                              </SelectTrigger>
                              <SelectContent>
                                {formatos.map((f) => (
                                  <SelectItem key={f.id} value={f.id}>
                                    {f.nombre}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="p-2 text-right">
                            <Input
                              type="number"
                              min={1}
                              value={
                                valores?.cantidad_fisica ?? a.cantidad_fisica
                              }
                              onChange={(e) => {
                                const v = Number(e.target.value) || 0;
                                setValue(`areas.${i}.cantidad_fisica`, v);
                              }}
                              className="w-20 text-right"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <Input
                              type="number"
                              min={0}
                              value={
                                valores?.cantidad_habilitada ??
                                a.cantidad_habilitada
                              }
                              onChange={(e) => {
                                const v = Number(e.target.value) || 0;
                                setValue(`areas.${i}.cantidad_habilitada`, v);
                              }}
                              className="w-20 text-right"
                            />
                          </td>
                          <td className="p-2">
                            {valores?.fecha_captura ??
                              new Date().toISOString().split("T")[0]}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-muted-foreground">
                        Sin áreas registradas para esta sede.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-muted-foreground">
                Los valores son un snapshot del inventario maestro de la sede.
                No se modifican los datos de `sedes_areas`.
              </p>
            </CardContent>
          </Card>

          <Separator />

          {/* Sección D. Resumen */}
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">D. Resumen</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-2 sm:grid-cols-2 text-sm">
                <dt className="font-medium text-muted-foreground">Sede</dt>
                <dd>{sedeActiva.nombre}</dd>
                <dt className="font-medium text-muted-foreground">
                  Población actual
                </dt>
                <dd>{poblacionActualTotal.toLocaleString()}</dd>
                <dt className="font-medium text-muted-foreground">
                  Población nueva
                </dt>
                <dd>{poblacionNuevaTotal.toLocaleString()}</dd>
                <dt className="font-medium text-muted-foreground">
                  Población consolidada
                </dt>
                <dd className="font-semibold">
                  {poblacionConsolidadaTotal.toLocaleString()}
                </dd>
                <dt className="font-medium text-muted-foreground">
                  Áreas registradas
                </dt>
                <dd>{areasSede.length}</dd>
                <dt className="font-medium text-muted-foreground">Estado</dt>
                <dd>Borrador</dd>
              </dl>
            </CardContent>
          </Card>
        </>
      ) : null}

      <div className="mt-6 flex items-center justify-between gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/dashboard/infraestructura-personal")}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={submitting || !sedeActiva}
          className="px-6"
        >
          {submitting ? (
            <>
              <Loader2Icon className="animate-spin mr-2" /> Guardando…
            </>
          ) : (
            <>
              <SaveIcon className="mr-2" /> Guardar planeación
            </>
          )}
        </Button>
      </div>

      {mensajeGuardado && !submitting && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800 text-sm">
          <SaveIcon className="size-4" />
          <span>{mensajeGuardado}</span>
        </div>
      )}
    </form>
  );
}
