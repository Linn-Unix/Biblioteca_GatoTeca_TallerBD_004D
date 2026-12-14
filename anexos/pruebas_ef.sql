-- =====================================================================
-- pruebas_ef.sql
-- Entrega Final Transversal - GatoTeca
--
-- Pruebas de los objetos de la EF. Ejecutar completo, en orden, despues
-- de instalar 01, 02, 03, los packages, las funciones/procedimientos
-- standalone y los triggers.
--
-- Cada bloque indica el resultado esperado. Las capturas deben tomarse
-- antes del COMMIT final.
-- =====================================================================

SET SERVEROUTPUT ON
SET DEFINE OFF
ALTER SESSION SET NLS_DATE_FORMAT = 'DD/MM/YYYY';

PROMPT ============================================================
PROMPT LIMPIEZA DE DATOS DE PRUEBA
PROMPT ============================================================
DELETE FROM sincronizacion_nosql;
DELETE FROM reporte_gato;
DELETE FROM aud_reporte;
COMMIT;

PROMPT ============================================================
PROMPT P1. VARRAY + RECORD: gatos de una raza
PROMPT ESPERADO: arreglo con los gatos Mestizo y sus datos.
PROMPT ============================================================
DECLARE
    v_arr pkg_reportes_gatoteca.t_gatos_varray;
BEGIN
    v_arr := pkg_reportes_gatoteca.fn_gatos_por_raza('Mestizo');
    DBMS_OUTPUT.PUT_LINE('Cantidad de gatos Mestizo: ' || v_arr.COUNT);

    FOR i IN 1 .. v_arr.COUNT LOOP
        DBMS_OUTPUT.PUT_LINE(
            '  ' || v_arr(i).id_gato || ' - ' ||
            v_arr(i).nombre || ' - ' ||
            v_arr(i).nombre_raza || ' - ' ||
            v_arr(i).estado
        );
    END LOOP;
END;
/

PROMPT ============================================================
PROMPT P2. RECORD: buscar un gato por nombre
PROMPT ESPERADO: RECORD con los datos de Nana.
PROMPT ============================================================
DECLARE
    v_rec pkg_reportes_gatoteca.t_gato_rec;
BEGIN
    v_rec := pkg_reportes_gatoteca.fn_gato_por_nombre('Nana');
    DBMS_OUTPUT.PUT_LINE(
        'RECORD: ' || v_rec.id_gato || ' - ' ||
        v_rec.nombre || ' - ' ||
        v_rec.nombre_raza || ' - ' ||
        v_rec.sexo || ' - ' ||
        v_rec.estado
    );
END;
/

PROMPT ============================================================
PROMPT P3. Excepcion predefinida ZERO_DIVIDE
PROMPT ESPERADO: promedio 0, sin error.
PROMPT ============================================================
BEGIN
    DBMS_OUTPUT.PUT_LINE(
        'Promedio seguro (100 / 0): ' ||
        pkg_reportes_gatoteca.fn_promedio_seguro(100, 0)
    );
END;
/

PROMPT ============================================================
PROMPT P4. JSON de perfil del gato 1
PROMPT ESPERADO: documento JSON con salud y patologias.
PROMPT ============================================================
DECLARE
    v_json CLOB;
BEGIN
    v_json := pkg_reportes_gatoteca.fn_json_perfil_gato(1);
    DBMS_OUTPUT.PUT_LINE(DBMS_LOB.SUBSTR(v_json, 4000, 1));
END;
/

PROMPT ============================================================
PROMPT P5. Reporte de consumo con cursores y loops anidados
PROMPT ESPERADO: 12 reportes, uno por gato activo.
PROMPT ============================================================
BEGIN
    pkg_reportes_gatoteca.sp_generar_reporte_consumo(
        p_fecha_inicio => TRUNC(SYSDATE) - 30,
        p_fecha_fin    => TRUNC(SYSDATE)
    );
END;
/

SELECT id_reporte,
       id_gato,
       total_porciones,
       total_gastado,
       num_alimentaciones,
       estado_salud
  FROM reporte_gato
 ORDER BY id_gato;

PROMPT ============================================================
PROMPT P6. Reporte duplicado: DUP_VAL_ON_INDEX -> e_reporte_duplicado
PROMPT ESPERADO: "Reporte actualizado" y sigue habiendo 12 reportes.
PROMPT ============================================================
BEGIN
    pkg_reportes_gatoteca.sp_generar_reporte_consumo(
        p_fecha_inicio => TRUNC(SYSDATE) - 30,
        p_fecha_fin    => TRUNC(SYSDATE)
    );
