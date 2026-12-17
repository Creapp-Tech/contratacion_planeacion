import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowLeftIcon } from "lucide-react"
import { cn } from "cn"

import { DepartamentoEditarContenido } from "@/components/departamentos/departamento-editar-contenido"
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
  title: "Editar departamento",
}

function FormSkeleton() {
  return <Skeleton className="h-14 w-full" />
}

export default function EditarDepartamentoPage({
  params,
}: { params: Promise<{ id: string }> }) {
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
          <CardTitle className="font-heading">Editar departamento</CardTitle>
          <CardDescription>
            Modifica los datos del departamento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<FormSkeleton />}>
            <DepartamentoEditarContenido params={params} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  )
}
