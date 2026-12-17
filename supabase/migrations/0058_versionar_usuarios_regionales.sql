-- 0058_versionar_usuarios_regionales.sql
-- Versiona las tablas `usuarios` y `regionales` (existentes en Supabase, sin migración).
-- Necesario para que `planeaciones.responsable_id` tenga FK versionada y para alcance regional.
-- Patrón idempotente: no operaciones destructivas.

-- ============ enums (idempotentes via DO block) ============
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'usuario_rol') THEN
    CREATE TYPE public.usuario_rol AS ENUM (
      'superadmin', 'ceo', 'cfo', 'gerente_general', 'gerente_nacional',
      'director_nacional', 'gerente_regional', 'analista_contratacion',
      'juridica', 'profesional_planeacion'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'usuario_estado') THEN
    CREATE TYPE public.usuario_estado AS ENUM ('activo', 'inactivo');
  END IF;
END $$;

-- ============ regionales ============
CREATE TABLE IF NOT EXISTS public.regionales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.regionales IS 'Regionales para alcance de usuarios.';
COMMENT ON COLUMN public.regionales.nombre IS 'Nombre de la regional.';

CREATE INDEX IF NOT EXISTS regionales_nombre_idx ON public.regionales (nombre);

CREATE TRIGGER IF NOT EXISTS regionales_set_updated_at
  BEFORE UPDATE ON public.regionales
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ============ usuarios ============
CREATE TABLE IF NOT EXISTS public.usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  telefono text,
  nombre_completo text NOT NULL,
  rol public.usuario_rol NOT NULL,
  estado public.usuario_estado NOT NULL DEFAULT 'activo'::public.usuario_estado,
  regional_id uuid REFERENCES public.regionales(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.usuarios IS 'Perfiles de usuario (auth + rol + regional).';
COMMENT ON COLUMN public.usuarios.email IS 'Correo electrónico del usuario.';
COMMENT ON COLUMN public.usuarios.rol IS 'Rol del usuario (enum usuario_rol).';
COMMENT ON COLUMN public.usuarios.estado IS 'Estado del usuario (enum usuario_estado).';
COMMENT ON COLUMN public.usuarios.regional_id IS 'Regional de alcance del usuario.';

CREATE INDEX IF NOT EXISTS usuarios_email_idx ON public.usuarios (email);
CREATE INDEX IF NOT EXISTS usuarios_rol_idx ON public.usuarios (rol);
CREATE INDEX IF NOT EXISTS usuarios_estado_idx ON public.usuarios (estado);
CREATE INDEX IF NOT EXISTS usuarios_regional_id_idx ON public.usuarios (regional_id);

CREATE TRIGGER IF NOT EXISTS usuarios_set_updated_at
  BEFORE UPDATE ON public.usuarios
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ============ RLS ============
ALTER TABLE public.regionales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS regionales_select_authenticated ON public.regionales;
CREATE POLICY regionales_select_authenticated
  ON public.regionales FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS usuarios_select_self ON public.usuarios;
CREATE POLICY usuarios_select_self
  ON public.usuarios FOR SELECT
  TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS usuarios_select_superadmin ON public.usuarios;
CREATE POLICY usuarios_select_superadmin
  ON public.usuarios FOR SELECT
  TO authenticated
  USING (private.is_rol('superadmin'));

-- Escritura solo superadmin (gestionada vía Server Actions con service_role cuando sea necesario)
DROP POLICY IF EXISTS usuarios_insert_superadmin ON public.usuarios;
CREATE POLICY usuarios_insert_superadmin
  ON public.usuarios FOR INSERT
  TO authenticated
  WITH CHECK (private.is_rol('superadmin'));

DROP POLICY IF EXISTS usuarios_update_superadmin ON public.usuarios;
CREATE POLICY usuarios_update_superadmin
  ON public.usuarios FOR UPDATE
  TO authenticated
  USING (private.is_rol('superadmin'))
  WITH CHECK (private.is_rol('superadmin'));

DROP POLICY IF EXISTS usuarios_delete_superadmin ON public.usuarios;
CREATE POLICY usuarios_delete_superadmin
  ON public.usuarios FOR DELETE
  TO authenticated
  USING (private.is_rol('superadmin'));
