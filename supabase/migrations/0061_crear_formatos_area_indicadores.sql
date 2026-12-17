-- 0061_crear_formatos_area_indicadores.sql
-- Crea `formatos_area` (formato estándar reutilizable por área) e `indicadores`
-- (catálogo parametrizable de indicadores y reglas de cálculo).
-- No operaciones destructivas.

-- ============ formatos_area ============
CREATE TABLE IF NOT EXISTS public.formatos_area (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  unidad_medida text NOT NULL,
  configuracion_campos jsonb NOT NULL DEFAULT '{}'::jsonb,
  es_configurable boolean NOT NULL DEFAULT false,
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.formatos_area IS 'Formato estándar reutilizable por área (evita crear página por área).';
COMMENT ON COLUMN public.formatos_area.nombre IS 'Nombre del formato (ej. Consulta Externa, Hospitalización).';
COMMENT ON COLUMN public.formatos_area.unidad_medida IS 'Unidad de medida (ej. consultorios, camas, puestos).';
COMMENT ON COLUMN public.formatos_area.configuracion_campos IS 'Configuración de campos del formulario (jsonb).';
COMMENT ON COLUMN public.formatos_area.es_configurable IS 'Si el formato puede ser configurado por usuario.';
COMMENT ON COLUMN public.formatos_area.activo IS 'Si el formato está activo.';

CREATE INDEX IF NOT EXISTS formatos_area_activo_idx ON public.formatos_area (activo);
CREATE INDEX IF NOT EXISTS formatos_area_nombre_idx ON public.formatos_area (nombre);

CREATE TRIGGER IF NOT EXISTS formatos_area_set_updated_at
  BEFORE UPDATE ON public.formatos_area
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ============ indicadores ============
CREATE TABLE IF NOT EXISTS public.indicadores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  formato_area_id uuid REFERENCES public.formatos_area(id),
  nombre text NOT NULL,
  descripcion text,
  categoria text,
  regimen_id uuid REFERENCES public.regimenes(id),
  cargo text,
  numerador text,
  denominador text,
  unidad text,
  formula text,
  regla_redondeo text,
  vigencia_desde date,
  vigencia_hasta date,
  fuente text,
  observaciones text,
  estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.indicadores IS 'Catálogo parametrizable de indicadores y reglas de cálculo (Fase 3).';
COMMENT ON COLUMN public.indicadores.formato_area_id IS 'FK a formatos_area.id (opcional).';
COMMENT ON COLUMN public.indicadores.nombre IS 'Nombre del indicador.';
COMMENT ON COLUMN public.indicadores.categoria IS 'Categoría del indicador.';
COMMENT ON COLUMN public.indicadores.regimen_id IS 'FK a regimenes.id (opcional, si aplica a un régimen específico).';
COMMENT ON COLUMN public.indicadores.cargo IS 'Cargo al que aplica (ej. Enfermera jefe).';
COMMENT ON COLUMN public.indicadores.numerador IS 'Expresión del numerador.';
COMMENT ON COLUMN public.indicadores.denominador IS 'Expresión del denominador.';
COMMENT ON COLUMN public.indicadores.unidad IS 'Unidad de medida del resultado.';
COMMENT ON COLUMN public.indicadores.formula IS 'Fórmula de cálculo.';
COMMENT ON COLUMN public.indicadores.regla_redondeo IS 'Regla de redondeo (ej. 2_decimales, entero_superior).';
COMMENT ON COLUMN public.indicadores.vigencia_desde IS 'Fecha de inicio de vigencia.';
COMMENT ON COLUMN public.indicadores.vigencia_hasta IS 'Fecha de fin de vigencia.';
COMMENT ON COLUMN public.indicadores.fuente IS 'Fuente del indicador.';
COMMENT ON COLUMN public.indicadores.observaciones IS 'Observaciones.';
COMMENT ON COLUMN public.indicadores.estado IS 'Estado: activo o inactivo.';
COMMENT ON COLUMN public.indicadores.version IS 'Número de versión.';

CREATE INDEX IF NOT EXISTS indicadores_formato_area_idx ON public.indicadores (formato_area_id);
CREATE INDEX IF NOT EXISTS indicadores_regimen_idx ON public.indicadores (regimen_id);
CREATE INDEX IF NOT EXISTS indicadores_estado_idx ON public.indicadores (estado);
CREATE INDEX IF NOT EXISTS indicadores_nombre_idx ON public.indicadores (nombre);

CREATE TRIGGER IF NOT EXISTS indicadores_set_updated_at
  BEFORE UPDATE ON public.indicadores
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ============ RLS ============
ALTER TABLE public.formatos_area ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.indicadores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS formatos_area_select ON public.formatos_area;
CREATE POLICY formatos_area_select
  ON public.formatos_area FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS indicadores_select ON public.indicadores;
CREATE POLICY indicadores_select
  ON public.indicadores FOR SELECT
  TO authenticated
  USING (true);

-- Escritura solo superadmin
DROP POLICY IF EXISTS formatos_area_insert_superadmin ON public.formatos_area;
CREATE POLICY formatos_area_insert_superadmin
  ON public.formatos_area FOR INSERT
  TO authenticated
  WITH CHECK (private.is_rol('superadmin'));

DROP POLICY IF EXISTS formatos_area_update_superadmin ON public.formatos_area;
CREATE POLICY formatos_area_update_superadmin
  ON public.formatos_area FOR UPDATE
  TO authenticated
  USING (private.is_rol('superadmin'))
  WITH CHECK (private.is_rol('superadmin'));

DROP POLICY IF EXISTS formatos_area_delete_superadmin ON public.formatos_area;
CREATE POLICY formatos_area_delete_superadmin
  ON public.formatos_area FOR DELETE
  TO authenticated
  USING (private.is_rol('superadmin'));

DROP POLICY IF EXISTS indicadores_insert_superadmin ON public.indicadores;
CREATE POLICY indicadores_insert_superadmin
  ON public.indicadores FOR INSERT
  TO authenticated
  WITH CHECK (private.is_rol('superadmin'));

DROP POLICY IF EXISTS indicadores_update_superadmin ON public.indicadores;
CREATE POLICY indicadores_update_superadmin
  ON public.indicadores FOR UPDATE
  TO authenticated
  USING (private.is_rol('superadmin'))
  WITH CHECK (private.is_rol('superadmin'));

DROP POLICY IF EXISTS indicadores_delete_superadmin ON public.indicadores;
CREATE POLICY indicadores_delete_superadmin
  ON public.indicadores FOR DELETE
  TO authenticated
  USING (private.is_rol('superadmin'));
