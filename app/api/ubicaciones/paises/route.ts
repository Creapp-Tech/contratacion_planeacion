import { obtenerPaises } from "@/app/(dashboard)/ubicaciones/actions"

export async function GET() {
  const res = await obtenerPaises()
  return Response.json(res)
}
