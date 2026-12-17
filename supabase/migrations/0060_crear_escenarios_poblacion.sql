-- 0060_crear_escenarios_poblacion.sql
-- Crea `escenarios_poblacion` y `planeacion_poblacion` para desglose de población
-- por asegurador y régimen, con snapshots de población actual/nueva/consolidada.
-- No operaciones destructivas.

-- ============ escenarios_poblacion ============
CREATE TABLE IF NOT EXISTS public.escenarios_poblacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planeacion_id uuid NOT NULL REFERENCES public.planeaciones(id) ON DELETE CASCADE,
  tipo_escenario text NOT NULL
    CHECK (tipo_escenario IN ('actual', 'nueva', 'consolidada')),
  descripcion text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (planeacion_id, tipo_escenario)
);

COMMENT ON TABLE public.escenarios_poblacion IS 'Tipos de escenario de población por planeación (actual, nueva, consolidada).';
COMMENT ON COLUMN public.escenarios_poblacion.planeacion_id IS 'FK a planeaciones.id.';
COMMENT ON COLUMN public.escenarios_poblacion.tipo_escenario IS 'Tipo de escenario: actual, nueva o consolidada.';
COMMENT ON COLUMN public.escenarios_poblacion.descripcion IS 'Descripción del escenario.';

CREATE INDEX IF NOT EXISTS escenarios_poblacion_planeacion_idx ON public.escenarios_poblacion (planeacion_id);
CREATE INDEX IF NOT EXISTS escenarios_poblacion_tipo_idx ON public.escenarios_poblacion (tipo_escenario);

CREATE TRIGGER IF NOT EXISTS escenarios_poblacion_set_updated_at
  BEFORE UPDATE ON public.escenarios_poblacion
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ============ planeacion_poblacion ============
CREATE TABLE IF NOT EXISTS public.planeacion_poblacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planeacion_id uuid NOT NULL REFERENCES public.planeaciones(id) ON DELETE CASCADE,
  escenario_id uuid NOT NULL REFERENCES public.escenarios_poblacion(id) ON DELETE CASCADE,
  asegurador_eps_id uuid NOT NULL REFERENCES public.aseguradores_eps(id),
  regimen_id uuid NOT NULL REFERENCES public.regimenes(id),
  poblacion_activa integer NOT NULL DEFAULT 0 CHECK (poblacion_activa >= 0),
  poblacion_nueva integer NOT NULL DEFAULT 0 CHECK (poblacion_nueva >= 0),
  poblacion_consolidada integer NOT NULL DEFAULT 0 CHECK (poblacion_consolidada >= 0),
  fecha_corte date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (planeacion_id, escenario_id, asegurador_eps_id, regimen_id)
);

COMMENT ON TABLE public.planeacion_poblacion IS 'Desglose de población por asegurador y régimen para cada escenario de planeación.';
COMMENT ON COLUMN public.planeacion_poblacion.planeacion_id IS 'FK a planeaciones.id.';
COMMENT ON COLUMN public.planeacion_poblacion.escenario_id IS 'FK a escenarios_poblacion.id.';
COMMENT ON COLUMN public.planeacion_poblacion.asegurador_eps_id IS 'FK a aseguradores_eps.id.';
COMMENT ON COLUMN public.planeacion_poblacion.regimen_id IS 'FK a regimenes.id.';
COMMENT ON COLUMN public.planeacion_poblacion.poblacion_activa IS 'Población actual (snapshot de poblacion_aseguradora).';
COMMENT ON COLUMN public.planeacion_poblacion.poblacion_nueva IS 'Población nueva (editable dentro de la planeación).';
COMMENT ON COLUMN public.planeacion_poblacion.poblacion_consolidada IS 'Población consolidada (activa + nueva, calculada).';
COMMENT ON COLUMN public.planeacion_poblacion.fecha_corte IS 'Fecha de corte de la población de referencia.';

CREATE INDEX IF NOT EXISTS planeacion_poblacion_planeacion_idx ON public.planeacion_poblacion (planeacion_id);
CREATE INDEX IF NOT EXISTS planeacion_poblacion_escenario_idx ON public.planeacion_poblacion (escenario_id);
CREATE INDEX IF NOT EXISTS planeacion_poblacion_asegurador_idx ON public.planeacion_poblacion (asegurador_eps_id);
CREATE INDEX IF NOT EXISTS planeacion_poblacion_regimen_idx ON public.planeacion_poblacion (regimen_id);

CREATE TRIGGER IF NOT EXISTS planeacion_poblacion_set_updated_at
  BEFORE UPDATE ON public.planeacion_poblacion
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ============ RLS ============
ALTER TABLE public.escenarios_poblacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planeacion_poblacion ENABLE ROW LEVEL SECURITY;

-- SELECT: derivado de planeaciones (roles de planeación)
DROP POLICY IF EXISTS escenarios_poblacion_select ON public.escenarios_poblacion;
CREATE POLICY escenarios_poblacion_select
  ON public.escenarios_poblacion FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.planeaciones p
      WHERE p.id = escenarios_poblacion.planeacion_id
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

DROP POLICY IF EXISTS planeacion_poblacion_select ON public.planeacion_poblacion;
CREATE POLICY planeacion_poblacion_select
  ON public.planeacion_poblacion FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.planeaciones p
      WHERE p.id = planeacion_poblacion.planeacion_id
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
DROP POLICY IF EXISTS escenarios_poblacion_insert_editor ON public.escenarios_poblacion;
CREATE POLICY escenarios_poblacion_insert_editor
  ON public.escenarios_poblacion FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = escenarios_poblacion.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS planeacion_poblacion_insert_editor ON public.planeacion_poblacion;
CREATE POLICY planeacion_poblacion_insert_editor
  ON public.planeacion_poblacion FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_poblacion.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS escenarios_poblacion_update_editor ON public.escenarios_poblacion;
CREATE POLICY escenarios_poblacion_update_editor
  ON public.escenarios_poblacion FOR UPDATE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = escenarios_poblacion.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = escenarios_poblacion.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS planeacion_poblacion_update_editor ON public.planeacion_poblacion;
CREATE POLICY planeacion_poblacion_update_editor
  ON public.planeacion_poblacion FOR UPDATE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_poblacion.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_poblacion.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS escenarios_poblacion_delete_editor ON public.escenarios_poblacion;
CREATE POLICY escenarios_poblacion_delete_editor
  ON public.escenarios_poblacion FOR DELETE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = escenarios_poblacion.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS planeacion_poblacion_delete_editor ON public.planeacion_poblacion;
CREATE POLICY planeacion_poblacion_delete_editor
  ON public.planeacion_poblacion FOR DELETE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.planeaciones p
        WHERE p.id = planeacion_poblacion.planeacion_id AND p.responsable_id = auth.uid()
      )
    )
  );
