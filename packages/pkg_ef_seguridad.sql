-- =====================================================================
-- pkg_ef_seguridad.sql
-- GatoTeca - autenticación Oracle + bloqueo tras 3 intentos
--
-- Requisitos cubiertos:
--   * procedimientos con y sin parámetros disponibles en PKG_GATOTECA;
--   * funciones con y sin parámetros;
--   * constructores públicos/privados de RECORD en SPEC/BODY;
--   * excepciones definidas por el usuario + excepciones predefinidas;
--   * trigger de fila + trigger de sentencia en scripts separados;
--   * sp_ef_autenticar_usuario / sp_ef_desbloquear_usuario.
--
-- NOTA: credenciales demo, contraseña verificada contra SHA-256.
-- No es un sistema de autorización de producción.
-- =====================================================================

CREATE OR REPLACE PACKAGE pkg_ef_seguridad AS

    -- ===== Tipo compuesto + constructores públicos =====
    TYPE t_usuario_rec IS RECORD (
        id_usuario       NUMBER,
        username         VARCHAR2(50),
        rol              VARCHAR2(30),
        intentos_fallidos NUMBER,
        estado_cuenta    VARCHAR2(10),
        fecha_bloqueo    DATE,
        ultimo_acceso    DATE
    );

    FUNCTION fn_usuario_rec_vacio RETURN t_usuario_rec;

    FUNCTION fn_crear_usuario_rec (
        p_id_usuario       IN NUMBER,
        p_username         IN VARCHAR2,
        p_rol              IN VARCHAR2,
        p_intentos_fallidos IN NUMBER,
        p_estado_cuenta    IN VARCHAR2,
        p_fecha_bloqueo    IN DATE DEFAULT NULL,
        p_ultimo_acceso    IN DATE DEFAULT NULL
    ) RETURN t_usuario_rec;

    -- ===== Excepciones definidas por el usuario =====
    e_usuario_inexistente EXCEPTION;
    e_cuenta_bloqueada    EXCEPTION;
    e_password_invalido   EXCEPTION;
    e_credenciales_vacias EXCEPTION;
    e_estado_invalido     EXCEPTION;

    -- ===== API pública =====
    PROCEDURE sp_ef_autenticar_usuario (
        p_username        IN  VARCHAR2,
        p_password        IN  VARCHAR2,
        p_id_usuario      OUT NUMBER,
        p_rol             OUT VARCHAR2,
        p_ultimo_acceso   OUT DATE,
        p_mensaje         OUT VARCHAR2
    );

    PROCEDURE sp_ef_desbloquear_usuario (
        p_username IN VARCHAR2
    );

END pkg_ef_seguridad;
/
SHOW ERRORS PACKAGE pkg_ef_seguridad