END;
/

SELECT COUNT(*) AS total_reportes
  FROM reporte_gato;

PROMPT ============================================================
PROMPT P7. Periodo invalido: e_periodo_invalido
PROMPT ESPERADO: ORA-20004.
PROMPT ============================================================
BEGIN
    pkg_reportes_gatoteca.sp_generar_reporte_consumo(
        p_fecha_inicio => TRUNC(SYSDATE),
        p_fecha_fin    => TRUNC(SYSDATE) - 1
    );
EXCEPTION
    WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('Error esperado: ' || SQLERRM);
END;
/

PROMPT ============================================================
PROMPT P8. Sin consumo en el periodo: e_sin_consumo y e_sin_gatos
PROMPT ESPERADO: mensajes "Sin consumo" y ORA-20003.
PROMPT ============================================================
BEGIN
    pkg_reportes_gatoteca.sp_generar_reporte_consumo(
        p_fecha_inicio => TRUNC(SYSDATE) + 1,
        p_fecha_fin    => TRUNC(SYSDATE) + 2
    );
EXCEPTION
    WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('Error esperado: ' || SQLERRM);
END;
/

PROMPT ============================================================
PROMPT P9. Excepcion predefinida NO_DATA_FOUND
PROMPT ESPERADO: ORA-20013.
PROMPT ============================================================
BEGIN
    DBMS_OUTPUT.PUT_LINE(
        pkg_reportes_gatoteca.fn_gato_por_nombre('GatoInexistente').nombre
    );
EXCEPTION
    WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('Error esperado: ' || SQLERRM);
END;
/

PROMPT ============================================================
PROMPT P10. Excepcion predefinida TOO_MANY_ROWS
PROMPT ESPERADO: ORA-20014 al insertar un segundo gato "Nana".
PROMPT ============================================================
INSERT INTO gato (
    id_gato, nombre, sexo, color, fecha_nacimiento, fecha_llegada,
    id_raza, estado_biblioteca
) VALUES (
    99, 'Nana', 'H', 'Duplicado', SYSDATE, SYSDATE, 1, 'ACTIVO'
);

BEGIN
    DBMS_OUTPUT.PUT_LINE(
        pkg_reportes_gatoteca.fn_gato_por_nombre('Nana').nombre
    );
EXCEPTION
    WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('Error esperado: ' || SQLERRM);
END;
/

DELETE FROM gato WHERE id_gato = 99;

PROMPT ============================================================
PROMPT P11. Encolar reportes para MongoDB
PROMPT ESPERADO: 12 filas PENDIENTE en sincronizacion_nosql.
PROMPT ============================================================
BEGIN
    FOR r IN (SELECT id_reporte FROM reporte_gato ORDER BY id_reporte) LOOP
        pkg_reportes_gatoteca.sp_encolar_reporte(r.id_reporte);
    END LOOP;
END;
/

SELECT id_sync, entidad, id_origen, operacion, estado
  FROM sincronizacion_nosql
 ORDER BY id_sync;

PROMPT ============================================================
PROMPT P12. Trigger de FILA sobre reporte_gato
PROMPT ESPERADO: la auditoria sube en 1.
PROMPT ============================================================
SELECT COUNT(*) AS aud_antes FROM aud_reporte;

UPDATE reporte_gato
   SET estado_salud = estado_salud
 WHERE id_reporte = (SELECT MIN(id_reporte) FROM reporte_gato);

SELECT COUNT(*) AS aud_despues FROM aud_reporte;

PROMPT ============================================================
PROMPT P13. Trigger de SENTENCIA sobre alimentacion
PROMPT ESPERADO: la auditoria sube en 1 aunque se actualicen 3 filas.
PROMPT ============================================================
SELECT COUNT(*) AS aud_antes FROM aud_reporte;

UPDATE alimentacion
   SET cantidad = cantidad
 WHERE ROWNUM <= 3;

SELECT COUNT(*) AS aud_despues FROM aud_reporte;

PROMPT ============================================================
PROMPT P14. Funcion standalone usada en SQL
PROMPT ESPERADO: ingreso de los ultimos 30 dias por gato.
PROMPT ============================================================
SELECT g.id_gato,
       g.nombre,
       fn_ef_ingreso_gato(g.id_gato) AS ingreso_30_dias
  FROM gato g
 ORDER BY g.id_gato;

