import { requireAccesoModulo } from "@/lib/auth/session"
import { listMunicipiosAdmin } from "@/lib/ubicaciones/queries"

import { MunicipiosTabla } from "./municipios-tabla"

export async function MunicipiosContenido() {
  await requireAccesoModulo()

  const municipios = await listMunicipiosAdmin()

  return <MunicipiosTabla municipios={municipios} />
}
