-- =====================================================================
-- 02_objetos_apoyo.sql
-- Crea secuencias y tablas de auditoría necesarias para el Package y Triggers
-- =====================================================================

-- -----------------------------------------------------
-- 0. LIMPIEZA (permite ejecutar el script varias veces)
-- -----------------------------------------------------
DECLARE
    v_count NUMBER;
BEGIN
    FOR s IN (SELECT sequence_name
                FROM user_sequences
               WHERE sequence_name IN ('SEQ_PRESTAMO', 'SEQ_MULTA', 'SEQ_ALIMENTACION')) LOOP
        EXECUTE IMMEDIATE 'DROP SEQUENCE ' || s.sequence_name;
    END LOOP;

    SELECT COUNT(*) INTO v_count
      FROM user_tables
     WHERE table_name = 'AUD_GATOTECA';

    IF v_count > 0 THEN
        EXECUTE IMMEDIATE 'DROP TABLE aud_gatoteca CASCADE CONSTRAINTS';
    END IF;
END;
/

-- Secuencias para los PKs automáticos
CREATE SEQUENCE seq_prestamo START WITH 100 INCREMENT BY 1;
CREATE SEQUENCE seq_multa START WITH 100 INCREMENT BY 1;
CREATE SEQUENCE seq_alimentacion START WITH 100 INCREMENT BY 1;

-- Tabla de auditoría para el Trigger a nivel de sentencia
CREATE TABLE aud_gatoteca (
    id_aud NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tabla VARCHAR2(30),
    operacion VARCHAR2(10),
    usuario VARCHAR2(30) DEFAULT USER,
    fecha DATE DEFAULT SYSDATE
);
