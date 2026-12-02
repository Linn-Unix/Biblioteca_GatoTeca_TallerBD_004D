-- Practica ET: resumen de prestamos por socio.
-- Requiere ejecutar primero 01_gatoteca_init.sql, 02_objetos_apoyo.sql,
-- packages/pkg_gatoteca.sql y triggers/tgr_gatoteca.sql.
-- Este script solo consulta datos; no inserta, actualiza ni elimina filas.
SET SERVEROUTPUT ON SIZE UNLIMITED

DECLARE
    TYPE t_estado_list IS VARRAY(3) OF VARCHAR2(10);
    TYPE t_contador_list IS VARRAY(3) OF PLS_INTEGER;

    TYPE t_socio_record IS RECORD (
        id_socio socio.id_socio%TYPE,
        nombre   socio.nombre%TYPE,
        apellido socio.apellido%TYPE
    );

    TYPE t_prestamo_record IS RECORD (
        id_prestamo       prestamo.id_prestamo%TYPE,
        titulo            libro.titulo%TYPE,
        fecha_prestamo    prestamo.fecha_prestamo%TYPE,
        fecha_estimada    prestamo.fecha_devolucion_estimada%TYPE,
        fecha_real        prestamo.fecha_devolucion_real%TYPE,
        multa_registrada  multa.monto%TYPE
    );

    e_rango_fechas_invalido EXCEPTION;

    v_estados t_estado_list := t_estado_list('VENCIDO', 'AL_DIA', 'DEVUELTO');
    v_contadores t_contador_list := t_contador_list(0, 0, 0);
    v_socio t_socio_record;
    v_prestamo t_prestamo_record;
    v_id_socio_filtro socio.id_socio%TYPE := NULL;
    v_fecha_inicio DATE := TRUNC(SYSDATE) - 365;
    v_fecha_fin DATE := TRUNC(SYSDATE) + 1;
    v_estado VARCHAR2(10);
    v_multa_calculada NUMBER;
    v_total_prestamos PLS_INTEGER;
    v_socios_procesados PLS_INTEGER := 0;
    v_i PLS_INTEGER;

    CURSOR c_socios (p_id_socio IN socio.id_socio%TYPE) IS
        SELECT s.id_socio, s.nombre, s.apellido
          FROM socio s
         WHERE p_id_socio IS NULL
            OR s.id_socio = p_id_socio
         ORDER BY s.apellido, s.nombre;

    CURSOR c_prestamos (
        p_id_socio IN prestamo.id_socio%TYPE,
        p_fecha_inicio IN DATE,
        p_fecha_fin IN DATE
    ) IS
        SELECT p.id_prestamo,
               l.titulo,
               p.fecha_prestamo,
               p.fecha_devolucion_estimada,
               p.fecha_devolucion_real,
               NVL(m.monto, 0) AS multa_registrada
          FROM prestamo p
          JOIN ejemplar e ON e.id_ejemplar = p.id_ejemplar
          JOIN libro l ON l.id_libro = e.id_libro
          LEFT JOIN multa m ON m.id_prestamo = p.id_prestamo
         WHERE p.id_socio = p_id_socio
           AND p.fecha_prestamo >= p_fecha_inicio
           AND p.fecha_prestamo < p_fecha_fin
         ORDER BY p.fecha_prestamo, p.id_prestamo;
