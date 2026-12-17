import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { PlusIcon } from "lucide-react"
import { cn } from "cn"

import { DepartamentosContenido } from "@/components/departamentos/departamentos-contenido"
import { SoloEscritura } from "@/components/auth/permisos-provider"
import { buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

export const metadata: Metadata = {
  title: "Departamentos",
}

function TablaSkeleton() {
  return <Skeleton className="h-64 w-full rounded-xl" />
}

export default function ConfiguracionDepartamentosPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Departamentos</h1>
          <p className="text-sm text-muted-foreground">
            Administra los departamentos de cada país para los filtros de
            ubicación.
          </p>
        </div>

        <SoloEscritura>
          <Link
            href="/configuracion/departamentos/nuevo"
            className={cn(buttonVariants())}
          >
            <PlusIcon />
            Nuevo departamento
          </Link>
        </SoloEscritura>
      </div>

      <Suspense fallback={<TablaSkeleton />}>
        <DepartamentosContenido />
      </Suspense>
    </div>
  )
}
