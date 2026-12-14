import type { Metadata } from "next"

import { Suspense } from "react"

import { CargueMasivoServiciosContenido } from "@/components/prestadores-contratos/cargue-masivo-servicios-contenido"
import { buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { requireEditorPrestadoresContratos } from "@/lib/auth/session"

export const metadata: Metadata = {
  title: "Cargue masivo de servicios CUPS",
}

function CargueMasivoSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-64" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  )
}

/** La sesión se lee dentro del límite de Suspense de la página, evitando
 *  que `io()` sea accedido fuera de él durante el prerenderizado. */
async function CargueMasivoContenido({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  await requireEditorPrestadoresContratos()

  return (
    <div className="flex w-full flex-col gap-6">
      <a
        href={`/prestadores-contratos/${id}?tab=servicios`}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        Volver a servicios CUPS
      </a>
      <div>
        <h1 className="font-heading text-2xl font-semibold">
          Cargue masivo de servicios CUPS
        </h1>
        <p className="text-sm text-muted-foreground">
          Descarga la plantilla, completa los datos y súbela para registrar
          servicios CUPS en contratos de este especialista en bloque.
        </p>
      </div>
      <CargueMasivoServiciosContenido especialistaId={id} />
    </div>
  )
}

export default function CargueMasivoServiciosPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <Suspense fallback={<CargueMasivoSkeleton />}>
      <CargueMasivoContenido params={params} />
    </Suspense>
  )
}
