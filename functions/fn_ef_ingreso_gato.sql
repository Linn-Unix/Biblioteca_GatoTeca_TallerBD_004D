-- =====================================================================
-- fn_ef_ingreso_gato.sql
-- Entrega Final Transversal - GatoTeca
--
-- Funcion almacenada standalone (fuera de un package).
-- Se puede usar directamente en una sentencia SQL.
--
-- Ejemplo:
--   SELECT g.nombre, fn_ef_ingreso_gato(g.id_gato) FROM gato g;
-- =====================================================================

CREATE OR REPLACE FUNCTION fn_ef_ingreso_gato (
    p_id_gato IN NUMBER,
    p_dias    IN NUMBER DEFAULT 30
) RETURN NUMBER IS
    v_nombre gato.nombre%TYPE;
    v_total  NUMBER;
BEGIN
    IF p_dias IS NULL OR p_dias < 0 THEN
        RAISE_APPLICATION_ERROR(-20015, 'La cantidad de dias no puede ser negativa.');
    END IF;

    SELECT nombre
      INTO v_nombre
      FROM gato
     WHERE id_gato = p_id_gato;

    SELECT NVL(SUM(a.cantidad * al.precio), 0)
      INTO v_total
      FROM alimentacion a
      JOIN alimento al ON al.id_alimento = a.id_alimento
     WHERE a.id_gato = p_id_gato
       AND TRUNC(a.fecha) >= TRUNC(SYSDATE) - p_dias;

    RETURN v_total;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        RETURN 0;
END fn_ef_ingreso_gato;
/

SHOW ERRORS FUNCTION fn_ef_ingreso_gato