CREATE OR REPLACE PACKAGE BODY pkg_ef_seguridad AS

    c_max_intentos CONSTANT NUMBER := 3;

    -- ===== Constructor PRIVADO (solo existe en BODY) =====
    FUNCTION fn_construir_usuario_rec (
        p_id_usuario       IN NUMBER,
        p_username         IN VARCHAR2,
        p_rol              IN VARCHAR2,
        p_intentos_fallidos IN NUMBER,
        p_estado_cuenta    IN VARCHAR2,
        p_fecha_bloqueo    IN DATE DEFAULT NULL,
        p_ultimo_acceso    IN DATE DEFAULT NULL
    ) RETURN t_usuario_rec IS
        v_rec t_usuario_rec;
    BEGIN
        v_rec.id_usuario        := p_id_usuario;
        v_rec.username          := p_username;
        v_rec.rol               := p_rol;
        v_rec.intentos_fallidos := p_intentos_fallidos;
        v_rec.estado_cuenta     := p_estado_cuenta;
        v_rec.fecha_bloqueo     := p_fecha_bloqueo;
        v_rec.ultimo_acceso     := p_ultimo_acceso;
        RETURN v_rec;
    END fn_construir_usuario_rec;

    -- ===== Helpers privados =====
    PROCEDURE pr_auditar_autonomo (
        p_id_usuario IN NUMBER,
        p_username   IN VARCHAR2,
        p_evento     IN VARCHAR2,
        p_detalle    IN VARCHAR2
    ) IS
        PRAGMA AUTONOMOUS_TRANSACTION;
    BEGIN
        INSERT INTO ef_usuarios_auditoria (
            id_usuario, username, evento, detalle, usuario_bd
        ) VALUES (
            p_id_usuario,
            p_username,
            p_evento,
            SUBSTR(p_detalle, 1, 400),
            USER
        );
        COMMIT;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK;
            RAISE;
    END pr_auditar_autonomo;

    PROCEDURE pr_registrar_intento_fallido (
        p_id_usuario IN NUMBER,
        p_username   IN VARCHAR2,
        p_detalle    IN VARCHAR2
    ) IS
        PRAGMA AUTONOMOUS_TRANSACTION;
    BEGIN
        UPDATE ef_usuarios_sistema
           SET intentos_fallidos = intentos_fallidos + 1
         WHERE id_usuario = p_id_usuario;

        INSERT INTO ef_usuarios_auditoria (
            id_usuario, username, evento, detalle, usuario_bd
        ) VALUES (
            p_id_usuario,
            p_username,
            'LOGIN_FALLIDO',
            SUBSTR(p_detalle, 1, 400),
            USER
        );

        COMMIT;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK;
            RAISE;
    END pr_registrar_intento_fallido;

    FUNCTION fn_hash_sha256 (p_valor IN VARCHAR2) RETURN VARCHAR2 IS
        v_hash VARCHAR2(64);
    BEGIN
        SELECT UPPER(STANDARD_HASH(p_valor, 'SHA256')) INTO v_hash FROM dual;
        RETURN v_hash;
    END fn_hash_sha256;

    -- ===== Constructores públicos: llaman internamente al privado =====
    FUNCTION fn_usuario_rec_vacio RETURN t_usuario_rec IS
    BEGIN
        RETURN fn_construir_usuario_rec(
            p_id_usuario        => 0,
            p_username          => NULL,
            p_rol               => NULL,
            p_intentos_fallidos => 0,
            p_estado_cuenta     => 'ACTIVA'
        );
    END fn_usuario_rec_vacio;

    FUNCTION fn_crear_usuario_rec (
        p_id_usuario       IN NUMBER,
        p_username         IN VARCHAR2,
        p_rol              IN VARCHAR2,
        p_intentos_fallidos IN NUMBER,
        p_estado_cuenta    IN VARCHAR2,
        p_fecha_bloqueo    IN DATE DEFAULT NULL,
        p_ultimo_acceso    IN DATE DEFAULT NULL
    ) RETURN t_usuario_rec IS
    BEGIN
        RETURN fn_construir_usuario_rec(
            p_id_usuario        => p_id_usuario,
            p_username          => p_username,
            p_rol               => p_rol,
            p_intentos_fallidos => p_intentos_fallidos,
            p_estado_cuenta     => p_estado_cuenta,
            p_fecha_bloqueo     => p_fecha_bloqueo,
            p_ultimo_acceso     => p_ultimo_acceso
        );
    END fn_crear_usuario_rec;

    -- =============================================================
    -- Autenticación
    --   ORA-20040 usuario inexistente
    --   ORA-20041 cuenta bloqueada por exceder 3 intentos
    --   ORA-20042 contraseña incorrecta / intento registrado
    --   ORA-20043 credenciales vacías
    --   ORA-20044 estado de cuenta inválido
    -- =============================================================
    PROCEDURE sp_ef_autenticar_usuario (
        p_username        IN  VARCHAR2,
        p_password        IN  VARCHAR2,
        p_id_usuario      OUT NUMBER,
        p_rol             OUT VARCHAR2,
        p_ultimo_acceso   OUT DATE,
        p_mensaje         OUT VARCHAR2
    ) IS
        v_id_usuario       NUMBER;
        v_username         VARCHAR2(50);
        v_password_hash    VARCHAR2(64);
        v_rol              VARCHAR2(30);
        v_intentos_fallidos NUMBER;
        v_estado_cuenta    VARCHAR2(10);
        v_fecha_bloqueo    DATE;
        v_ultimo_acceso    DATE;
        v_username_limpio  VARCHAR2(50);
        v_password_ok      BOOLEAN := FALSE;
        v_usuario_rec      t_usuario_rec;
    BEGIN
        p_id_usuario    := NULL;
        p_rol           := NULL;
        p_ultimo_acceso := NULL;
        p_mensaje       := NULL;

        v_username_limpio := TRIM(p_username);

        IF v_username_limpio IS NULL OR p_password IS NULL THEN
            RAISE e_credenciales_vacias;
        END IF;

        BEGIN
            SELECT id_usuario, username, password_hash, rol,
                   intentos_fallidos, estado_cuenta, fecha_bloqueo, ultimo_acceso
              INTO v_id_usuario, v_username, v_password_hash, v_rol,
                   v_intentos_fallidos, v_estado_cuenta, v_fecha_bloqueo, v_ultimo_acceso
              FROM ef_usuarios_sistema
             WHERE UPPER(username) = UPPER(v_username_limpio);
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                BEGIN
                    pr_auditar_autonomo(
                        NULL, v_username_limpio, 'USUARIO_INEXISTENTE',
                        'No existe usuario; no se guarda intento_fallido para cuenta inexistente'
                    );
                EXCEPTION
                    WHEN OTHERS THEN NULL; -- el error principal sigue siendo usuario inexistente
                END;
                RAISE e_usuario_inexistente;
        END;

        IF v_estado_cuenta = 'BLOQUEADA' THEN
            BEGIN
                pr_auditar_autonomo(
                    v_id_usuario, v_username, 'LOGIN_CUENTA_BLOQUEADA',
                    'Intento rechazado; intentos_fallidos=' || v_intentos_fallidos
                );
            EXCEPTION
                WHEN OTHERS THEN NULL;
            END;
            RAISE e_cuenta_bloqueada;
        ELSIF v_estado_cuenta <> 'ACTIVA' THEN
            RAISE e_estado_invalido;
        END IF;

        v_password_ok := (fn_hash_sha256(p_password) = UPPER(v_password_hash));

        IF NOT v_password_ok THEN
            pr_registrar_intento_fallido(
                v_id_usuario,
                v_username,
                'Contraseña incorrecta; intento ' || (v_intentos_fallidos + 1) || '/' || c_max_intentos
            );

            IF v_intentos_fallidos + 1 >= c_max_intentos THEN
                RAISE e_cuenta_bloqueada;
            ELSE
                RAISE e_password_invalido;
            END IF;
        END IF;

        UPDATE ef_usuarios_sistema
           SET intentos_fallidos = 0,
               estado_cuenta     = 'ACTIVA',
               fecha_bloqueo     = NULL,
               ultimo_acceso     = SYSDATE
         WHERE id_usuario = v_id_usuario;

        v_ultimo_acceso := SYSDATE;

        INSERT INTO ef_usuarios_auditoria (
            id_usuario, username, evento, detalle, usuario_bd
        ) VALUES (
            v_id_usuario, v_username, 'LOGIN_EXITOSO',
            'Autenticación correcta; intentos_fallidos reiniciado; rol=' || v_rol,
            USER
        );

        -- Constructor privado efectivamente reutilizado por un procedimiento público.
        v_usuario_rec := fn_construir_usuario_rec(
            p_id_usuario        => v_id_usuario,
            p_username          => v_username,
            p_rol               => v_rol,
            p_intentos_fallidos => 0,
            p_estado_cuenta     => 'ACTIVA',
            p_fecha_bloqueo     => NULL,
            p_ultimo_acceso     => v_ultimo_acceso
        );

        p_id_usuario    := v_usuario_rec.id_usuario;
        p_rol           := v_usuario_rec.rol;
        p_ultimo_acceso := v_usuario_rec.ultimo_acceso;
        p_mensaje       := 'Acceso concedido para ' || v_usuario_rec.username || '.';

    EXCEPTION
        WHEN e_usuario_inexistente THEN
            RAISE_APPLICATION_ERROR(-20040,
                'Usuario inexistente: ' || v_username_limpio);
        WHEN e_cuenta_bloqueada THEN
            RAISE_APPLICATION_ERROR(-20041,
                'Cuenta bloqueada por exceder 3 intentos fallidos. ' ||
                'Ejecute sp_ef_desbloquear_usuario para reactivar.');
        WHEN e_password_invalido THEN
            RAISE_APPLICATION_ERROR(-20042,
                'Contraseña incorrecta. Intento ' || (v_intentos_fallidos + 1) || '/' || c_max_intentos || '.');
        WHEN e_credenciales_vacias THEN
            RAISE_APPLICATION_ERROR(-20043,
                'Usuario y contraseña son obligatorios.');
        WHEN e_estado_invalido THEN
            RAISE_APPLICATION_ERROR(-20044,
                'Estado de cuenta inválido: ' || v_estado_cuenta);
        WHEN OTHERS THEN
            RAISE;
    END sp_ef_autenticar_usuario;

    PROCEDURE sp_ef_desbloquear_usuario (
        p_username IN VARCHAR2
    ) IS
        v_username_limpio VARCHAR2(50) := TRIM(p_username);
        v_id_usuario      NUMBER;
    BEGIN
        IF v_username_limpio IS NULL THEN
            RAISE e_credenciales_vacias;
        END IF;

        SELECT id_usuario INTO v_id_usuario
          FROM ef_usuarios_sistema
         WHERE UPPER(username) = UPPER(v_username_limpio);

        UPDATE ef_usuarios_sistema
           SET intentos_fallidos = 0,
               estado_cuenta     = 'ACTIVA',
               fecha_bloqueo     = NULL
         WHERE id_usuario = v_id_usuario;

        INSERT INTO ef_usuarios_auditoria (
            id_usuario, username, evento, detalle, usuario_bd
        ) VALUES (
            v_id_usuario, v_username_limpio, 'CUENTA_DESBLOQUEADA',
            'Reset intentos_fallidos=0; estado_cuenta=ACTIVA; fecha_bloqueo=NULL', USER
        );
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20040, 'Usuario inexistente: ' || v_username_limpio);
        WHEN e_credenciales_vacias THEN
            RAISE_APPLICATION_ERROR(-20043, 'Debe indicar username.');
    END sp_ef_desbloquear_usuario;

END pkg_ef_seguridad;
/
SHOW ERRORS PACKAGE BODY pkg_ef_seguridad
