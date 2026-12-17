import { obtenerDepartamentosPorPais } from "@/app/(dashboard)/ubicaciones/actions"
import { listDepartamentosAdmin } from "@/lib/ubicaciones/queries"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const paisId = searchParams.get("paisId")

  // Si no se indica país, listar todos los departamentos (para formularios de municipio).
  if (!paisId) {
    const data = await listDepartamentosAdmin()
    return Response.json({ ok: true, data })
  }

  const res = await obtenerDepartamentosPorPais(paisId)
  return Response.json(res)
}
