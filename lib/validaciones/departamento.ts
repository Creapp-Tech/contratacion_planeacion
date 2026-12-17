import { z } from "zod"

export const departamentoSchema = z.object({
  pais_id: z.string().uuid("Selecciona un país"),
  nombre: z
    .string()
    .trim()
    .min(1, "Ingresa el nombre del departamento")
    .max(100, "El nombre es demasiado largo"),
  codigo_dane: z
    .string()
    .trim()
    .min(1, "Ingresa el código DANE")
    .max(10, "El código DANE es demasiado largo"),
  activo: z.boolean(),
})

export type DepartamentoInput = z.infer<typeof departamentoSchema>
