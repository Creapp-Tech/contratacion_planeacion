"use client"

import Link from "next/link"
import { useState } from "react"
import { cn } from "cn"

import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RUTA } from "@/lib/aseguradores-contratos/constantes"
import type {
  AseguradoresContratosFiltros,
  OpcionesFiltrosAseguradoresContratos,
} from "@/lib/aseguradores-contratos/types"
import { CLASE_SELECT } from "@/lib/prestadores-contratos/ui"

function etiquetaRegional(valor: string) {
  return valor.replace(/(^|\s)(\S)/g, (_, separador: string, letra: string) =>
    `${separador}${letra.toLocaleUpperCase("es")}`
  )
}

function valoresIniciales(
  filtros: AseguradoresContratosFiltros,
  opciones: OpcionesFiltrosAseguradoresContratos
) {
  const contrato = opciones.contratos.find(
    (item) => item.id === filtros.contratoId
  )
  const asegurador = opciones.aseguradores.find(
    (item) => item.id === filtros.aseguradorId
  )
  const aseguradorId = asegurador?.id ?? contrato?.asegurador_id ?? ""
  const contratoId =
    contrato && (!aseguradorId || contrato.asegurador_id === aseguradorId)
      ? contrato.id
      : ""

  return { aseguradorId, contratoId }
}

export function FiltrosServicios({
  filtros,
  opciones,
  regionales,
  verRegional,
}: {
  filtros: AseguradoresContratosFiltros
  opciones: OpcionesFiltrosAseguradoresContratos
  regionales: string[]
  verRegional: boolean
}) {
  const inicial = valoresIniciales(filtros, opciones)
  const [aseguradorId, setAseguradorId] = useState(inicial.aseguradorId)
  const [contratoId, setContratoId] = useState(inicial.contratoId)

  const contratos = opciones.contratos.filter(
    (contrato) => !aseguradorId || contrato.asegurador_id === aseguradorId
  )

  function onAseguradorChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const id = event.target.value
    setAseguradorId(id)

    if (!id) {
      setContratoId("")
      return
    }

    setContratoId((actual) => {
      if (!actual) return ""
      const contrato = opciones.contratos.find((item) => item.id === actual)
      return contrato?.asegurador_id === id ? actual : ""
    })
  }

  function onContratoChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const id = event.target.value
    setContratoId(id)
    if (!id) return

    const contrato = opciones.contratos.find((item) => item.id === id)
    if (contrato) setAseguradorId(contrato.asegurador_id)
  }

  function onRegionalChange() {
    // Las opciones de asegurador y contrato cambian con la regional; se
    // limpian para no enviar una pareja que ya no existe.
    setAseguradorId("")
    setContratoId("")
  }

  return (
    <form
      action={RUTA}
      method="get"
      className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="f-q" className="text-xs font-medium text-muted-foreground">
          Buscar
        </label>
        <Input
          id="f-q"
          name="q"
          defaultValue={filtros.q ?? ""}
          placeholder="CUPS, contrato o asegurador"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="f-asegurador" className="text-xs font-medium text-muted-foreground">
          Asegurador
        </label>
        <select
          id="f-asegurador"
          name="asegurador"
          value={aseguradorId}
          onChange={onAseguradorChange}
          className={CLASE_SELECT}
        >
          <option value="">Todos</option>
          {opciones.aseguradores.map((asegurador) => (
            <option key={asegurador.id} value={asegurador.id}>
              {asegurador.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="f-contrato" className="text-xs font-medium text-muted-foreground">
          Contrato
        </label>
        <select
          id="f-contrato"
          name="contrato"
          value={contratoId}
          onChange={onContratoChange}
          disabled={Boolean(aseguradorId) && contratos.length === 0}
          className={CLASE_SELECT}
        >
          <option value="">Todos</option>
          {contratos.map((contrato) => (
            <option key={contrato.id} value={contrato.id}>
              {contrato.numero_contrato} · {contrato.nombre}
            </option>
          ))}
        </select>
      </div>

      {verRegional ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="f-regional" className="text-xs font-medium text-muted-foreground">
            Regional
          </label>
          <select
            id="f-regional"
            name="regional"
            defaultValue={filtros.regional ?? ""}
            onChange={onRegionalChange}
            className={CLASE_SELECT}
          >
            <option value="">Todas</option>
            {regionales.map((regional) => (
              <option key={regional} value={regional}>
                {etiquetaRegional(regional)}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="flex items-end gap-2">
        <Button type="submit">Filtrar</Button>
        <Link href={RUTA} className={cn(buttonVariants({ variant: "ghost" }))}>
          Limpiar
        </Link>
      </div>
    </form>
  )
}
