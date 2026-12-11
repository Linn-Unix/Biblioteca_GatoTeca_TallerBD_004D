-- =====================================================================
-- trg_ef_acceso.sql
-- Bloqueo automático de cuenta tras 3 intentos fallidos.
--
-- Nivel: FILA (FOR EACH ROW)
-- Evento: BEFORE UPDATE OF intentos_fallidos ON ef_usuarios_sistema
-- La auditoría usa una tabla separada: no hay tabla mutante / ORA-04091.
-- =====================================================================

CREATE OR REPLACE TRIGGER trg_ef_bloqueo_usuario
BEFORE UPDATE OF intentos_fallidos ON ef_usuarios_sistema
FOR EACH ROW
BEGIN
    IF :NEW.intentos_fallidos >= 3 THEN
        :NEW.estado_cuenta := 'BLOQUEADA';
        :NEW.fecha_bloqueo := SYSDATE;

        INSERT INTO ef_usuarios_auditoria (
            id_usuario, username, evento, detalle, usuario_bd
        ) VALUES (
            :NEW.id_usuario,
            :NEW.username,
            'CUENTA_BLOQUEADA',
            'intentos_fallidos=' || :NEW.intentos_fallidos || '; se requiere desbloqueo',
            USER
        );
    END IF;
END trg_ef_bloqueo_usuario;
/

SHOW ERRORS TRIGGER trg_ef_bloqueo_usuario
