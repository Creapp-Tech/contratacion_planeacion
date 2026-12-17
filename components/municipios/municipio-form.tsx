"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon } from "lucide-react"
import { z } from "zod"

import {
  actualizarMunicipio,
  crearMunicipio,
} from "@/app/(dashboard)/configuracion/municipios/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useResetOnHide } from "@/hooks/use-reset-on-hide"
import { municipioSchema } from "@/lib/validaciones/municipio"

type MunicipioFormValues = z.infer<typeof municipioSchema>

type MunicipioData = {
  id: string
  departamento_id: string
  nombre: string
  codigo_dane: string | null
  activo: boolean
}

type MunicipioFormProps =
  | { mode: "crear" }
  | { mode: "editar"; municipio: MunicipioData }

export function MunicipioForm(props: MunicipioFormProps) {
  const mode = props.mode
  const municipio = props.mode === "editar" ? props.municipio : null
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const [departamentos, setDepartamentos] = useState<
    { id: string; nombre: string; paisNombre: string }[]
  >([])

  const valoresIniciales: MunicipioFormValues = {
    departamento_id: municipio?.departamento_id ?? "",
    nombre: municipio?.nombre ?? "",
    codigo_dane: municipio?.codigo_dane ?? "",
    activo: municipio?.activo ?? true,
  }

  const form = useForm<MunicipioFormValues>({
    resolver: zodResolver(municipioSchema),
    defaultValues: valoresIniciales,
  })

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form

  async function cargarDepartamentos() {
    try {
      const res = await fetch("/api/ubicaciones/departamentos", {
        cache: "no-store",
      })
      const json = await res.json()
      const data = json.ok ? (json.data ?? []) : []
      setDepartamentos(
        data.map((d: { id: string; nombre: string; paises?: { nombre?: string } | null }) => ({
          id: d.id,
          nombre: d.nombre,
          paisNombre: d.paises?.nombre ?? "",
        }))
      )
    } catch {
      setDepartamentos([])
    }
  }

  useEffect(() => {
    cargarDepartamentos()
  }, [])

  useResetOnHide(() => {
    form.reset(valoresIniciales)
    setServerError(null)
  })

  async function onSubmit(values: MunicipioFormValues) {
    setServerError(null)

    const result = municipio
      ? await actualizarMunicipio(municipio.id, values)
      : await crearMunicipio(values)

    if ("error" in result) {
      setServerError(result.error)
      return
    }

    router.push("/configuracion/municipios")
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      {serverError ? (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <FieldGroup>
        <Field data-invalid={!!errors.departamento_id}>
          <FieldLabel htmlFor="departamento_id">Departamento</FieldLabel>
          <Select
            id="departamento_id"
            defaultValue={valoresIniciales.departamento_id}
            onValueChange={(value) =>
              form.setValue("departamento_id", value ?? "")
            }
            disabled={isSubmitting || departamentos.length === 0}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Selecciona un departamento" />
            </SelectTrigger>
            <SelectContent>
              {departamentos.length === 0 ? (
                <SelectItem disabled>Cargando departamentos…</SelectItem>
              ) : (
                departamentos.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.nombre} ({d.paisNombre})
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          <FieldError errors={[errors.departamento_id]} />
        </Field>
      </FieldGroup>

      <FieldGroup>
        <Field data-invalid={!!errors.nombre}>
          <FieldLabel htmlFor="nombre">Nombre</FieldLabel>
          <Input
            id="nombre"
            autoComplete="off"
            aria-invalid={!!errors.nombre}
            {...register("nombre")}
          />
          <FieldError errors={[errors.nombre]} />
        </Field>
      </FieldGroup>

      <FieldGroup>
        <Field data-invalid={!!errors.codigo_dane}>
          <FieldLabel htmlFor="codigo_dane">Código DANE</FieldLabel>
          <Input
            id="codigo_dane"
            autoComplete="off"
            aria-invalid={!!errors.codigo_dane}
            {...register("codigo_dane")}
          />
          <FieldError errors={[errors.codigo_dane]} />
        </Field>
      </FieldGroup>

      <div className="flex items-center gap-2">
        <input
          id="activo"
          type="checkbox"
          checked={valoresIniciales.activo}
          defaultChecked={valoresIniciales.activo}
          {...register("activo")}
        />
        <label htmlFor="activo" className="text-sm">
          Activo
        </label>
        <FieldError errors={[errors.activo]} />
      </div>

      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2Icon className="animate-spin" /> : null}
          {mode === "crear" ? "Crear municipio" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  )
}
