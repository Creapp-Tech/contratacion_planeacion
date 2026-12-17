import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { cn } from "cn";

import { requireAccesoPlaneacion } from "@/lib/auth/session";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DetalleContenido } from "@/components/infraestructura-personal/detalle-contenido";

export const metadata: Metadata = {
  title: "Detalle de planeación",
};

function ContenidoSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-12 w-64" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export default async function DetallePlaneacionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Guardia de lectura del módulo Planeación.
  await requireAccesoPlaneacion();

  return (
    <div className="flex w-full flex-col gap-6">
      <Link
        href="/dashboard/infraestructura-personal"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 w-fit")}
      >
        <ArrowLeftIcon />
        Volver al listado
      </Link>

      <Suspense fallback={<ContenidoSkeleton />}>
        <DetalleContenido id={id} />
      </Suspense>
    </div>
  );
}
