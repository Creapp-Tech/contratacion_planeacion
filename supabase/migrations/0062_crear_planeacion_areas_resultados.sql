-- 0062_crear_planeacion_areas_resultados.sql
-- Crea `planeacion_areas` (áreas de una planeación con valores físicos de referencia)
-- y `planeacion_resultados` (resultados de dimensionamiento por área y formato).
-- No operaciones destructivas.

-- ============ planeacion_areas ============
CREATE TABLE IF NOT EXISTS public.planeacion_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planeacion_id uuid NOT NULL REFERENCES public.planeaciones(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES public.areas_catalogo(id),
  formato_area_id uuid NOT NULL REFERENCES public.formatos_area(id),
  cantidad_fisica integer NOT NULL CHECK (cantidad_fisica >= 1),
  cantidad_habilitada integer NOT NULL DEFAULT 0 CHECK (cantidad_habilitada >= 0 AND cantidad_habilitada <= cantidad_fisica),
  fecha_captura timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (planeacion_id, area_id)
);

COMMENT ON TABLE public.planeacion_areas IS 'Áreas de una planeación con valores físicos de referencia (snapshot de sedes_areas).';
COMMENT ON COLUMN public.planeacion_areas.planeacion_id IS 'FK a planeaciones.id.';
COMMENT ON COLUMN public.planeacion_areas.area_id IS 'FK a areas_catalogo.id.';
COMMENT ON COLUMN public.planeacion_areas.formato_area_id IS 'FK a formatos_area.id.';
COMMENT ON COLUMN public.planeacion_areas.cantidad_fisica IS 'Cantidad física (snapshot de sedes_areas.cantidad).';
COMMENT ON COLUMN public.planeacion_areas.cantidad_habilitada IS 'Cantidad habilitada (snapshot de sedes_areas.cantidad_habilitada).';
COMMENT ON COLUMN public.planeacion_areas.fecha_captura IS 'Fecha en que se capturó el inventario de referencia.';

CREATE INDEX IF NOT EXISTS planeacion_areas_planeacion_idx ON public.planeacion_areas (planeacion_id);
CREATE INDEX IF NOT EXISTS planeacion_areas_area_idx ON public.planeacion_areas (area_id);
CREATE INDEX IF NOT EXISTS planeacion_areas_formato_area_idx ON public.planeacion_areas (formato_area_id);

CREATE TRIGGER IF NOT EXISTS planeacion_areas_set_updated_at
  BEFORE UPDATE ON public.planeacion_areas
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ============ planeacion_resultados ============
CREATE TABLE IF NOT EXISTS public.planeacion_resultados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planeacion_id uuid NOT NULL REFERENCES public.planeaciones(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES public.areas_catalogo(id),
  formato_area_id uuid NOT NULL REFERENCES public.formatos_area(id),
  indicador_id uuid REFERENCES public.indicadores(id),
  capacidad_fisica_instalada numeric,
  demanda_actual numeric,
  demanda_incremental numeric,
  demanda_consolidada numeric,
  disponibilidad_proyectada numeric,
  ocupacion_proyectada numeric,
  ampliacion_requerida numeric,
  fecha_calculo timestamptz NOT NULL DEFAULT now(),
  parametros_utilizados jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (planeacion_id, area_id, formato_area_id)
);

COMMENT ON TABLE public.planeacion_resultados IS 'Resultados de dimensionamiento por área y formato (Fase 3).';
COMMENT ON COLUMN public.planeacion_resultados.planeacion_id IS 'FK a planeaciones.id.';
COMMENT ON COLUMN public.planeacion_resultados.area_id IS 'FK a areas_catalogo.id.';
COMMENT ON COLUMN public.planeacion_resultados.formato_area_id IS 'FK a formatos_area.id.';
COMMENT ON COLUMN public.planeacion_resultados.indicador_id IS 'FK a indicadores.id (opcional).';
COMMENT ON COLUMN public.planeacion_resultados.capacidad_fisica_instalada IS 'Capacidad física instalada.';
COMMENT ON COLUMN public.planeacion_resultados.demanda_actual IS 'Demanda poblacional actual.';
COMMENT ON COLUMN public.planeacion_resultados.demanda_incremental IS 'Demanda poblacional nueva/incremental.';
COMMENT ON COLUMN public.planeacion_resultados.demanda_consolidada IS 'Demanda consolidada (actual + incremental).';
COMMENT ON COLUMN public.planeacion_resultados.disponibilidad_proyectada IS 'Disponibilidad proyectada.';
COMMENT ON COLUMN public.planeacion_resultados.ocupacion_proyectada IS 'Porcentaje de ocupación proyectada.';
COMMENT ON COLUMN public.planeacion_resultados.ampliacion_requerida IS 'Ampliación de infraestructura requerida.';
COMMENT ON COLUMN public.planeacion_resultados.fecha_calculo IS 'Fecha en que se calcularon los resultados.';
COMMENT ON COLUMN public.planeacion_resultados.parametros_utilizados IS 'Parámetros y fórmulas usados para reproducibilidad (jsonb).';

