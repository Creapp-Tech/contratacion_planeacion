import { z } from "zod"

export const municipioSchema = z.object({
  departamento_id: z.string().uuid("Selecciona un departamento"),
  nombre: z
    .string()
    .trim()
    .min(1, "Ingresa el nombre del municipio")
    .max(100, "El nombre es demasiado largo"),
  codigo_dane: z
    .string()
    .trim()
    .min(1, "Ingresa el código DANE")
    .max(10, "El código DANE es demasiado largo"),
  activo: z.boolean(),
})

export type MunicipioInput = z.infer<typeof municipioSchema>
