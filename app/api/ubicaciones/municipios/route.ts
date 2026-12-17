import { obtenerMunicipiosPorDepartamento } from "@/app/(dashboard)/ubicaciones/actions"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const departamentoId = searchParams.get("departamentoId")
  if (!departamentoId) {
    return Response.json({ ok: true, data: [] })
  }
  const res = await obtenerMunicipiosPorDepartamento(departamentoId)
  return Response.json(res)
}