CREATE INDEX IF NOT EXISTS planeacion_resultados_planeacion_idx ON public.planeacion_resultados (planeacion_id);
CREATE INDEX IF NOT EXISTS planeacion_resultados_area_idx ON public.planeacion_resultados (area_id);
CREATE INDEX IF NOT EXISTS planeacion_resultados_formato_area_idx ON public.planeacion_resultados (formato_area_id);
CREATE INDEX IF NOT EXISTS planeacion_resultados_indicador_idx ON public.planeacion_resultados (indicador_id);

CREATE TRIGGER IF NOT EXISTS planeacion_resultados_set_updated_at
  BEFORE UPDATE ON public.planeacion_resultados
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ============ RLS ============
ALTER TABLE public.planeacion_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planeacion_resultados ENABLE ROW LEVEL SECURITY;

-- SELECT: derivado de planeaciones
DROP POLICY IF EXISTS planeacion_areas_select ON public.planeacion_areas;
CREATE POLICY planeacion_areas_select
  ON public.planeacion_areas FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.planeaciones p
      WHERE p.id = planeacion_areas.planeacion_id
        AND (
          private.is_rol('superadmin')
          OR private.is_rol('ceo')
          OR private.is_rol('cfo')
          OR private.is_rol('gerente_general')
          OR private.is_rol('gerente_nacional')
          OR private.is_rol('director_nacional')
          OR private.is_rol('profesional_planeacion')
          OR (
            private.is_rol('gerente_regional')
            AND p.responsable_id = auth.uid()
          )
        )
    )
  );

DROP POLICY IF EXISTS planeacion_resultados_select ON public.planeacion_resultados;
CREATE POLICY planeacion_resultados_select
  ON public.planeacion_resultados FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.planeaciones p
      WHERE p.id = planeacion_resultados.planeacion_id
        AND (
          private.is_rol('superadmin')
          OR private.is_rol('ceo')
          OR private.is_rol('cfo')
          OR private.is_rol('gerente_general')
          OR private.is_rol('gerente_nacional')
          OR private.is_rol('director_nacional')
          OR private.is_rol('profesional_planeacion')
          OR (
            private.is_rol('gerente_regional')
            AND p.responsable_id = auth.uid()
          )
        )
    )
  );

-- INSERT/UPDATE/DELETE: solo editores de planeación
DROP POLICY IF EXISTS planeacion_areas_insert_editor ON public.planeacion_areas;
CREATE POLICY planeacion_areas_insert_editor
  ON public.planeacion_areas FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_areas.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS planeacion_resultados_insert_editor ON public.planeacion_resultados;
CREATE POLICY planeacion_resultados_insert_editor
  ON public.planeacion_resultados FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_resultados.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS planeacion_areas_update_editor ON public.planeacion_areas;
CREATE POLICY planeacion_areas_update_editor
  ON public.planeacion_areas FOR UPDATE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_areas.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_areas.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS planeacion_resultados_update_editor ON public.planeacion_resultados;
CREATE POLICY planeacion_resultados_update_editor
  ON public.planeacion_resultados FOR UPDATE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_resultados.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_resultados.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS planeacion_areas_delete_editor ON public.planeacion_areas;
CREATE POLICY planeacion_areas_delete_editor
  ON public.planeacion_areas FOR DELETE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_areas.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS planeacion_resultados_delete_editor ON public.planeacion_resultados;
CREATE POLICY planeacion_resultados_delete_editor
  ON public.planeacion_resultados FOR DELETE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_resultados.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );
