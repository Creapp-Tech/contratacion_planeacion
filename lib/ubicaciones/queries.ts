import { createAdminClient } from "@/lib/supabase/admin"

export type PaisOpcion = {
  id: string
  nombre: string
  codigo_iso: string | null
}

export type DepartamentoOpcion = {
  id: string
  nombre: string
  codigo_dane: string | null
}

export type MunicipioOpcion = {
  id: string
  nombre: string
  codigo_dane: string | null
}

export type Pais = {
  id: string
  nombre: string
  codigo_iso: string | null
  activo: boolean
  created_at: string
}

export type Departamento = {
  id: string
  pais_id: string
  nombre: string
  codigo_dane: string | null
  activo: boolean
  paises?: any
  created_at: string
}

export type Municipio = {
  id: string
  departamento_id: string
  nombre: string
  codigo_dane: string | null
  activo: boolean
  departamentos?: any
  created_at: string
}

/**
 * Opciones para selects (solo activos), con filtro por padre.
 */
export async function listPaises(): Promise<PaisOpcion[]> {
  const { data, error } = await createAdminClient()
    .from("paises")
    .select("id, nombre, codigo_iso")
    .eq("activo", true)
    .order("nombre", { ascending: true })

  if (error) throw error
  return (data ?? []) as PaisOpcion[]
}

export async function listDepartamentosByPais(
  paisId: string
): Promise<DepartamentoOpcion[]> {
  const { data, error } = await createAdminClient()
    .from("departamentos")
    .select("id, nombre, codigo_dane")
    .eq("pais_id", paisId)
    .eq("activo", true)
    .order("nombre", { ascending: true })

  if (error) throw error
  return (data ?? []) as DepartamentoOpcion[]
}

export async function listMunicipiosByDepartamento(
  departamentoId: string
): Promise<MunicipioOpcion[]> {
  const { data, error } = await createAdminClient()
    .from("municipios")
    .select("id, nombre, codigo_dane")
    .eq("departamento_id", departamentoId)
    .eq("activo", true)
    .order("nombre", { ascending: true })

  if (error) throw error
  return (data ?? []) as MunicipioOpcion[]
}

/**
 * Detalle por id (usado en vistas de detalle/edición).
 */
export async function getPais(id: string): Promise<Pais | null> {
  const { data, error } = await createAdminClient()
    .from("paises")
    .select("id, nombre, codigo_iso, activo, created_at")
    .eq("id", id)
    .maybeSingle()

  if (error) throw error
  return data ?? null
}

export async function getDepartamento(id: string): Promise<Departamento | null> {
  const { data, error } = await createAdminClient()
    .from("departamentos")
    .select(
      "id, pais_id, nombre, codigo_dane, activo, created_at, paises(id, nombre, codigo_iso)"
    )
    .eq("id", id)
    .maybeSingle()

  if (error) throw error
  return data ?? null
}

export async function getMunicipio(id: string): Promise<Municipio | null> {
  const { data, error } = await createAdminClient()
    .from("municipios")
    .select(
      "id, departamento_id, nombre, codigo_dane, activo, created_at, departamentos(id, nombre, codigo_dane, paises(id, nombre))"
    )
    .eq("id", id)
    .maybeSingle()

  if (error) throw error
  return data ?? null
}

/**
 * Listados administrativos con joins (usados en tablas de configuración).
 */
export async function listPaisesAdmin(): Promise<Pais[]> {
  const { data, error } = await createAdminClient()
    .from("paises")
    .select("id, nombre, codigo_iso, activo, created_at")
    .order("nombre", { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as Pais[]
}

export async function listDepartamentosAdmin(): Promise<Departamento[]> {
  const { data, error } = await createAdminClient()
    .from("departamentos")
    .select(
      "id, pais_id, nombre, codigo_dane, activo, created_at, paises(id, nombre, codigo_iso)"
    )
    .order("nombre", { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as Departamento[]
}

export async function listMunicipiosAdmin(): Promise<Municipio[]> {
  const { data, error } = await createAdminClient()
    .from("municipios")
    .select(
      "id, departamento_id, nombre, codigo_dane, activo, created_at, departamentos(id, nombre, codigo_dane, paises(id, nombre))"
    )
    .order("nombre", { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as Municipio[]
}
