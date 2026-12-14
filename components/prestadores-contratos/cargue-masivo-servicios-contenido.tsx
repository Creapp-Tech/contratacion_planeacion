"use client"

import { useState, useCallback, useRef } from "react"
import { DownloadIcon, UploadIcon, FileSpreadsheetIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useResetOnHide } from "@/hooks/use-reset-on-hide"

import { CargueMasivoServiciosForm } from "./cargue-masivo-servicios-form"

export function CargueMasivoServiciosContenido({
  especialistaId,
}: {
  especialistaId: string
}) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [descargaError, setDescargaError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useResetOnHide(() => {
    setArchivo(null)
    setDescargaError(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  })

  const manejarDescarga = useCallback(async () => {
    setDescargaError(null)
    try {
      const res = await fetch(
        `/api/prestadores-contratos/${especialistaId}/servicios/plantilla`
      )
      if (!res.ok) {
        let detalle = ""
        try {
          const body = await res.json()
          detalle = body.error || ""
        } catch {
          // No es JSON: ignorar detalle
        }
        setDescargaError(
          detalle
            ? `No se pudo descargar la plantilla: ${detalle}`
            : `No se pudo descargar la plantilla (${res.status}). Verifica tu sesión e intenta de nuevo.`
        )
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `plantilla-servicios-cups-${especialistaId}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setDescargaError(
        err instanceof Error
          ? err.message
          : "Error de red al descargar la plantilla."
      )
    }
  }, [especialistaId])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={manejarDescarga} variant="outline">
          <DownloadIcon className="mr-2 h-4 w-4" />
          Descargar plantilla
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f && f.size > 5 * 1024 * 1024) {
              alert("El archivo excede 5 MB")
              return
            }
            setArchivo(f ?? null)
          }}
        />

        <Button
          variant="default"
          onClick={() => fileInputRef.current?.click()}
        >
          <UploadIcon className="mr-2 h-4 w-4" />
          Cargue masivo
        </Button>
      </div>

      {descargaError && (
        <Alert variant="destructive">
          <AlertDescription>{descargaError}</AlertDescription>
        </Alert>
      )}

      {archivo && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <FileSpreadsheetIcon className="h-8 w-8 text-emerald-600" />
              <div>
                <p className="font-medium">{archivo.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(archivo.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <CargueMasivoServiciosForm
        archivo={archivo}
        especialistaId={especialistaId}
      />
    </div>
  )
}
