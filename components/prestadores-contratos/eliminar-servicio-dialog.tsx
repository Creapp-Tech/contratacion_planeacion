"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Trash2Icon } from "lucide-react"
import { cn } from "cn"

import { eliminarServicioContratado } from "@/app/(dashboard)/prestadores-contratos/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

export function EliminarServicioDialog({
  servicioId,
  cupsCodigo,
  cupsNombre,
  contratoNumero,
}: {
  servicioId: string
  cupsCodigo: string | null
  cupsNombre: string | null
  contratoNumero: string | null
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [segundosRestantes, setSegundosRestantes] = useState(10)
  const [pendiente, setPendiente] = useState(false)

  const habilitado = segundosRestantes <= 0

  useEffect(() => {
    if (!open) {
      setSegundosRestantes(10)
      return
    }
    const timer = setInterval(() => {
      setSegundosRestantes((actual) =>
        actual > 0 ? actual - 1 : 0
      )
    }, 1000)
    return () => clearInterval(timer)
  }, [open])

  function confirmar() {
    setError(null)
    setPendiente(true)
    eliminarServicioContratado(servicioId)
      .then((resultado) => {
        if ("error" in resultado) {
          setError(resultado.error)
          setPendiente(false)
          return
        }
        setOpen(false)
        setPendiente(false)
        router.refresh()
      })
      .catch(() => {
        setError("No se pudo eliminar el servicio. Intenta nuevamente.")
        setPendiente(false)
      })
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={`Eliminar servicio ${cupsCodigo ?? ""}`}
        onClick={() => {
          setError(null)
          setSegundosRestantes(10)
          setOpen(true)
        }}
      >
        <Trash2Icon />
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar servicio CUPS</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Está seguro de que desea eliminar este servicio contratado?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p className="text-sm text-muted-foreground mb-4">
            Se borrarán permanentemente el servicio{" "}
            <strong>
              {cupsCodigo ?? "—"} {cupsNombre ? `— ${cupsNombre}` : ""}
            </strong>{" "}
            del contrato {contratoNumero ?? "—"}. También se retirarán las
            asignaciones de sede vinculadas a este servicio. Esta acción no se
            puede deshacer.
          </p>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pendiente || !habilitado}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                confirmar()
              }}
              disabled={pendiente || !habilitado}
              className={cn(
                "bg-[#ff676e] text-[#490609] border border-[#490609] hover:bg-[#ff676e]/90",
                pendiente || !habilitado
                  ? "disabled:bg-[#ff676e]/30 disabled:text-[#490609] disabled:border-[#490609] disabled:cursor-not-allowed"
                  : null
              )}
            >
              {pendiente ? "Eliminando..." : `Eliminar (${segundosRestantes}s)`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
