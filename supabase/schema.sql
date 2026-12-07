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

-- Reserva pública: el cliente no lee ni inserta turnos directo, pasa por estas funciones.
CREATE OR REPLACE FUNCTION public.horarios_ocupados(
    p_profesional uuid,
    p_fecha date,
    p_excluir uuid DEFAULT NULL
)
RETURNS TABLE (hora time, duracion_minutos integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT t.hora, coalesce(s.duracion_minutos, 30)
    FROM turnos t
    LEFT JOIN servicios s ON s.id = t.servicio_id
    WHERE t.profesional_id = p_profesional
      AND t.fecha = p_fecha
      AND t.estado <> 'cancelado'
      AND (p_excluir IS NULL OR t.id <> p_excluir)
    ORDER BY t.hora;
$$;

CREATE OR REPLACE FUNCTION public.reservar_turno(
    p_servicio uuid,
    p_profesional uuid,
    p_fecha date,
    p_hora time,
    p_nombre text,
    p_whatsapp text,
    p_email text,
    p_notas text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_ahora timestamp := now() AT TIME ZONE 'America/Argentina/Buenos_Aires';
    v_duracion integer;
    v_fin time;
    v_horario configuracion_horarios%ROWTYPE;
    v_id uuid;
BEGIN
    IF length(trim(coalesce(p_nombre, ''))) < 3 OR length(p_nombre) > 60 THEN
        RAISE EXCEPTION 'Nombre inválido' USING ERRCODE = '22023';
    END IF;
    IF length(coalesce(p_whatsapp, '')) > 30 OR length(coalesce(p_email, '')) > 100
       OR length(coalesce(p_notas, '')) > 200 THEN
        RAISE EXCEPTION 'Datos demasiado largos' USING ERRCODE = '22023';
    END IF;

    IF p_fecha < v_ahora::date OR (p_fecha = v_ahora::date AND p_hora <= v_ahora::time) THEN
        RAISE EXCEPTION 'No se puede reservar en un horario pasado' USING ERRCODE = '22023';
    END IF;

    SELECT duracion_minutos INTO v_duracion FROM servicios WHERE id = p_servicio AND activo;
    IF v_duracion IS NULL THEN
        RAISE EXCEPTION 'Servicio no disponible' USING ERRCODE = '22023';
    END IF;
    PERFORM 1 FROM profesionales WHERE id = p_profesional AND activo;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profesional no disponible' USING ERRCODE = '22023';
    END IF;

    v_fin := p_hora + make_interval(mins => v_duracion);

    SELECT * INTO v_horario FROM configuracion_horarios
    WHERE dia_semana = extract(dow FROM p_fecha) AND activo;
    IF NOT FOUND OR p_hora < v_horario.hora_inicio OR v_fin > v_horario.hora_fin OR v_fin <= p_hora THEN
        RAISE EXCEPTION 'Fuera del horario de atención' USING ERRCODE = '22023';
    END IF;

    -- Una reserva a la vez por profesional y día, para que dos clientes no tomen el mismo hueco.
    PERFORM pg_advisory_xact_lock(hashtext(p_profesional::text || p_fecha::text));

    PERFORM 1 FROM bloqueos_horarios
    WHERE profesional_id = p_profesional AND fecha = p_fecha
      AND p_hora < hora_fin AND v_fin > hora_inicio;
    IF FOUND THEN
        RAISE EXCEPTION 'Conflicto de horario: el profesional no atiende en ese horario' USING ERRCODE = '23505';
    END IF;

    PERFORM 1 FROM horarios_ocupados(p_profesional, p_fecha) o
    WHERE p_hora < o.hora + make_interval(mins => o.duracion_minutos) AND v_fin > o.hora;
    IF FOUND THEN
        RAISE EXCEPTION 'Conflicto de horario: el slot ya no está disponible' USING ERRCODE = '23505';
    END IF;

    INSERT INTO turnos (servicio_id, profesional_id, fecha, hora, nombre, whatsapp, email, notas, estado)
    VALUES (p_servicio, p_profesional, p_fecha, p_hora, trim(p_nombre), p_whatsapp, p_email,
            nullif(trim(coalesce(p_notas, '')), ''), 'pendiente')
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.horarios_ocupados(uuid, date, uuid) FROM public;
REVOKE ALL ON FUNCTION public.reservar_turno(uuid, uuid, date, time, text, text, text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.horarios_ocupados(uuid, date, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reservar_turno(uuid, uuid, date, time, text, text, text, text) TO anon, authenticated;