PROMPT ============================================================
PROMPT P15. Procedimiento standalone
PROMPT ESPERADO: gato 1 pasa a ADOPTADO y luego vuelve a ACTIVO.
PROMPT ============================================================
BEGIN
    sp_ef_actualizar_estado_gato(1, 'ADOPTADO');
END;
/

SELECT id_gato, nombre, estado_biblioteca
  FROM gato
 WHERE id_gato = 1;

BEGIN
    sp_ef_actualizar_estado_gato(1, 'ACTIVO');
END;
/

PROMPT ============================================================
PROMPT P16. Excepcion de usuario en procedimiento standalone
PROMPT ESPERADO: ORA-20012.
PROMPT ============================================================
BEGIN
    sp_ef_actualizar_estado_gato(1, 'DESCONOCIDO');
EXCEPTION
    WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('Error esperado: ' || SQLERRM);
END;
/

PROMPT ============================================================
PROMPT P17. Marcar una sincronizacion como ENVIADA
PROMPT ESPERADO: la primera fila queda ENVIADA con fecha_envio.
PROMPT ============================================================
DECLARE
    v_id_sync NUMBER;
BEGIN
    SELECT MIN(id_sync) INTO v_id_sync FROM sincronizacion_nosql;
    pkg_reportes_gatoteca.sp_marcar_sincronizado(v_id_sync, 'ENVIADO');
END;
/

SELECT id_sync, estado, fecha_envio
  FROM sincronizacion_nosql
 WHERE id_sync = (SELECT MIN(id_sync) FROM sincronizacion_nosql);

PROMPT ============================================================
PROMPT P18. Muestra de payload_json generado
PROMPT ============================================================
SELECT id_reporte,
       id_gato,
       DBMS_LOB.SUBSTR(payload_json, 500, 1) AS payload
  FROM reporte_gato
 ORDER BY id_reporte
 FETCH FIRST 3 ROWS ONLY;

COMMIT;

-- =====================================================================
-- P19-P24. Acceso, trigger de bloqueo, auditoria y constructores
-- =====================================================================

