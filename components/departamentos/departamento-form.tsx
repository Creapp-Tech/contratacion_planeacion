"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon } from "lucide-react"
import { z } from "zod"

import {
  actualizarDepartamento,
  crearDepartamento,
} from "@/app/(dashboard)/configuracion/departamentos/actions"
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
import { departamentoSchema } from "@/lib/validaciones/departamento"

type DepartamentoFormValues = z.infer<typeof departamentoSchema>

type DepartamentoData = {
  id: string
  pais_id: string
  nombre: string
  codigo_dane: string | null
  activo: boolean
}

type DepartamentoFormProps =
  | { mode: "crear" }
  | { mode: "editar"; departamento: DepartamentoData }

export function DepartamentoForm(props: DepartamentoFormProps) {
  const mode = props.mode
  const departamento = props.mode === "editar" ? props.departamento : null
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const [paises, setPaises] = useState<{ id: string; nombre: string }[]>([])

  const valoresIniciales: DepartamentoFormValues = {
    pais_id: departamento?.pais_id ?? "",
    nombre: departamento?.nombre ?? "",
    codigo_dane: departamento?.codigo_dane ?? "",
    activo: departamento?.activo ?? true,
  }

  const form = useForm<DepartamentoFormValues>({
    resolver: zodResolver(departamentoSchema),
    defaultValues: valoresIniciales,
  })

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form

  async function cargarPaises() {
    try {
      const res = await fetch("/api/ubicaciones/paises", { cache: "no-store" })
      const json = await res.json()
      const data = json.ok ? (json.data ?? []) : []
      setPaises(data.map((p: { id: string; nombre: string }) => ({ id: p.id, nombre: p.nombre })))
    } catch {
      setPaises([])
    }
  }

  useEffect(() => {
    cargarPaises()
  }, [])

  useResetOnHide(() => {
    form.reset(valoresIniciales)
    setServerError(null)
  })

  async function onSubmit(values: DepartamentoFormValues) {
    setServerError(null)

    const result = departamento
      ? await actualizarDepartamento(departamento.id, values)
      : await crearDepartamento(values)

    if ("error" in result) {
      setServerError(result.error)
      return
    }

    router.push("/configuracion/departamentos")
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
        <Field data-invalid={!!errors.pais_id}>
          <FieldLabel htmlFor="pais_id">País</FieldLabel>
          <Select
            id="pais_id"
            defaultValue={valoresIniciales.pais_id}
            onValueChange={(value) => form.setValue("pais_id", value ?? "")}
            disabled={isSubmitting}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Selecciona un país" />
            </SelectTrigger>
            <SelectContent>
              {paises.map((pais) => (
                <SelectItem key={pais.id} value={pais.id}>
                  {pais.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError errors={[errors.pais_id]} />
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
          {mode === "crear" ? "Crear departamento" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  )
}
