import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowLeftIcon } from "lucide-react"
import { cn } from "cn"

import { MunicipioNuevoContenido } from "@/components/municipios/municipio-nuevo-contenido"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export const metadata: Metadata = {
  title: "Nuevo municipio",
}

function FormSkeleton() {
  return <Skeleton className="h-14 w-full" />
}

export default function NuevoMunicipioPage() {
  return (
    <div className="flex w-full flex-col gap-6">
      <Link
        href="/configuracion/municipios"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 w-fit")}
      >
        <ArrowLeftIcon />
        Volver a municipios
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading">Nuevo municipio</CardTitle>
          <CardDescription>
            Registra un nuevo municipio y asígnalo a un departamento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<FormSkeleton />}>
            <MunicipioNuevoContenido />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  )
}