PROMPT ============================================================
PROMPT P19. Auditoria completa de rubrica PL/SQL
PROMPT ESPERADO: existen procedimientos/funciones con/sin parametros,
PROMPT constructores públicos/privados, triggers FILA + SENTENCIA,
PROMPT RECORD, VARRAY, cursores con parametros, loops anidados,
PROMPT excepciones predefinidas + usuario + RAISE_APPLICATION_ERROR.
PROMPT ============================================================
DECLARE
    v_proc_con     NUMBER;
    v_proc_sin     NUMBER;
    v_fn_con       NUMBER;
    v_fn_sin       NUMBER;
    v_public_ctor  NUMBER;
    v_private_ctor NUMBER;
    v_trig_fila    NUMBER;
    v_trig_sent    NUMBER;
    v_record       NUMBER;
    v_varray       NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_proc_con
      FROM user_arguments
     WHERE package_name = 'PKG_GATOTECA'
       AND object_name = 'SP_REGISTRAR_ALIMENTACION'
       AND in_out IN ('IN','IN/OUT');

    SELECT COUNT(*) INTO v_proc_sin
      FROM user_procedures
     WHERE object_name = 'PKG_GATOTECA'
       AND procedure_name = 'SP_GENERAR_MULTAS_MASIVO';

    SELECT COUNT(*) INTO v_fn_con
      FROM user_arguments
     WHERE package_name = 'PKG_GATOTECA'
       AND object_name = 'FN_CALCULAR_MULTA'
       AND in_out IN ('IN','IN/OUT');

    SELECT COUNT(*) INTO v_fn_sin
      FROM user_procedures
     WHERE object_name = 'PKG_GATOTECA'
       AND procedure_name = 'FN_TOTAL_GATOS_ACTIVOS';

    SELECT COUNT(*) INTO v_public_ctor
      FROM user_source
     WHERE name = 'PKG_EF_SEGURIDAD'
       AND type = 'PACKAGE'
       AND UPPER(text) LIKE '%FUNCTION FN_USUARIO_REC_VACIO%';

    SELECT COUNT(*) INTO v_private_ctor
      FROM user_source
     WHERE name = 'PKG_EF_SEGURIDAD'
       AND type = 'PACKAGE BODY'
       AND UPPER(text) LIKE '%FUNCTION FN_CONSTRUIR_USUARIO_REC%';

    SELECT COUNT(*) INTO v_trig_fila
      FROM user_triggers
     WHERE trigger_name = 'TRG_EF_BLOQUEO_USUARIO'
       AND status = 'ENABLED'
       AND triggering_event LIKE '%UPDATE%'
       AND base_object_type = 'TABLE';

    SELECT COUNT(*) INTO v_trig_sent
      FROM user_triggers
     WHERE trigger_name = 'TRG_EF_ALIMENTACION_SENTENCIA'
       AND status = 'ENABLED';

    SELECT COUNT(*) INTO v_record
      FROM user_source
     WHERE name = 'PKG_REPORTES_GATOTECA' AND type='PACKAGE'
       AND UPPER(text) LIKE '%TYPE T_GATO_REC IS RECORD%';

    SELECT COUNT(*) INTO v_varray
      FROM user_source
     WHERE name = 'PKG_REPORTES_GATOTECA' AND type='PACKAGE'
       AND UPPER(text) LIKE '%VARRAY%';

    DBMS_OUTPUT.PUT_LINE('IE2.1.1 procedimiento con parámetros: ' || v_proc_con);
    DBMS_OUTPUT.PUT_LINE('IE2.1.1 procedimiento sin parámetros: ' || v_proc_sin);
    DBMS_OUTPUT.PUT_LINE('IE2.1.2 función con parámetros: ' || v_fn_con);
    DBMS_OUTPUT.PUT_LINE('IE2.1.2 función sin parámetros: ' || v_fn_sin);
    DBMS_OUTPUT.PUT_LINE('IE2.2.1 constructor público: ' || v_public_ctor);
    DBMS_OUTPUT.PUT_LINE('IE2.2.1 constructor privado: ' || v_private_ctor);
    DBMS_OUTPUT.PUT_LINE('IE2.3.1 trigger FILA: ' || v_trig_fila);
    DBMS_OUTPUT.PUT_LINE('IE2.3.1 trigger SENTENCIA: ' || v_trig_sent);
    DBMS_OUTPUT.PUT_LINE('IE1.1.1 RECORD: ' ||
        CASE WHEN v_record > 0 THEN 'sí' ELSE 'no' END);
    DBMS_OUTPUT.PUT_LINE('IE1.1.1 VARRAY: ' ||
        CASE WHEN v_varray > 0 THEN 'sí' ELSE 'no' END);
    DBMS_OUTPUT.PUT_LINE('IE1.2.1 cursores con parámetros + loops anidados: ver P5 y código C_GATOS/C_CONSUMO');
    DBMS_OUTPUT.PUT_LINE('IE1.3.1 excepciones + RAISE_APPLICATION_ERROR: ver P3/P7/P9/P10/P16/P19-P23');

    IF v_proc_con = 0 OR v_proc_sin = 0 OR v_fn_con = 0 OR v_fn_sin = 0 OR
       v_public_ctor = 0 OR v_private_ctor = 0 OR v_trig_fila = 0 OR v_trig_sent = 0 OR
       v_record = 0 OR v_varray = 0 THEN
        RAISE_APPLICATION_ERROR(-20099, 'Falta cobertura obligatoria de la rúbrica PL/SQL.');
    END IF;
END;
/

PROMPT ============================================================
PROMPT P19b. Constructores públicos del paquete de seguridad
PROMPT ESPERADO: FN_USUARIO_REC_VACIO sin parámetros + FN_CREAR_USUARIO_REC con parámetros.
PROMPT ============================================================
DECLARE
    v_vacio pkg_ef_seguridad.t_usuario_rec;
    v_lleno pkg_ef_seguridad.t_usuario_rec;
BEGIN
    v_vacio := pkg_ef_seguridad.fn_usuario_rec_vacio;
    v_lleno := pkg_ef_seguridad.fn_crear_usuario_rec(
        p_id_usuario        => 1,
        p_username          => 'admin_gatoteca',
        p_rol               => 'ADMIN',
        p_intentos_fallidos => 0,
        p_estado_cuenta     => 'ACTIVA'
    );

    IF v_vacio.intentos_fallidos <> 0 OR v_vacio.estado_cuenta <> 'ACTIVA' THEN
        RAISE_APPLICATION_ERROR(-20099, 'Constructor vacío incorrecto.');
    END IF;
    IF v_lleno.id_usuario <> 1 OR v_lleno.username <> 'admin_gatoteca' THEN
        RAISE_APPLICATION_ERROR(-20099, 'Constructor con parámetros incorrecto.');
    END IF;

    DBMS_OUTPUT.PUT_LINE('Constructores públicos OK; constructor privado FN_CONSTRUIR_USUARIO_REC llamado por ambos.');
