-- =====================================================================
-- pkg_reportes_gatoteca.sql
-- Entrega Final Transversal - GatoTeca
--
-- Demuestra:
--   * Tipos compuestos RECORD y VARRAY.
--   * Cursores explicitos con parametros.
--   * Loops anidados.
--   * Excepciones predefinidas y definidas por el usuario.
--   * Generacion de JSON para la coleccion NoSQL reportes_consumo.
--
-- Orden de ejecucion:
--   01_gatoteca_init.sql -> 02_objetos_apoyo.sql -> 03_ef_esquema.sql
--   -> pkg_gatoteca.sql -> pkg_reportes_gatoteca.sql
-- =====================================================================

-- ===================== ESPECIFICACION =====================
CREATE OR REPLACE PACKAGE pkg_reportes_gatoteca AS

    -- ===== Tipos compuestos publicos =====
    TYPE t_gato_rec IS RECORD (
        id_gato       gato.id_gato%TYPE,
        nombre        gato.nombre%TYPE,
        nombre_raza   raza.nombre%TYPE,
        sexo          gato.sexo%TYPE,
        fecha_llegada gato.fecha_llegada%TYPE,
        estado        gato.estado_biblioteca%TYPE
    );

    TYPE t_gatos_varray IS VARRAY(50) OF t_gato_rec;

    -- ===== Excepciones definidas por el usuario =====
    e_sin_gatos         EXCEPTION;
    e_sin_consumo       EXCEPTION;
    e_periodo_invalido  EXCEPTION;
    e_reporte_duplicado EXCEPTION;
    PRAGMA EXCEPTION_INIT(e_reporte_duplicado, -20002);

    -- ===== API publica =====

    -- Devuelve un VARRAY de registros para una raza.
    FUNCTION fn_gatos_por_raza (
        p_raza IN VARCHAR2
    ) RETURN t_gatos_varray;

    -- Devuelve un RECORD completo de un gato por nombre.
    FUNCTION fn_gato_por_nombre (
        p_nombre IN VARCHAR2
    ) RETURN t_gato_rec;

    -- Promedio protegido contra division por cero.
    FUNCTION fn_promedio_seguro (
        p_total    IN NUMBER,
        p_cantidad IN NUMBER
    ) RETURN NUMBER;

    -- Genera el reporte de consumo para un periodo.
    PROCEDURE sp_generar_reporte_consumo (
        p_fecha_inicio IN DATE,
        p_fecha_fin    IN DATE,
        p_id_raza      IN NUMBER DEFAULT NULL
    );

    -- Genera el documento JSON de perfil de un gato.
    FUNCTION fn_json_perfil_gato (
        p_id_gato IN NUMBER
    ) RETURN CLOB;

    -- Encola un reporte para sincronizarlo con MongoDB.
    PROCEDURE sp_encolar_reporte (
        p_id_reporte IN NUMBER,
        p_operacion  IN VARCHAR2 DEFAULT 'INSERT'
    );

    -- Marca una fila de la cola como enviada o con error.
    PROCEDURE sp_marcar_sincronizado (
        p_id_sync IN NUMBER,
        p_estado  IN VARCHAR2 DEFAULT 'ENVIADO',
        p_error   IN VARCHAR2 DEFAULT NULL
    );

END pkg_reportes_gatoteca;
/

