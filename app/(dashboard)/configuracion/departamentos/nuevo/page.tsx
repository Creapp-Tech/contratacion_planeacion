import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowLeftIcon } from "lucide-react"
import { cn } from "cn"

import { DepartamentoNuevoContenido } from "@/components/departamentos/departamento-nuevo-contenido"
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
  title: "Nuevo departamento",
}

function FormSkeleton() {
  return <Skeleton className="h-14 w-full" />
}

export default function NuevoDepartamentoPage() {
  return (
    <div className="flex w-full flex-col gap-6">
      <Link
        href="/configuracion/departamentos"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 w-fit")}
      >
        <ArrowLeftIcon />
        Volver a departamentos
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading">Nuevo departamento</CardTitle>
          <CardDescription>
            Registra un nuevo departamento y asígnalo a un país.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<FormSkeleton />}>
            <DepartamentoNuevoContenido />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  )
}