END;
/

PROMPT ============================================================
PROMPT P20. Login fallido 1 -> 2 -> 3 BLOQUEADA; intento 4 rechazado
PROMPT ESPERADO: ORA-20042, ORA-20042, ORA-20041, ORA-20041;
PROMPT intentos_fallidos=3; estado_cuenta=BLOQUEADA; fecha_bloqueo no nula.
PROMPT ============================================================
DECLARE
    v_id_usuario   NUMBER;
    v_username     VARCHAR2(50) := 'usuario_prueba_ef';
    v_password_ok  VARCHAR2(50) := 'ClaveCorrecta2026!';
    v_intentos     NUMBER;
    v_estado       VARCHAR2(10);
    v_fecha        DATE;
    v_sqlcode      NUMBER;
    v_ok_id        NUMBER;
    v_ok_rol       VARCHAR2(30);
    v_ok_fecha     DATE;
    v_ok_mensaje   VARCHAR2(400);
BEGIN
    DELETE FROM ef_usuarios_sistema WHERE UPPER(username) = UPPER(v_username);
    DELETE FROM ef_usuarios_auditoria WHERE UPPER(username) = UPPER(v_username);
    COMMIT;

    SELECT seq_ef_usuarios.NEXTVAL INTO v_id_usuario FROM dual;

    INSERT INTO ef_usuarios_sistema (
        id_usuario, username, password_hash, rol, intentos_fallidos, estado_cuenta
    ) VALUES (
        v_id_usuario,
        v_username,
        UPPER(STANDARD_HASH(v_password_ok, 'SHA256')),
        'BIBLIOTECARIO', 0, 'ACTIVA'
    );
    COMMIT;

    -- Intento fallido 1
    BEGIN
        pkg_ef_seguridad.sp_ef_autenticar_usuario(
            v_username, 'clave-mala', v_ok_id, v_ok_rol, v_ok_fecha, v_ok_mensaje
        );
    EXCEPTION
        WHEN OTHERS THEN
            v_sqlcode := SQLCODE;
            IF SQLCODE <> -20042 THEN RAISE; END IF;
    END;
    SELECT intentos_fallidos INTO v_intentos FROM ef_usuarios_sistema WHERE id_usuario=v_id_usuario;
    IF v_intentos <> 1 THEN RAISE_APPLICATION_ERROR(-20099, 'Tras intento 1 se esperaba 1/3.'); END IF;
    DBMS_OUTPUT.PUT_LINE('Intento fallido 1: ORA-20042; intentos=1/3; estado=ACTIVA');

    -- Intento fallido 2
    BEGIN
        pkg_ef_seguridad.sp_ef_autenticar_usuario(
            v_username, 'clave-mala', v_ok_id, v_ok_rol, v_ok_fecha, v_ok_mensaje
        );
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLCODE <> -20042 THEN RAISE; END IF;
    END;
    SELECT intentos_fallidos INTO v_intentos FROM ef_usuarios_sistema WHERE id_usuario=v_id_usuario;
    IF v_intentos <> 2 THEN RAISE_APPLICATION_ERROR(-20099, 'Tras intento 2 se esperaba 2/3.'); END IF;
    DBMS_OUTPUT.PUT_LINE('Intento fallido 2: ORA-20042; intentos=2/3; estado=ACTIVA');

    -- Intento fallido 3: trigger pone BLOQUEADA y procedimiento lanza ORA-20041.
    BEGIN
        pkg_ef_seguridad.sp_ef_autenticar_usuario(
            v_username, 'clave-mala', v_ok_id, v_ok_rol, v_ok_fecha, v_ok_mensaje
        );
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLCODE <> -20041 THEN RAISE; END IF;
    END;
    SELECT intentos_fallidos, estado_cuenta, fecha_bloqueo
      INTO v_intentos, v_estado, v_fecha
      FROM ef_usuarios_sistema
     WHERE id_usuario=v_id_usuario;

    IF v_intentos <> 3 THEN RAISE_APPLICATION_ERROR(-20099, 'Tras intento 3 se esperaba 3/3.'); END IF;
    IF v_estado <> 'BLOQUEADA' THEN RAISE_APPLICATION_ERROR(-20099, 'trg_ef_bloqueo_usuario no bloqueó.'); END IF;
    IF v_fecha IS NULL THEN RAISE_APPLICATION_ERROR(-20099, 'fecha_bloqueo no fue registrada.'); END IF;
    DBMS_OUTPUT.PUT_LINE('Intento fallido 3: ORA-20041; intentos=3/3; estado=BLOQUEADA; fecha_bloqueo registrada');

    -- Intento 4 sobre cuenta ya bloqueada.
    BEGIN
        pkg_ef_seguridad.sp_ef_autenticar_usuario(
            v_username, 'clave-mala', v_ok_id, v_ok_rol, v_ok_fecha, v_ok_mensaje
        );
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLCODE <> -20041 THEN RAISE; END IF;
    END;
    DBMS_OUTPUT.PUT_LINE('Intento 4 sobre BLOQUEADA: ORA-20041; no incrementa más allá de 3.');
