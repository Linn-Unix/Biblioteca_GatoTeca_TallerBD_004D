-- =====================================================================
-- 03_ef_esquema.sql
-- Entrega Final Transversal - GatoTeca
-- Objetos de apoyo para el reporte de consumo y la sincronizacion NoSQL.
--
-- Orden de ejecucion:
--   01_gatoteca_init.sql -> 02_objetos_apoyo.sql -> 03_ef_esquema.sql
--
-- Este script es idempotente: elimina y recrea solo los objetos de la EF.
-- =====================================================================

-- -----------------------------------------------------
-- 0. LIMPIEZA DE LOS OBJETOS DE LA EF
-- -----------------------------------------------------
BEGIN
  FOR t IN (SELECT table_name
              FROM user_tables
             WHERE table_name IN ('AUD_REPORTE',
                                  'SINCRONIZACION_NOSQL',
                                  'REPORTE_GATO',
                                  'PATOLOGIA_GATO',
                                  'SALUD_GATO')) LOOP
    EXECUTE IMMEDIATE 'DROP TABLE ' || t.table_name || ' CASCADE CONSTRAINTS';
  END LOOP;
END;
/

DECLARE
  v_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO v_count
    FROM user_sequences
   WHERE sequence_name = 'SEQ_REPORTE_GATO';

  IF v_count > 0 THEN
    EXECUTE IMMEDIATE 'DROP SEQUENCE seq_reporte_gato';
  END IF;

  SELECT COUNT(*) INTO v_count
    FROM user_sequences
   WHERE sequence_name = 'SEQ_SINCRONIZACION';

  IF v_count > 0 THEN
    EXECUTE IMMEDIATE 'DROP SEQUENCE seq_sincronizacion';
  END IF;
END;
/

-- -----------------------------------------------------
-- 1. ESTADO DEL GATO EN EL MODELO RELACIONAL
-- Se agrega solo si no existe; asi el script puede repetirse.
-- -----------------------------------------------------
DECLARE
  v_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO v_count
    FROM user_tab_columns
   WHERE table_name = 'GATO'
     AND column_name = 'ESTADO_BIBLIOTECA';

  IF v_count = 0 THEN
    EXECUTE IMMEDIATE 'ALTER TABLE gato ADD (
      estado_biblioteca VARCHAR2(10) DEFAULT ''ACTIVO'' NOT NULL
      CONSTRAINT ck_gato_estado_bib
      CHECK (estado_biblioteca IN (''ACTIVO'',''ADOPTADO'',''FALLECIDO''))
    )';
  END IF;
END;
/

-- -----------------------------------------------------
-- 2. SALUD DEL GATO (modelo normalizado)
-- La salud se normaliza en Oracle y luego se proyecta como
-- subdocumento/arreglo en MongoDB.
-- -----------------------------------------------------
CREATE TABLE salud_gato (
  id_gato       NUMBER(5)     CONSTRAINT pk_salud_gato PRIMARY KEY,
  esterilizado  CHAR(1)       DEFAULT 'N' NOT NULL,
  alergias      VARCHAR2(200),
  CONSTRAINT fk_salud_gato FOREIGN KEY (id_gato) REFERENCES gato(id_gato),
  CONSTRAINT ck_salud_esterilizado CHECK (esterilizado IN ('S','N'))
);

CREATE TABLE patologia_gato (
  id_patologia  NUMBER(5)     CONSTRAINT pk_patologia_gato PRIMARY KEY,
  id_gato       NUMBER(5)     NOT NULL,
  tipo          VARCHAR2(12)  NOT NULL,
  nombre        VARCHAR2(100) NOT NULL,
  fecha         DATE          NOT NULL,
  estado        VARCHAR2(12)  NOT NULL,
  CONSTRAINT fk_patologia_gato FOREIGN KEY (id_gato) REFERENCES gato(id_gato),
  CONSTRAINT ck_patologia_tipo CHECK (tipo IN ('LESION','INFECCION','CRONICA')),
  CONSTRAINT ck_patologia_estado CHECK (estado IN ('ACTIVA','CONTROLADA','RESUELTA'))
);

-- -----------------------------------------------------
-- 3. REPORTE DE CONSUMO POR GATO
-- -----------------------------------------------------
CREATE TABLE reporte_gato (
  id_reporte          NUMBER(8)     CONSTRAINT pk_reporte_gato PRIMARY KEY,
  id_gato             NUMBER(5)     NOT NULL,
  periodo_inicio      DATE          NOT NULL,
  periodo_fin         DATE          NOT NULL,
  total_porciones     NUMBER(6)     DEFAULT 0 NOT NULL,
  total_gastado       NUMBER(10)    DEFAULT 0 NOT NULL,
  num_alimentaciones  NUMBER(5)     DEFAULT 0 NOT NULL,
  promedio_por_visita NUMBER(10,2)  DEFAULT 0 NOT NULL,
  estado_salud        VARCHAR2(20)  DEFAULT 'SIN_DATOS' NOT NULL,
  payload_json        CLOB,
  fecha_generacion    DATE          DEFAULT SYSDATE NOT NULL,
  CONSTRAINT fk_reporte_gato FOREIGN KEY (id_gato) REFERENCES gato(id_gato),
  CONSTRAINT uq_reporte_periodo UNIQUE (id_gato, periodo_inicio, periodo_fin),
  CONSTRAINT ck_reporte_periodo CHECK (periodo_fin >= periodo_inicio),
  CONSTRAINT ck_reporte_salud
    CHECK (estado_salud IN ('SIN_DATOS','SANO','EN_TRATAMIENTO','CRONICO'))
);

