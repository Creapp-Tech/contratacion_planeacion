"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Trash2Icon } from "lucide-react"
import { cn } from "cn"

import { eliminarContrato } from "@/app/(dashboard)/prestadores-contratos/actions"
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

export function EliminarContratoDialog({
  contratoId,
  numeroContrato,
  asegurador,
  especialistaId,
}: {
  contratoId: string
  numeroContrato: string | null
  asegurador: string | null
  especialistaId: string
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
    eliminarContrato(contratoId)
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
        setError("No se pudo eliminar el contrato. Intenta nuevamente.")
        setPendiente(false)
      })
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={`Eliminar contrato ${numeroContrato ?? ""}`}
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
            <AlertDialogTitle>Eliminar contrato</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Está seguro de que desea eliminar este contrato y todos sus
              registros asociados?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p className="text-sm text-muted-foreground mb-4">
            Se borrarán permanentemente los servicios CUPS, las asignaciones de
            sede y las novedades vinculadas al contrato{" "}
            <strong>{numeroContrato ?? "—"}</strong> (
            {asegurador ?? "sin asegurador"}). Esta acción no se puede deshacer.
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