END;
/

PROMPT ============================================================
PROMPT P21. Auditoría real del bloqueo (sin contraseñas)
PROMPT ESPERADO: LOGIN_FALLIDO=3; CUENTA_BLOQUEADA=1;
PROMPT LOGIN_CUENTA_BLOQUEADA=1; ninguna contraseña registrada.
PROMPT ============================================================
DECLARE
    v_login_fallido NUMBER;
    v_bloqueada     NUMBER;
    v_rechazado     NUMBER;
    v_password_leak NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_login_fallido
      FROM ef_usuarios_auditoria
     WHERE username = 'usuario_prueba_ef' AND evento = 'LOGIN_FALLIDO';
    SELECT COUNT(*) INTO v_bloqueada
      FROM ef_usuarios_auditoria
     WHERE username = 'usuario_prueba_ef' AND evento = 'CUENTA_BLOQUEADA';
    SELECT COUNT(*) INTO v_rechazado
      FROM ef_usuarios_auditoria
     WHERE username = 'usuario_prueba_ef' AND evento = 'LOGIN_CUENTA_BLOQUEADA';
    SELECT COUNT(*) INTO v_password_leak
      FROM ef_usuarios_auditoria
     WHERE UPPER(NVL(detalle,'')) LIKE '%CLAVE-MALA%'
        OR UPPER(NVL(detalle,'')) LIKE '%CLAVECORRECTA2026!%';

    DBMS_OUTPUT.PUT_LINE('LOGIN_FALLIDO=' || v_login_fallido);
    DBMS_OUTPUT.PUT_LINE('CUENTA_BLOQUEADA=' || v_bloqueada || ' (trigger de fila)');
    DBMS_OUTPUT.PUT_LINE('LOGIN_CUENTA_BLOQUEADA=' || v_rechazado);
    DBMS_OUTPUT.PUT_LINE('Registros con contraseña en auditoría=' || v_password_leak);

    IF v_login_fallido <> 3 OR v_bloqueada <> 1 OR v_rechazado <> 1 OR v_password_leak <> 0 THEN
        RAISE_APPLICATION_ERROR(-20099, 'Auditoría de bloqueo incompleta o contraseña registrada.');
    END IF;
END;
/

PROMPT ============================================================
PROMPT P22. Desbloqueo + login exitoso
PROMPT ESPERADO: intentos=0; ACTIVA; fecha_bloqueo=NULL; ultimo_acceso actualizado;
PROMPT CUENTA_DESBLOQUEADA + LOGIN_EXITOSO; eventos registrados.
PROMPT ============================================================
DECLARE
    v_intentos   NUMBER;
    v_estado     VARCHAR2(10);
    v_fecha      DATE;
    v_ultimo     DATE;
    v_ok_id      NUMBER;
    v_ok_rol     VARCHAR2(30);
    v_ok_fecha   DATE;
    v_ok_mensaje VARCHAR2(400);
    v_desbloqueo NUMBER;
    v_exitoso    NUMBER;
