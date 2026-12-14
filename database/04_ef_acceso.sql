-- =====================================================================
-- 04_ef_acceso.sql
-- Evaluación Final Transversal - GatoTeca
-- Usuarios del sistema, acceso con bloqueo por 3 intentos y auditoría.
--
-- Orden de ejecución:
--   01_gatoteca_init.sql -> 02_objetos_apoyo.sql -> 03_ef_esquema.sql
--   -> 04_ef_acceso.sql -> packages -> triggers
--
-- Credenciales EXCLUSIVAMENTE DE DEMOSTRACIÓN. No usar en producción.
--   admin_gatoteca / GatoTeca2026!
--   bibliotecario  / Biblioteca2026!
--
-- Las contraseñas NO se almacenan: se guarda SHA-256 hexadecimal.
-- =====================================================================

DECLARE
    v_count NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_count
      FROM user_sequences
     WHERE sequence_name = 'SEQ_EF_USUARIOS';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE 'CREATE SEQUENCE seq_ef_usuarios START WITH 1 INCREMENT BY 1';
    END IF;
END;
/

DECLARE
    v_count NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_count
      FROM user_tables
     WHERE table_name = 'EF_USUARIOS_SISTEMA';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE q'[
            CREATE TABLE ef_usuarios_sistema (
                id_usuario       NUMBER(8)      CONSTRAINT pk_ef_usuarios_sistema PRIMARY KEY,
                username         VARCHAR2(50)   CONSTRAINT uq_ef_usuarios_username UNIQUE NOT NULL,
                password_hash    VARCHAR2(64)   NOT NULL,
                rol              VARCHAR2(30)   DEFAULT 'BIBLIOTECARIO' NOT NULL,
                intentos_fallidos NUMBER(2)     DEFAULT 0 NOT NULL,
                estado_cuenta    VARCHAR2(10)   DEFAULT 'ACTIVA' NOT NULL,
                fecha_bloqueo    DATE,
                ultimo_acceso    DATE,
                fecha_creacion   DATE           DEFAULT SYSDATE NOT NULL,
                CONSTRAINT ck_ef_usuarios_intentos
                    CHECK (intentos_fallidos BETWEEN 0 AND 3),
                CONSTRAINT ck_ef_usuarios_estado
                    CHECK (estado_cuenta IN ('ACTIVA','BLOQUEADA'))
            )
        ]';
    END IF;
END;
/

DECLARE
    v_count NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_count
      FROM user_tables
     WHERE table_name = 'EF_USUARIOS_AUDITORIA';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE q'[
            CREATE TABLE ef_usuarios_auditoria (
                id_aud       NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                id_usuario   NUMBER(8),
                username     VARCHAR2(50),
                evento       VARCHAR2(40) NOT NULL,
                detalle      VARCHAR2(400),
                fecha        DATE DEFAULT SYSDATE NOT NULL,
                usuario_bd   VARCHAR2(30) DEFAULT USER NOT NULL
            )
        ]';
    END IF;
END;
/

DECLARE
    v_count NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_count
      FROM user_indexes
     WHERE index_name = 'IX_EF_USUARIOS_AUD_FECHA';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE 'CREATE INDEX ix_ef_usuarios_aud_fecha ON ef_usuarios_auditoria(fecha)';
    END IF;
END;
/

-- Datos semilla re-ejecutables sin reiniciar intentos ni sobrescribir claves.
MERGE INTO ef_usuarios_sistema u
USING (
    SELECT 'admin_gatoteca' AS username,
           'B00DABD4F394EFAB9B5F6E8FFBC3CFA60962B4EC2CF02080D7C912B108BB5F0D' AS password_hash,
           'ADMIN' AS rol
      FROM dual
) s
ON (UPPER(u.username) = UPPER(s.username))
WHEN NOT MATCHED THEN
    INSERT (id_usuario, username, password_hash, rol,
            intentos_fallidos, estado_cuenta)
    VALUES (seq_ef_usuarios.NEXTVAL, s.username, s.password_hash, s.rol, 0, 'ACTIVA');

MERGE INTO ef_usuarios_sistema u
USING (
    SELECT 'bibliotecario' AS username,
           'B3EDADDCEED7A545163BA0B92FEBB1A00BA835888561BE1A60900EEF415A8025' AS password_hash,
           'BIBLIOTECARIO' AS rol
      FROM dual
) s
ON (UPPER(u.username) = UPPER(s.username))
WHEN NOT MATCHED THEN
    INSERT (id_usuario, username, password_hash, rol,
            intentos_fallidos, estado_cuenta)
    VALUES (seq_ef_usuarios.NEXTVAL, s.username, s.password_hash, s.rol, 0, 'ACTIVA');

COMMIT;

COMMENT ON TABLE ef_usuarios_sistema IS 'Usuarios del sistema; bloqueo automático tras 3 intentos fallidos';
COMMENT ON COLUMN ef_usuarios_sistema.password_hash IS 'SHA-256 hexadecimal; no se guarda contraseña';
COMMENT ON TABLE ef_usuarios_auditoria IS 'Auditoría de acceso y bloqueo de usuarios';
