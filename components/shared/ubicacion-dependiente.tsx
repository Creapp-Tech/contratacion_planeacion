"use client"

import { useCallback, useEffect, useState, useTransition } from "react"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type UbicacionValor = {
  paisId: string | undefined
  departamentoId: string | undefined
  municipioId: string | undefined
  pais?: string | undefined
  departamento?: string | undefined
  municipio?: string | undefined
}

type PaisOpcion = { id: string; nombre: string }
type DepartamentoOpcion = { id: string; nombre: string }
type MunicipioOpcion = { id: string; nombre: string }

type UbicacionDependienteProps = {
  valor?: UbicacionValor
  onChange: (valor: UbicacionValor) => void
  disabled?: boolean
  idPrefix?: string
}

const ALL = "__todos__"

function useOpciones<T extends { id: string; nombre: string }>(
  cargar: () => Promise<T[]>,
  activar: boolean
) {
  const [opciones, setOpciones] = useState<T[]>([])
  const [pending, startTransition] = useTransition()

  const recargar = useCallback(async () => {
    if (!activar) {
      setOpciones([])
      return
    }
    startTransition(() => {})
    try {
      const data = await cargar()
      startTransition(() => setOpciones(data))
    } catch {
      startTransition(() => setOpciones([]))
    }
  }, [cargar, activar])

  useEffect(() => {
    recargar()
  }, [recargar])

  return { opciones, pending: pending || false }
}

export function UbicacionDependiente({
  valor,
  onChange,
  disabled = false,
  idPrefix = "ubic",
}: UbicacionDependienteProps) {
  const [paisId, setPaisId] = useState<string | undefined>(valor?.paisId)
  const [departamentoId, setDepartamentoId] = useState<
    string | undefined
  >(valor?.departamentoId)
  const [municipioId, setMunicipioId] = useState<string | undefined>(
    valor?.municipioId
  )

  const { opciones: paises, pending: paisesPending } = useOpciones(
    async () => {
      const res = await fetch(
        `/api/ubicaciones/paises`,
        { cache: "no-store" }
      ).then((r) => r.json())
      return res.ok ? (res.data ?? []) : []
    },
    true
  )

  const { opciones: departamentos, pending: departamentosPending } =
    useOpciones(
      async () => {
        if (!paisId) return []
        const res = await fetch(
          `/api/ubicaciones/departamentos?paisId=${encodeURIComponent(paisId)}`,
          { cache: "no-store" }
        ).then((r) => r.json())
        return res.ok ? (res.data ?? []) : []
      },
      Boolean(paisId)
    )

  const { opciones: municipios, pending: municipiosPending } =
    useOpciones(
      async () => {
        if (!departamentoId) return []
        const res = await fetch(
          `/api/ubicaciones/municipios?departamentoId=${encodeURIComponent(
            departamentoId
          )}`,
          { cache: "no-store" }
        ).then((r) => r.json())
        return res.ok ? (res.data ?? []) : []
      },
      Boolean(departamentoId)
    )

  function onPaisChange(next: string | null) {
    const valorPais = next === ALL || next == null ? undefined : next
    setPaisId(valorPais)
    if (!valorPais) {
      setDepartamentoId(undefined)
      setMunicipioId(undefined)
      onChange({
        paisId: undefined,
        departamentoId: undefined,
        municipioId: undefined,
        pais: undefined,
        departamento: undefined,
        municipio: undefined,
      })
      return
    }
    const seleccionado = paises.find((p) => p.id === valorPais)
    onChange({
      paisId: valorPais,
      departamentoId: undefined,
      municipioId: undefined,
      pais: seleccionado?.nombre,
      departamento: undefined,
      municipio: undefined,
    })
  }

  function onDepartamentoChange(next: string | null) {
    const valorDep = next === ALL || next == null ? undefined : next
    setDepartamentoId(valorDep)
    if (!valorDep) {
      setMunicipioId(undefined)
      onChange({
        paisId,
        departamentoId: undefined,
        municipioId: undefined,
        pais: valor
          ? paises.find((p) => p.id === paisId)?.nombre
          : undefined,
        departamento: undefined,
        municipio: undefined,
      })
      return
    }
    const seleccionado = departamentos.find((d) => d.id === valorDep)
    onChange({
      paisId,
      departamentoId: valorDep,
      municipioId: undefined,
      pais: valor
        ? paises.find((p) => p.id === paisId)?.nombre
        : undefined,
      departamento: seleccionado?.nombre,
      municipio: undefined,
    })
  }

  function onMunicipioChange(next: string | null) {
    const valorMun = next === ALL || next == null ? undefined : next
    setMunicipioId(valorMun)
    const seleccionado = municipios.find((m) => m.id === valorMun)
    onChange({
      paisId,
      departamentoId,
      municipioId: valorMun,
      pais: valor ? paises.find((p) => p.id === paisId)?.nombre : undefined,
      departamento: valor ? departamentos.find((d) => d.id === departamentoId)?.nombre : undefined,
      municipio: seleccionado?.nombre,
    })
  }

  const sufijo = idPrefix

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">País</label>
        <Select
          id={`${sufijo}-pais`}
          value={paisId ?? ALL}
          disabled={disabled}
          onValueChange={onPaisChange}
        >
          <SelectTrigger className="w-full sm:w-52">
            <SelectValue placeholder="País" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos los países</SelectItem>
            {paises.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {paisesPending && (
          <span className="text-xs text-muted-foreground">Cargando…</span>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Departamento</label>
        <Select
          id={`${sufijo}-departamento`}
          value={departamentoId ?? ALL}
          disabled={disabled || !paisId || departamentos.length === 0}
          onValueChange={onDepartamentoChange}
        >
          <SelectTrigger className="w-full sm:w-52">
            <SelectValue placeholder="Departamento" />
          </SelectTrigger>
          <SelectContent>
            {!paisId ? (
              <SelectItem value={ALL} disabled>Selecciona un país</SelectItem>
            ) : departamentos.length === 0 ? (
              <SelectItem value={ALL} disabled>Sin departamentos</SelectItem>
            ) : (
              <>
                <SelectItem value={ALL}>Todos los departamentos</SelectItem>
                {departamentos.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.nombre}
                  </SelectItem>
                ))}
              </>
            )}
          </SelectContent>
        </Select>
        {departamentosPending && (
          <span className="text-xs text-muted-foreground">Cargando…</span>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Municipio</label>
        <Select
          id={`${sufijo}-municipio`}
          value={municipioId ?? ALL}
          disabled={disabled || !departamentoId || municipios.length === 0}
          onValueChange={onMunicipioChange}
        >
          <SelectTrigger className="w-full sm:w-52">
            <SelectValue placeholder="Municipio" />
          </SelectTrigger>
          <SelectContent>
            {!departamentoId ? (
              <SelectItem value={ALL} disabled>Selecciona un departamento</SelectItem>
            ) : municipios.length === 0 ? (
              <SelectItem value={ALL} disabled>Sin municipios</SelectItem>
            ) : (
              <>
                <SelectItem value={ALL}>Todos los municipios</SelectItem>
                {municipios.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.nombre}
                  </SelectItem>
                ))}
              </>
            )}
          </SelectContent>
        </Select>
        {municipiosPending && (
          <span className="text-xs text-muted-foreground">Cargando…</span>
        )}
      </div>
    </div>
  )
}
