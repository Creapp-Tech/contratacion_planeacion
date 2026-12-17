-- 0059_alter_planeaciones.sql
-- ALTER de la tabla existente `planeaciones` (0 registros, sin uso real).
-- Agrega campos requeridos para planeación con versionamiento y reemplaza RLS permisivo.
-- No operaciones destructivas. No se eliminan columnas legacy existentes.

-- ============ columnas nuevas ============
ALTER TABLE public.planeaciones
  ADD COLUMN IF NOT EXISTS sede_id uuid REFERENCES public.sedes(id),
  ADD COLUMN IF NOT EXISTS responsable_id uuid REFERENCES public.usuarios(id),
  ADD COLUMN IF NOT EXISTS estado text NOT NULL DEFAULT 'borrador'
    CHECK (estado IN ('borrador', 'en_revision', 'aprobada', 'cerrada', 'anulada')),
  ADD COLUMN IF NOT EXISTS version text NOT NULL DEFAULT 'v1.0',
  ADD COLUMN IF NOT EXISTS version_anterior_id uuid REFERENCES public.planeaciones(id),
  ADD COLUMN IF NOT EXISTS descripcion text,
  ADD COLUMN IF NOT EXISTS observaciones text;

COMMENT ON COLUMN public.planeaciones.sede_id IS 'Sede objeto de análisis (FK a sedes.id).';
COMMENT ON COLUMN public.planeaciones.responsable_id IS 'Usuario responsable de la planeación (FK a usuarios.id).';
COMMENT ON COLUMN public.planeaciones.estado IS 'Estado de la planeación: borrador, en_revision, aprobada, cerrada, anulada.';
COMMENT ON COLUMN public.planeaciones.version IS 'Versión alfanumérica de la planeación (ej. v1.0, 2026-Q1).';
COMMENT ON COLUMN public.planeaciones.version_anterior_id IS 'Versión previa de la misma planeación (self-FK).';
COMMENT ON COLUMN public.planeaciones.descripcion IS 'Objetivo de la planeación.';
COMMENT ON COLUMN public.planeaciones.observaciones IS 'Información adicional.';

-- ============ índices ============
CREATE INDEX IF NOT EXISTS planeaciones_sede_idx ON public.planeaciones (sede_id);
CREATE INDEX IF NOT EXISTS planeaciones_responsable_idx ON public.planeaciones (responsable_id);
CREATE INDEX IF NOT EXISTS planeaciones_estado_idx ON public.planeaciones (estado);
CREATE INDEX IF NOT EXISTS planeaciones_version_anterior_idx ON public.planeaciones (version_anterior_id);
CREATE INDEX IF NOT EXISTS planeaciones_created_at_idx ON public.planeaciones (fecha_creacion);

-- ============ trigger updated_at ============
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'planeaciones' AND column_name = 'updated_at'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger WHERE tgname = 'planeaciones_set_updated_at'
    ) THEN
      CREATE TRIGGER planeaciones_set_updated_at
        BEFORE UPDATE ON public.planeaciones
        FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
    END IF;
  END IF;
END $$;

-- ============ RLS: reemplazar permisivo por restringido ============
ALTER TABLE public.planeaciones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS planeaciones_select_authenticated ON public.planeaciones;
DROP POLICY IF EXISTS planeaciones_insert_authenticated ON public.planeaciones;
DROP POLICY IF EXISTS planeaciones_update_authenticated ON public.planeaciones;
DROP POLICY IF EXISTS planeaciones_delete_authenticated ON public.planeaciones;

-- SELECT: roles de planeación ven todas (ver todo) o solo las de su regional (gerente_regional)
CREATE POLICY planeaciones_select_roles_planeacion
  ON public.planeaciones FOR SELECT
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR private.is_rol('ceo')
    OR private.is_rol('cfo')
    OR private.is_rol('gerente_general')
    OR private.is_rol('gerente_nacional')
    OR private.is_rol('director_nacional')
    OR private.is_rol('profesional_planeacion')
    OR (
      private.is_rol('gerente_regional')
      AND responsable_id = auth.uid()
    )
    OR (
      private.is_rol('gerente_regional')
      AND EXISTS (
        SELECT 1 FROM public.usuarios u
        WHERE u.id = auth.uid() AND u.rol::text = 'gerente_regional'
          AND u.regional_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM public.sedes s
            WHERE s.id = planeaciones.sede_id
              AND s.regional = (
                SELECT r.nombre FROM public.regionales r WHERE r.id = u.regional_id
              )
          )
      )
    )
  );

-- INSERT/UPDATE/DELETE: solo superadmin o gerente_regional (dueño o alcance regional)
CREATE POLICY planeaciones_insert_editor
  ON public.planeaciones FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND responsable_id = auth.uid()
    )
  );

CREATE POLICY planeaciones_update_editor
  ON public.planeaciones FOR UPDATE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND responsable_id = auth.uid()
    )
  )
  WITH CHECK (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND responsable_id = auth.uid()
    )
  );

CREATE POLICY planeaciones_delete_editor
  ON public.planeaciones FOR DELETE
  TO authenticated
  USING (
    private.is_rol('superadmin')
    OR (
      private.is_rol('gerente_regional')
      AND responsable_id = auth.uid()
    )
  );
