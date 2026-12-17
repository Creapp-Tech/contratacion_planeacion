import { requireAccesoModulo } from "@/lib/auth/session"
import { listDepartamentosAdmin } from "@/lib/ubicaciones/queries"

import { DepartamentosTabla } from "./departamentos-tabla"

export async function DepartamentosContenido() {
  await requireAccesoModulo()

  const departamentos = await listDepartamentosAdmin()

  return <DepartamentosTabla departamentos={departamentos} />
}