BEGIN
    pkg_ef_seguridad.sp_ef_desbloquear_usuario('usuario_prueba_ef');

    SELECT intentos_fallidos, estado_cuenta, fecha_bloqueo
      INTO v_intentos, v_estado, v_fecha
      FROM ef_usuarios_sistema
     WHERE username='usuario_prueba_ef';
    IF v_intentos <> 0 OR v_estado <> 'ACTIVA' OR v_fecha IS NOT NULL THEN
        RAISE_APPLICATION_ERROR(-20099, 'sp_ef_desbloquear_usuario no restauró la cuenta.');
    END IF;

    pkg_ef_seguridad.sp_ef_autenticar_usuario(
        p_username      => 'usuario_prueba_ef',
        p_password      => 'ClaveCorrecta2026!',
        p_id_usuario    => v_ok_id,
        p_rol           => v_ok_rol,
        p_ultimo_acceso => v_ok_fecha,
        p_mensaje       => v_ok_mensaje
    );

    SELECT intentos_fallidos, estado_cuenta, fecha_bloqueo, ultimo_acceso
      INTO v_intentos, v_estado, v_fecha, v_ultimo
      FROM ef_usuarios_sistema
     WHERE username='usuario_prueba_ef';
    IF v_ok_id IS NULL OR v_ok_rol IS NULL OR v_ok_mensaje IS NULL THEN
        RAISE_APPLICATION_ERROR(-20099, 'Login exitoso no devolvió datos.');
    END IF;
    IF v_intentos <> 0 OR v_estado <> 'ACTIVA' OR v_ultimo IS NULL THEN
        RAISE_APPLICATION_ERROR(-20099, 'Login exitoso no reinició cuenta / ultimo_acceso.');
    END IF;

    SELECT COUNT(*) INTO v_desbloqueo
      FROM ef_usuarios_auditoria
     WHERE username='usuario_prueba_ef' AND evento='CUENTA_DESBLOQUEADA';
    SELECT COUNT(*) INTO v_exitoso
      FROM ef_usuarios_auditoria
     WHERE username='usuario_prueba_ef' AND evento='LOGIN_EXITOSO';
    IF v_desbloqueo <> 1 OR v_exitoso <> 1 THEN
        RAISE_APPLICATION_ERROR(-20099, 'Faltan eventos CUENTA_DESBLOQUEADA / LOGIN_EXITOSO.');
    END IF;

    DBMS_OUTPUT.PUT_LINE('Desbloqueo OK; login exitoso OK; intentos=0; ACTIVA; auditoría OK.');
END;
/

PROMPT ============================================================
PROMPT P23. Usuario inexistente: NO_DATA_FOUND interno -> ORA-20040;
PROMPT excepción definida por usuario clara + ORA-20043 credenciales vacías.
PROMPT ============================================================
DECLARE
    v_id      NUMBER;
    v_rol     VARCHAR2(30);
    v_fecha   DATE;
    v_mensaje VARCHAR2(400);
BEGIN
    BEGIN
        pkg_ef_seguridad.sp_ef_autenticar_usuario(
            'no_existe_gatoteca_ef', 'x', v_id, v_rol, v_fecha, v_mensaje
        );
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLCODE <> -20040 THEN RAISE; END IF;
            DBMS_OUTPUT.PUT_LINE('Usuario inexistente: ORA-20040; NO_DATA_FOUND capturado; ' || SQLERRM);
    END;

    BEGIN
        pkg_ef_seguridad.sp_ef_autenticar_usuario(
            '', '', v_id, v_rol, v_fecha, v_mensaje
        );
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLCODE <> -20043 THEN RAISE; END IF;
            DBMS_OUTPUT.PUT_LINE('Credenciales vacías: ORA-20043; e_credenciales_vacias.');
    END;
END;
/

PROMPT ============================================================
PROMPT P24. Limpieza de usuario temporal + verificación cuentas demo
PROMPT ============================================================
DECLARE
    v_bloqueadas NUMBER;
BEGIN
    DELETE FROM ef_usuarios_auditoria WHERE username='usuario_prueba_ef';
    DELETE FROM ef_usuarios_sistema WHERE username='usuario_prueba_ef';
    COMMIT;

    SELECT COUNT(*) INTO v_bloqueadas
      FROM ef_usuarios_sistema
     WHERE intentos_fallidos <> 0 OR estado_cuenta <> 'ACTIVA' OR fecha_bloqueo IS NOT NULL;

    IF v_bloqueadas > 0 THEN
        RAISE_APPLICATION_ERROR(-20099, 'Hay cuentas no limpias tras las pruebas.');
    END IF;
END;
/

PROMPT ============================================================
PROMPT FIN DE LAS PRUEBAS
PROMPT ============================================================