-- ===================== CUERPO =====================
CREATE OR REPLACE PACKAGE BODY pkg_reportes_gatoteca AS

    -- ===== Constantes privadas =====
    c_estado_activo CONSTANT gato.estado_biblioteca%TYPE := 'ACTIVO';

    -- ===== Cursores explicitos con parametros =====
    CURSOR c_gatos (p_id_raza NUMBER, p_estado VARCHAR2) IS
        SELECT g.id_gato,
               g.nombre,
               r.nombre AS raza,
               g.sexo,
               g.fecha_llegada,
               g.estado_biblioteca
          FROM gato g
          JOIN raza r ON r.id_raza = g.id_raza
         WHERE (p_id_raza IS NULL OR g.id_raza = p_id_raza)
           AND g.estado_biblioteca = p_estado
         ORDER BY g.id_gato;

    CURSOR c_consumo (p_id_gato NUMBER, p_fecha_inicio DATE, p_fecha_fin DATE) IS
        SELECT a.id_alimentacion,
               a.fecha,
               a.cantidad,
               al.nombre AS alimento,
               al.precio,
               a.cantidad * al.precio AS subtotal
          FROM alimentacion a
          JOIN alimento al ON al.id_alimento = a.id_alimento
         WHERE a.id_gato = p_id_gato
           AND TRUNC(a.fecha) BETWEEN TRUNC(p_fecha_inicio) AND TRUNC(p_fecha_fin)
         ORDER BY a.fecha;

    -- ===== Helpers privados =====
    FUNCTION fn_promedio (p_total NUMBER, p_cantidad NUMBER) RETURN NUMBER IS
    BEGIN
        RETURN p_total / p_cantidad;
    EXCEPTION
        WHEN ZERO_DIVIDE THEN
            RETURN 0;
    END fn_promedio;

    PROCEDURE validar_periodo (p_inicio DATE, p_fin DATE) IS
    BEGIN
        IF p_inicio IS NULL OR p_fin IS NULL THEN
            RAISE e_periodo_invalido;
        ELSIF p_fin < p_inicio THEN
            RAISE e_periodo_invalido;
        END IF;
    END validar_periodo;

    FUNCTION fn_estado_salud (p_id_gato NUMBER) RETURN VARCHAR2 IS
        v_tiene_salud NUMBER;
        v_cronicas    NUMBER;
        v_activas     NUMBER;
    BEGIN
        SELECT COUNT(*) INTO v_tiene_salud
          FROM salud_gato
         WHERE id_gato = p_id_gato;

        IF v_tiene_salud = 0 THEN
            RETURN 'SIN_DATOS';
        END IF;

        SELECT COUNT(*) INTO v_cronicas
          FROM patologia_gato
         WHERE id_gato = p_id_gato
           AND tipo = 'CRONICA';

        IF v_cronicas > 0 THEN
            RETURN 'CRONICO';
        END IF;

        SELECT COUNT(*) INTO v_activas
          FROM patologia_gato
         WHERE id_gato = p_id_gato
           AND estado = 'ACTIVA';

        IF v_activas > 0 THEN
            RETURN 'EN_TRATAMIENTO';
        END IF;

        RETURN 'SANO';
    END fn_estado_salud;

    -- ===== Funciones publicas =====
    FUNCTION fn_gatos_por_raza (p_raza IN VARCHAR2) RETURN t_gatos_varray IS
        v_arr t_gatos_varray := t_gatos_varray();
        v_rec t_gato_rec;
    BEGIN
        FOR r IN (SELECT g.id_gato,
                         g.nombre,
                         r2.nombre AS raza,
                         g.sexo,
                         g.fecha_llegada,
                         g.estado_biblioteca
                    FROM gato g
                    JOIN raza r2 ON r2.id_raza = g.id_raza
                   WHERE UPPER(r2.nombre) = UPPER(p_raza)
                   ORDER BY g.id_gato) LOOP
            v_rec.id_gato       := r.id_gato;
            v_rec.nombre        := r.nombre;
            v_rec.nombre_raza   := r.raza;
            v_rec.sexo          := r.sexo;
            v_rec.fecha_llegada := r.fecha_llegada;
            v_rec.estado        := r.estado_biblioteca;

            v_arr.EXTEND;
            v_arr(v_arr.LAST) := v_rec;
        END LOOP;

        IF v_arr.COUNT = 0 THEN
            RAISE e_sin_gatos;
        END IF;

        RETURN v_arr;
    EXCEPTION
        WHEN e_sin_gatos THEN
            DBMS_OUTPUT.PUT_LINE('No hay gatos de la raza ' || p_raza);
            RETURN v_arr;
    END fn_gatos_por_raza;

    FUNCTION fn_gato_por_nombre (p_nombre IN VARCHAR2) RETURN t_gato_rec IS
        v_rec t_gato_rec;
    BEGIN
        SELECT g.id_gato,
               g.nombre,
               r.nombre,
               g.sexo,
               g.fecha_llegada,
               g.estado_biblioteca
          INTO v_rec.id_gato,
               v_rec.nombre,
               v_rec.nombre_raza,
               v_rec.sexo,
               v_rec.fecha_llegada,
               v_rec.estado
          FROM gato g
          JOIN raza r ON r.id_raza = g.id_raza
         WHERE UPPER(g.nombre) = UPPER(p_nombre);

        RETURN v_rec;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20013, 'No existe un gato llamado ' || p_nombre);
        WHEN TOO_MANY_ROWS THEN
            RAISE_APPLICATION_ERROR(-20014, 'Hay mas de un gato llamado ' || p_nombre);
    END fn_gato_por_nombre;

    FUNCTION fn_promedio_seguro (p_total IN NUMBER, p_cantidad IN NUMBER) RETURN NUMBER IS
    BEGIN
        RETURN fn_promedio(p_total, p_cantidad);
    END fn_promedio_seguro;

    FUNCTION fn_json_perfil_gato (p_id_gato IN NUMBER) RETURN CLOB IS
        v_json CLOB;
    BEGIN
        SELECT JSON_OBJECT(
                   '_id' VALUE g.id_gato,
                   'nombre' VALUE g.nombre,
                   'raza' VALUE r.nombre,
                   'sexo' VALUE g.sexo,
                   'fecha_llegada' VALUE TO_CHAR(g.fecha_llegada, 'YYYY-MM-DD'),
                   'estado_biblioteca' VALUE g.estado_biblioteca,
                   'salud' VALUE JSON_OBJECT(
                       'esterilizado' VALUE NVL(s.esterilizado, 'N'),
                       'alergias' VALUE NVL(s.alergias, ''),
                       'patologias' VALUE JSON_QUERY(
                           (
                               SELECT NVL(
                                          JSON_ARRAYAGG(
                                              JSON_OBJECT(
                                                  'tipo' VALUE p.tipo,
                                                  'nombre' VALUE p.nombre,
                                                  'fecha' VALUE TO_CHAR(p.fecha, 'YYYY-MM-DD'),
                                                  'estado' VALUE p.estado
                                              )
                                          ),
                                          JSON_ARRAY()
                                      )
                                 FROM patologia_gato p
                                WHERE p.id_gato = g.id_gato
                           ),
                           '$'
                       )
                   )
                   RETURNING CLOB
               )
          INTO v_json
          FROM gato g
          JOIN raza r ON r.id_raza = g.id_raza
          LEFT JOIN salud_gato s ON s.id_gato = g.id_gato
         WHERE g.id_gato = p_id_gato;

        RETURN v_json;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20005, 'No existe el gato con id ' || p_id_gato);
        WHEN TOO_MANY_ROWS THEN
            RAISE_APPLICATION_ERROR(-20006, 'Hay mas de un gato con id ' || p_id_gato);
    END fn_json_perfil_gato;

    -- ===== Reporte de consumo =====
    PROCEDURE sp_generar_reporte_consumo (
        p_fecha_inicio IN DATE,
        p_fecha_fin    IN DATE,
        p_id_raza      IN NUMBER DEFAULT NULL
    ) IS
        v_inicio             DATE;
        v_fin                DATE;
        v_rec                t_gato_rec;
        v_arr                t_gatos_varray := t_gatos_varray();
        v_total_porciones    NUMBER;
        v_total_gastado      NUMBER;
        v_num_alimentaciones NUMBER;
        v_promedio           NUMBER;
        v_estado_salud       VARCHAR2(20);
        v_id_reporte         NUMBER;
        v_payload            CLOB;
        v_error              VARCHAR2(400);
    BEGIN
        validar_periodo(p_fecha_inicio, p_fecha_fin);

        v_inicio := TRUNC(p_fecha_inicio);
        v_fin    := TRUNC(p_fecha_fin);

        -- Loop externo: gatos activos (cursor con parametros).
        FOR r_gato IN c_gatos(p_id_raza, c_estado_activo) LOOP
            v_total_porciones    := 0;
            v_total_gastado      := 0;
            v_num_alimentaciones := 0;

            BEGIN
                -- Loop interno: alimentaciones del gato (cursor con parametros).
                FOR r_consumo IN c_consumo(r_gato.id_gato, v_inicio, v_fin) LOOP
                    v_total_porciones    := v_total_porciones + r_consumo.cantidad;
                    v_total_gastado      := v_total_gastado + r_consumo.subtotal;
                    v_num_alimentaciones := v_num_alimentaciones + 1;
                END LOOP;

                IF v_num_alimentaciones = 0 THEN
                    RAISE e_sin_consumo;
                END IF;

                v_promedio     := fn_promedio(v_total_gastado, v_num_alimentaciones);
                v_estado_salud := fn_estado_salud(r_gato.id_gato);

                SELECT JSON_OBJECT(
                           'gato' VALUE JSON_OBJECT(
                               'id_gato' VALUE r_gato.id_gato,
                               'nombre' VALUE r_gato.nombre,
                               'raza' VALUE r_gato.raza,
                               'sexo' VALUE r_gato.sexo,
                               'estado_biblioteca' VALUE r_gato.estado_biblioteca
                           ),
                           'periodo' VALUE JSON_OBJECT(
                               'inicio' VALUE TO_CHAR(v_inicio, 'YYYY-MM-DD'),
                               'fin' VALUE TO_CHAR(v_fin, 'YYYY-MM-DD')
                           ),
                           'consumo' VALUE JSON_OBJECT(
                               'total_porciones' VALUE v_total_porciones,
                               'total_gastado' VALUE v_total_gastado,
                               'num_alimentaciones' VALUE v_num_alimentaciones,
                               'promedio_por_visita' VALUE ROUND(v_promedio, 2)
                           ),
                           'estado_salud' VALUE v_estado_salud,
                           'detalle_alimentaciones' VALUE JSON_QUERY(
                               (
                                   SELECT NVL(
                                              JSON_ARRAYAGG(
                                                  JSON_OBJECT(
                                                      'fecha'    VALUE TO_CHAR(a.fecha, 'YYYY-MM-DD'),
                                                      'alimento' VALUE al.nombre,
                                                      'cantidad' VALUE a.cantidad,
                                                      'precio'   VALUE al.precio,
                                                      'subtotal' VALUE a.cantidad * al.precio
                                                  )
                                                  ORDER BY a.fecha
                                              ),
                                              JSON_ARRAY()
                                          )
                                     FROM alimentacion a
                                     JOIN alimento al ON al.id_alimento = a.id_alimento
                                    WHERE a.id_gato = r_gato.id_gato
                                      AND TRUNC(a.fecha) BETWEEN v_inicio AND v_fin
                               ),
                               '$'
                           ),
                           'generado_en' VALUE TO_CHAR(SYSDATE, 'YYYY-MM-DD"T"HH24:MI:SS')
                           RETURNING CLOB
                       )
                  INTO v_payload
                  FROM dual;

                v_rec.id_gato       := r_gato.id_gato;
                v_rec.nombre        := r_gato.nombre;
                v_rec.nombre_raza   := r_gato.raza;
                v_rec.sexo          := r_gato.sexo;
                v_rec.fecha_llegada := r_gato.fecha_llegada;
                v_rec.estado        := r_gato.estado_biblioteca;

                v_id_reporte := seq_reporte_gato.NEXTVAL;

                BEGIN
                    INSERT INTO reporte_gato (
                        id_reporte,
                        id_gato,
                        periodo_inicio,
                        periodo_fin,
                        total_porciones,
                        total_gastado,
                        num_alimentaciones,
                        promedio_por_visita,
                        estado_salud,
                        payload_json,
                        fecha_generacion
                    ) VALUES (
                        v_id_reporte,
                        r_gato.id_gato,
                        v_inicio,
                        v_fin,
                        v_total_porciones,
                        v_total_gastado,
                        v_num_alimentaciones,
                        v_promedio,
                        v_estado_salud,
                        v_payload,
                        SYSDATE
                    );
                EXCEPTION
                    WHEN DUP_VAL_ON_INDEX THEN
                        RAISE_APPLICATION_ERROR(-20002,
                            'Ya existe un reporte para el gato ' || r_gato.id_gato ||
                            ' y el periodo indicado.');
                END;

                v_arr.EXTEND;
                v_arr(v_arr.LAST) := v_rec;

                DBMS_OUTPUT.PUT_LINE(
                    'Reporte ' || v_id_reporte || ' | ' || r_gato.nombre ||
                    ' | porciones: ' || v_total_porciones ||
                    ' | gasto: $' || v_total_gastado ||
                    ' | salud: ' || v_estado_salud
                );

            EXCEPTION
                WHEN e_sin_consumo THEN
                    DBMS_OUTPUT.PUT_LINE('Sin consumo en el periodo: ' || r_gato.nombre);

                WHEN e_reporte_duplicado THEN
                    UPDATE reporte_gato
                       SET total_porciones     = v_total_porciones,
                           total_gastado       = v_total_gastado,
                           num_alimentaciones  = v_num_alimentaciones,
                           promedio_por_visita = v_promedio,
                           estado_salud        = v_estado_salud,
                           payload_json        = v_payload,
                           fecha_generacion    = SYSDATE
                     WHERE id_gato = r_gato.id_gato
                       AND periodo_inicio = v_inicio
                       AND periodo_fin = v_fin;

                    v_arr.EXTEND;
                    v_arr(v_arr.LAST) := v_rec;

                    DBMS_OUTPUT.PUT_LINE('Reporte actualizado: ' || r_gato.nombre);

                WHEN OTHERS THEN
                    v_error := SUBSTR(SQLERRM, 1, 400);

                    INSERT INTO aud_reporte (
                        id_reporte, tabla, operacion, nivel, detalle
                    ) VALUES (
                        NULL, 'REPORTE_GATO', 'ERROR', 'FILA', v_error
                    );

                    DBMS_OUTPUT.PUT_LINE('Error con ' || r_gato.nombre || ': ' || v_error);
            END;
        END LOOP;

        IF v_arr.COUNT = 0 THEN
            RAISE e_sin_gatos;
        END IF;

        DBMS_OUTPUT.PUT_LINE('Total de reportes procesados: ' || v_arr.COUNT);

    EXCEPTION
        WHEN e_periodo_invalido THEN
            RAISE_APPLICATION_ERROR(-20004,
                'Periodo invalido. La fecha de fin debe ser mayor o igual a la de inicio.');

        WHEN e_sin_gatos THEN
            RAISE_APPLICATION_ERROR(-20003,
                'No se genero ningun reporte para los filtros indicados.');
    END sp_generar_reporte_consumo;

    -- ===== Cola de sincronizacion =====
    PROCEDURE sp_encolar_reporte (
        p_id_reporte IN NUMBER,
        p_operacion  IN VARCHAR2 DEFAULT 'INSERT'
    ) IS
        v_payload   CLOB;
        v_pendientes NUMBER;
    BEGIN
        IF UPPER(p_operacion) NOT IN ('INSERT', 'UPDATE', 'DELETE') THEN
            RAISE_APPLICATION_ERROR(-20008, 'Operacion invalida: ' || p_operacion);
        END IF;

        SELECT payload_json
          INTO v_payload
          FROM reporte_gato
         WHERE id_reporte = p_id_reporte;

        SELECT COUNT(*)
          INTO v_pendientes
          FROM sincronizacion_nosql
         WHERE entidad = 'REPORTE_GATO'
           AND id_origen = p_id_reporte
           AND estado = 'PENDIENTE';

        IF v_pendientes > 0 THEN
            DBMS_OUTPUT.PUT_LINE('El reporte ' || p_id_reporte || ' ya esta pendiente de envio.');
            RETURN;
        END IF;

        INSERT INTO sincronizacion_nosql (
            id_sync, entidad, id_origen, operacion, payload_json, estado
        ) VALUES (
            seq_sincronizacion.NEXTVAL,
            'REPORTE_GATO',
            p_id_reporte,
            UPPER(p_operacion),
            v_payload,
            'PENDIENTE'
        );

        DBMS_OUTPUT.PUT_LINE('Reporte ' || p_id_reporte || ' encolado para MongoDB.');
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20007, 'No existe el reporte ' || p_id_reporte);
    END sp_encolar_reporte;

    PROCEDURE sp_marcar_sincronizado (
        p_id_sync IN NUMBER,
        p_estado  IN VARCHAR2 DEFAULT 'ENVIADO',
        p_error   IN VARCHAR2 DEFAULT NULL
    ) IS
    BEGIN
        IF UPPER(p_estado) NOT IN ('ENVIADO', 'ERROR') THEN
            RAISE_APPLICATION_ERROR(-20009,
                'Estado de sincronizacion invalido: ' || p_estado);
        END IF;

        UPDATE sincronizacion_nosql
           SET estado = UPPER(p_estado),
               fecha_envio = CASE
                                 WHEN UPPER(p_estado) = 'ENVIADO' THEN SYSDATE
                                 ELSE fecha_envio
                             END,
               mensaje_error = p_error
         WHERE id_sync = p_id_sync;

        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(-20010,
                'No existe la sincronizacion ' || p_id_sync);
        END IF;
    END sp_marcar_sincronizado;

BEGIN
    -- Seccion de inicializacion del package.
    -- Se ejecuta una vez por sesion, en el primer uso del package.
    DBMS_OUTPUT.PUT_LINE('pkg_reportes_gatoteca inicializado.');
END pkg_reportes_gatoteca;
/

SHOW ERRORS PACKAGE BODY pkg_reportes_gatoteca
