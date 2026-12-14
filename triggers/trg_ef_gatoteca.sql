-- =====================================================================
-- trg_ef_gatoteca.sql
-- Entrega Final Transversal - GatoTeca
--
-- Demuestra los dos niveles de triggers:
--   1) Trigger de FILA sobre REPORTE_GATO.
--   2) Trigger de SENTENCIA sobre ALIMENTACION.
--
-- Orden de ejecucion:
--   01_gatoteca_init.sql -> 02_objetos_apoyo.sql -> 03_ef_esquema.sql
--   -> paquetes -> tgr_gatoteca.sql -> trg_ef_gatoteca.sql
-- =====================================================================

-- -----------------------------------------------------
-- 1) TRIGGER DE FILA
-- Se ejecuta una vez por cada fila afectada en REPORTE_GATO.
-- -----------------------------------------------------
CREATE OR REPLACE TRIGGER trg_ef_reporte_fila
AFTER INSERT OR UPDATE OR DELETE ON reporte_gato
FOR EACH ROW
DECLARE
    v_operacion  VARCHAR2(10);
    v_id_reporte NUMBER(8);
BEGIN
    IF INSERTING THEN
        v_operacion  := 'INSERT';
        v_id_reporte := :NEW.id_reporte;
    ELSIF UPDATING THEN
        v_operacion  := 'UPDATE';
        v_id_reporte := :NEW.id_reporte;
    ELSE
        v_operacion  := 'DELETE';
        v_id_reporte := :OLD.id_reporte;
    END IF;

    INSERT INTO aud_reporte (id_reporte, tabla, operacion, nivel, detalle)
    VALUES (v_id_reporte, 'REPORTE_GATO', v_operacion, 'FILA',
            'Trigger de fila sobre REPORTE_GATO');
END trg_ef_reporte_fila;
/

-- -----------------------------------------------------
-- 2) TRIGGER DE SENTENCIA
-- Se ejecuta UNA vez por sentencia DML, sin importar cuantas
-- filas afecte. Ejemplo: un UPDATE de 3 alimentaciones genera
-- 1 registro de auditoria, no 3.
-- -----------------------------------------------------
CREATE OR REPLACE TRIGGER trg_ef_alimentacion_sentencia
AFTER INSERT OR UPDATE OR DELETE ON alimentacion
DECLARE
    v_operacion VARCHAR2(10);
BEGIN
    IF INSERTING THEN
        v_operacion := 'INSERT';
    ELSIF UPDATING THEN
        v_operacion := 'UPDATE';
    ELSE
        v_operacion := 'DELETE';
    END IF;

    INSERT INTO aud_reporte (id_reporte, tabla, operacion, nivel, detalle)
    VALUES (NULL, 'ALIMENTACION', v_operacion, 'SENTENCIA',
            'Trigger de sentencia sobre ALIMENTACION');
END trg_ef_alimentacion_sentencia;
/

SHOW ERRORS