-- -----------------------------------------------------
-- 4. COLA DE SINCRONIZACION HACIA MONGODB
-- -----------------------------------------------------
CREATE TABLE sincronizacion_nosql (
  id_sync        NUMBER(8)    CONSTRAINT pk_sincronizacion PRIMARY KEY,
  entidad        VARCHAR2(30) NOT NULL,
  id_origen      NUMBER(8)    NOT NULL,
  operacion      VARCHAR2(10) NOT NULL,
  payload_json   CLOB         NOT NULL,
  estado         VARCHAR2(10) DEFAULT 'PENDIENTE' NOT NULL,
  fecha_creacion DATE         DEFAULT SYSDATE NOT NULL,
  fecha_envio    DATE,
  mensaje_error  VARCHAR2(400),
  CONSTRAINT ck_sync_entidad CHECK (entidad IN ('REPORTE_GATO','GATO')),
  CONSTRAINT ck_sync_operacion CHECK (operacion IN ('INSERT','UPDATE','DELETE')),
  CONSTRAINT ck_sync_estado CHECK (estado IN ('PENDIENTE','ENVIADO','ERROR'))
);

-- -----------------------------------------------------
-- 5. AUDITORIA DE LA EF
-- -----------------------------------------------------
CREATE TABLE aud_reporte (
  id_aud      NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_reporte  NUMBER(8),
  tabla       VARCHAR2(30) NOT NULL,
  operacion   VARCHAR2(10) NOT NULL,
  nivel       VARCHAR2(10) NOT NULL,
  usuario     VARCHAR2(30) DEFAULT USER NOT NULL,
  fecha       DATE         DEFAULT SYSDATE NOT NULL,
  detalle     VARCHAR2(400),
  CONSTRAINT ck_aud_nivel CHECK (nivel IN ('FILA','SENTENCIA'))
);

-- -----------------------------------------------------
-- 6. SECUENCIAS
-- -----------------------------------------------------
CREATE SEQUENCE seq_reporte_gato START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_sincronizacion START WITH 1 INCREMENT BY 1;

-- -----------------------------------------------------
-- 7. DATOS DE SALUD
-- El gato 12 queda sin fila en SALUD_GATO a proposito,
-- para probar el estado SIN_DATOS.
-- -----------------------------------------------------
INSERT INTO salud_gato VALUES (1,  'S', 'Pollo');
INSERT INTO salud_gato VALUES (2,  'S', NULL);
INSERT INTO salud_gato VALUES (3,  'S', NULL);
INSERT INTO salud_gato VALUES (4,  'S', NULL);
INSERT INTO salud_gato VALUES (5,  'S', NULL);
INSERT INTO salud_gato VALUES (6,  'S', NULL);
INSERT INTO salud_gato VALUES (7,  'S', 'Polvo');
INSERT INTO salud_gato VALUES (8,  'S', NULL);
INSERT INTO salud_gato VALUES (9,  'S', NULL);
INSERT INTO salud_gato VALUES (10, 'S', NULL);
INSERT INTO salud_gato VALUES (11, 'S', NULL);

INSERT INTO patologia_gato VALUES (1, 2,  'LESION',    'Herida en pata',           DATE '2026-11-02', 'ACTIVA');
INSERT INTO patologia_gato VALUES (2, 5,  'LESION',    'Esguince pata delantera',  DATE '2026-11-01', 'ACTIVA');
INSERT INTO patologia_gato VALUES (3, 9,  'CRONICA',   'Displasia leve de cadera', DATE '2024-11-10', 'CONTROLADA');
INSERT INTO patologia_gato VALUES (4, 10, 'INFECCION', 'Dermatitis fungica',       DATE '2025-09-02', 'RESUELTA');
INSERT INTO patologia_gato VALUES (5, 7,  'CRONICA',   'Insuficiencia renal',      DATE '2025-01-15', 'CONTROLADA');

COMMIT;

-- -----------------------------------------------------
-- 8. COMENTARIOS
-- -----------------------------------------------------
COMMENT ON TABLE reporte_gato IS 'Reporte agregado de consumo por gato y periodo';
COMMENT ON TABLE sincronizacion_nosql IS 'Cola de payloads JSON pendientes de enviar a MongoDB';
COMMENT ON TABLE aud_reporte IS 'Auditoria de triggers de fila y de sentencia de la EF';
COMMENT ON COLUMN reporte_gato.payload_json IS 'Documento JSON que se inserta en la coleccion reportes_consumo';