BEGIN
    IF v_fecha_inicio IS NULL
       OR v_fecha_fin IS NULL
       OR TRUNC(v_fecha_inicio) >= TRUNC(v_fecha_fin) THEN
        RAISE e_rango_fechas_invalido;
    END IF;

    DBMS_OUTPUT.PUT_LINE('RESUMEN DE PRESTAMOS POR SOCIO');
    DBMS_OUTPUT.PUT_LINE('Periodo: ' || TO_CHAR(v_fecha_inicio, 'DD/MM/YYYY')
                         || ' al ' || TO_CHAR(v_fecha_fin - 1, 'DD/MM/YYYY'));

    OPEN c_socios(v_id_socio_filtro);
    LOOP
        FETCH c_socios INTO v_socio;
        EXIT WHEN c_socios%NOTFOUND;

        v_socios_procesados := v_socios_procesados + 1;
        v_total_prestamos := 0;
        v_contadores := t_contador_list(0, 0, 0);

        DBMS_OUTPUT.PUT_LINE(CHR(10) || 'Socio: ' || v_socio.nombre || ' '
                             || v_socio.apellido || ' (ID ' || v_socio.id_socio || ')');

        OPEN c_prestamos(v_socio.id_socio, v_fecha_inicio, v_fecha_fin);
        LOOP
            FETCH c_prestamos INTO v_prestamo;
            EXIT WHEN c_prestamos%NOTFOUND;

            v_total_prestamos := v_total_prestamos + 1;
            IF v_prestamo.fecha_real IS NOT NULL THEN
                v_estado := 'DEVUELTO';
            ELSIF TRUNC(v_prestamo.fecha_estimada) < TRUNC(SYSDATE) THEN
                v_estado := 'VENCIDO';
            ELSE
                v_estado := 'AL_DIA';
            END IF;

            FOR v_i IN 1 .. v_estados.COUNT LOOP
                IF v_estados(v_i) = v_estado THEN
                    v_contadores(v_i) := v_contadores(v_i) + 1;
                    EXIT;
                END IF;
            END LOOP;

            v_multa_calculada :=
                pkg_gatoteca.fn_calcular_multa(v_prestamo.id_prestamo);

            DBMS_OUTPUT.PUT_LINE(
                '  Prestamo ' || v_prestamo.id_prestamo
                || ' | ' || v_prestamo.titulo
                || ' | Estado: ' || v_estado
                || ' | Multa registrada: $' || v_prestamo.multa_registrada
                || ' | Multa calculada: $' || v_multa_calculada
            );
        END LOOP;
        CLOSE c_prestamos;

        IF v_total_prestamos = 0 THEN
            DBMS_OUTPUT.PUT_LINE('  Sin prestamos en el periodo.');
        END IF;

        FOR v_i IN 1 .. v_estados.COUNT LOOP
            DBMS_OUTPUT.PUT_LINE('  Total ' || v_estados(v_i) || ': '
                                 || v_contadores(v_i));
        END LOOP;
    END LOOP;
    CLOSE c_socios;

    IF v_socios_procesados = 0 THEN
        DBMS_OUTPUT.PUT_LINE('No se encontraron socios para el filtro indicado.');
    END IF;
EXCEPTION
    WHEN e_rango_fechas_invalido THEN
        IF c_socios%ISOPEN THEN
            CLOSE c_socios;
        END IF;
        DBMS_OUTPUT.PUT_LINE('Error: el rango de fechas debe estar completo '
                             || 'y la fecha inicial debe ser anterior a la final.');
END;
/

-- Pruebas controladas de excepciones. No modifican datos.
DECLARE
    e_rango_fechas_invalido EXCEPTION;
    v_fecha_inicio DATE := TRUNC(SYSDATE);
    v_fecha_fin DATE := TRUNC(SYSDATE) - 1;
    v_nombre socio.nombre%TYPE;
BEGIN
    BEGIN
        IF v_fecha_inicio >= v_fecha_fin THEN
            RAISE e_rango_fechas_invalido;
        END IF;
    EXCEPTION
        WHEN e_rango_fechas_invalido THEN
            DBMS_OUTPUT.PUT_LINE(
                'Prueba OK: se capturo la excepcion propia de rango invalido.'
            );
    END;

    BEGIN
        SELECT s.nombre
          INTO v_nombre
          FROM socio s
         WHERE 1 = 0;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            DBMS_OUTPUT.PUT_LINE(
                'Prueba OK: se capturo NO_DATA_FOUND en la consulta de ejemplo.'
            );
    END;
END;
/
