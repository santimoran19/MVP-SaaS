-- Esquema de la base de TurnoApp (tablas propias de la app en Supabase).
-- Se corre una vez en el SQL editor de un proyecto nuevo.

CREATE TABLE public.bloqueos_horarios (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profesional_id uuid,
    fecha date NOT NULL,
    hora_inicio time without time zone NOT NULL,
    hora_fin time without time zone NOT NULL,
    motivo text DEFAULT ''::text,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.profesionales (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre text NOT NULL,
    especialidad text,
    activo boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.servicios (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre text NOT NULL,
    descripcion text,
    duracion_minutos integer NOT NULL,
    precio numeric(10,2) DEFAULT 0 NOT NULL,
    activo boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT servicios_duracion_minutos_check CHECK ((duracion_minutos >= 15))
);

CREATE TABLE public.turnos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profesional_id uuid,
    servicio_id uuid,
    nombre text NOT NULL,
    whatsapp text,
    notas text,
    fecha date NOT NULL,
    hora time without time zone NOT NULL,
    estado text DEFAULT 'pendiente'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    email text,
    CONSTRAINT turnos_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'confirmado'::text, 'cancelado'::text, 'completado'::text])))
);

ALTER TABLE ONLY public.bloqueos_horarios
    ADD CONSTRAINT bloqueos_horarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.profesionales
    ADD CONSTRAINT profesionales_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.servicios
    ADD CONSTRAINT servicios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.turnos
    ADD CONSTRAINT turnos_pkey PRIMARY KEY (id);

CREATE INDEX idx_turnos_estado ON public.turnos USING btree (estado);

CREATE INDEX idx_turnos_fecha ON public.turnos USING btree (fecha);

CREATE UNIQUE INDEX idx_turnos_no_solapamiento ON public.turnos USING btree (profesional_id, fecha, hora) WHERE (estado <> 'cancelado'::text);

CREATE INDEX idx_turnos_profesional_fecha ON public.turnos USING btree (profesional_id, fecha);

ALTER TABLE ONLY public.bloqueos_horarios
    ADD CONSTRAINT bloqueos_horarios_profesional_id_fkey FOREIGN KEY (profesional_id) REFERENCES public.profesionales(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.turnos
    ADD CONSTRAINT turnos_profesional_id_fkey FOREIGN KEY (profesional_id) REFERENCES public.profesionales(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.turnos
    ADD CONSTRAINT turnos_servicio_id_fkey FOREIGN KEY (servicio_id) REFERENCES public.servicios(id) ON DELETE SET NULL;

CREATE POLICY "Admin full access profesionales" ON public.profesionales USING ((auth.role() = 'authenticated'::text));

CREATE POLICY "Admin full access servicios" ON public.servicios USING ((auth.role() = 'authenticated'::text));

CREATE POLICY "Admin full access turnos" ON public.turnos USING ((auth.role() = 'authenticated'::text));

CREATE POLICY "Admin tiene control total" ON public.turnos TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Admin write" ON public.bloqueos_horarios USING ((auth.role() = 'authenticated'::text));

CREATE POLICY "Clientes pueden crear turnos" ON public.turnos FOR INSERT WITH CHECK (true);

CREATE POLICY "Permitir inserción pública de turnos" ON public.turnos FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "Permitir lectura pública de turnos" ON public.turnos FOR SELECT TO anon USING (true);

CREATE POLICY "Profesionales públicos" ON public.profesionales FOR SELECT USING ((activo = true));

CREATE POLICY "Public read" ON public.bloqueos_horarios FOR SELECT USING (true);

CREATE POLICY "Servicios públicos" ON public.servicios FOR SELECT USING ((activo = true));

ALTER TABLE public.bloqueos_horarios ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profesionales ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.servicios ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.turnos ENABLE ROW LEVEL SECURITY;

-- Horario de atención del negocio, una fila por día (0 = domingo).
CREATE TABLE public.configuracion_horarios (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    dia_semana integer NOT NULL UNIQUE CHECK (dia_semana BETWEEN 0 AND 6),
    hora_inicio time without time zone NOT NULL DEFAULT '09:00',
    hora_fin time without time zone NOT NULL DEFAULT '18:00',
    activo boolean NOT NULL DEFAULT true
);

INSERT INTO public.configuracion_horarios (dia_semana, activo)
SELECT d, d BETWEEN 1 AND 6 FROM generate_series(0, 6) AS d;

ALTER TABLE public.configuracion_horarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Horarios públicos" ON public.configuracion_horarios FOR SELECT USING (true);

CREATE POLICY "Admin edita horarios" ON public.configuracion_horarios TO authenticated USING (true) WITH CHECK (true);
