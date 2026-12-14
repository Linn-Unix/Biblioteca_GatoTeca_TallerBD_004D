-- =====================================================================
-- sp_ef_actualizar_estado_gato.sql
-- Entrega Final Transversal - GatoTeca
--
-- Procedimiento almacenado standalone (fuera de un package).
-- Demuestra una excepcion definida por el usuario.
-- =====================================================================

CREATE OR REPLACE PROCEDURE sp_ef_actualizar_estado_gato (
    p_id_gato IN NUMBER,
    p_estado  IN VARCHAR2
) IS
    e_estado_invalido EXCEPTION;
BEGIN
    IF UPPER(p_estado) NOT IN ('ACTIVO', 'ADOPTADO', 'FALLECIDO') THEN
        RAISE e_estado_invalido;
    END IF;

    UPDATE gato
       SET estado_biblioteca = UPPER(p_estado)
     WHERE id_gato = p_id_gato;

    IF SQL%ROWCOUNT = 0 THEN
        RAISE_APPLICATION_ERROR(-20011, 'No existe el gato con id ' || p_id_gato);
    END IF;

    DBMS_OUTPUT.PUT_LINE('Gato ' || p_id_gato || ' actualizado a ' || UPPER(p_estado));
EXCEPTION
    WHEN e_estado_invalido THEN
        RAISE_APPLICATION_ERROR(-20012,
            'Estado invalido: ' || p_estado ||
            '. Use ACTIVO, ADOPTADO o FALLECIDO.');
END sp_ef_actualizar_estado_gato;
/

SHOW ERRORS PROCEDURE sp_ef_actualizar_estado_gato
