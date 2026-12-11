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

PROMPT ============================================================
PROMPT FIN DE LAS PRUEBAS
PROMPT ============================================================
