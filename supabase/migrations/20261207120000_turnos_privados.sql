-- Los turnos tienen nombre, WhatsApp y email de los clientes, así que el público
-- ya no puede leerlos ni insertarlos directo. La reserva pasa por dos funciones:
--   horarios_ocupados: devuelve solo hora y duración de los turnos de un profesional en un día.
--   reservar_turno: valida todo en la base y crea el turno.

DROP POLICY IF EXISTS "Permitir lectura pública de turnos" ON public.turnos;
DROP POLICY IF EXISTS "Permitir inserción pública de turnos" ON public.turnos;
DROP POLICY IF EXISTS "Clientes pueden crear turnos" ON public.turnos;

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
