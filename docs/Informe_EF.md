# Informe Evaluación Final Transversal
## Biblioteca GatoTeca — Integración Oracle PL/SQL + MongoDB

**Asignatura:** Taller de Base de Datos (BDY1103)  
**Sección:** 004D  
**Docente:** Carlos Orellana  
**Integrantes:** Aolani Caiguan, Felipe Barra, Renata Orellana, Isidora Díaz  
**Motor relacional:** Oracle Database 21c Express Edition (PDB `XEPDB1`)  
**Esquema Oracle:** `GatoTecaDeveloper`  
**Motor NoSQL:** MongoDB Atlas  
**Base de datos NoSQL:** `gatoteca_db`  
**Colecciones:** `gatos`, `reportes_consumo`  
**Repositorio:** rama `ef-transversal`

---

## Índice

1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Contexto y problema](#2-contexto-y-problema)
3. [Objetivos](#3-objetivos)
4. [Alcance y arquitectura](#4-alcance-y-arquitectura)
5. [Modelo relacional de la EF](#5-modelo-relacional-de-la-ef)
6. [Modelo documental NoSQL](#6-modelo-documental-nosql)
7. [Objetos PL/SQL de la EF](#7-objetos-plsql-de-la-ef)
8. [Integración Oracle → MongoDB](#8-integración-oracle--mongodb)
9. [CRUD en MongoDB](#9-crud-en-mongodb)
10. [Pruebas y resultados](#10-pruebas-y-resultados)
11. [Instalación y ejecución](#11-instalación-y-ejecución)
12. [Conclusiones](#12-conclusiones)
13. [Dificultades y aprendizajes](#13-dificultades-y-aprendizajes)
14. [Referencias](#14-referencias)
15. [Anexo: cobertura de la pauta](#15-anexo-cobertura-de-la-pauta)

---

## 1. Resumen ejecutivo

La Evaluación Final Transversal integra los dos mundos trabajados durante la asignatura: el modelo relacional en Oracle de la EP2 y el modelo documental en MongoDB de la EP3.

El proceso central de la EF es el **reporte de consumo y salud por gato, con sincronización hacia MongoDB**:

1. Oracle calcula, para un periodo, cuánto consumió cada gato activo: porciones, gasto, número de alimentaciones y promedio por visita.
2. El mismo proceso obtiene el estado de salud del gato a partir de sus patologías (`SANO`, `EN_TRATAMIENTO`, `CRONICO` o `SIN_DATOS`).
3. Oracle construye un documento JSON con la ficha del gato, el periodo, los totales y el detalle de alimentaciones.
4. El documento se guarda en `REPORTE_GATO` y se encola en `SINCRONIZACION_NOSQL`.
5. La cola se carga en la colección `reportes_consumo` de MongoDB, donde se consulta con filtros, `$elemMatch` y agregaciones.

La solución demuestra, en un solo flujo, los objetos exigidos: `RECORD`, `VARRAY`, cursores con parámetros, loops anidados, excepciones predefinidas y de usuario, funciones y procedimientos standalone, paquetes, triggers de fila y de sentencia, y un CRUD NoSQL completo con validación `$jsonSchema`.

### 1.1 Aplicación Full Stack

Además de los scripts reproducibles, la EF incorpora una **aplicación Full Stack** (frontend + backend, monolito en **Node.js + Express**, sin build step; tecnología elegida libremente, con herramientas de IA permitidas por la pauta). Un único proceso (`npm start` desde `app/`, puerto 3000) sirve la SPA `GatoTeca · Sistema de gestión`, expone la API REST bajo `/api`, ejecuta PL/SQL real contra **Oracle 19c/21c** (`oracledb`, modo thin, sin Instant Client) y opera **MongoDB** (`mongodb`, CRUD real, conexión vía `MONGODB_URI`, base `gatoteca_db`).

* **Frontend** (`app/public/`, vanilla JS + CSS servido por Express): barra lateral con 8 vistas — **Tablero**, **Préstamos**, **Alimentación**, **Gatos y salud**, **Reportes**, **MongoDB**, **Auditoría**, **Acceso / Seguridad**; tablero KPI; formularios con validación; modales; toasts; filtros; indicadores de conexión Oracle/MongoDB; panel `DB_TRACE` con objetos de BD; login + bloqueo tras 3 intentos + desbloqueo + auditoría de acceso; `MongoDB` muestra `reportes_consumo` + `gatos`.
* **Backend** (`app/server.js`, `app/src/oracle.js`, `app/src/mongo.js`, `app/src/api.js`): pool Oracle, transacciones, validator e índices MongoDB, y todos los endpoints.

**Cada objeto de base de datos tiene un uso visible en la aplicación:**

| Objeto | Dónde se ve en la app | Qué hace |
|---|---|---|
| `pkg_reportes_gatoteca.fn_gatos_por_raza` (VARRAY + RECORD + cursor con parámetros) | *Gatos y salud → Ejecutar VARRAY* | Devuelve los gatos de una raza; se muestran en tabla con total (raza `Mestizo` → 9 gatos). |
| `pkg_reportes_gatoteca.fn_gato_por_nombre` (RECORD; `NO_DATA_FOUND` → `ORA-20013`, `TOO_MANY_ROWS` → `ORA-20014`) | *Gatos y salud → Buscar gato* (nombre; `GET /api/gatos/buscar/:nombre`) | Lee una ficha completa por nombre (id, nombre, raza, sexo, fecha de llegada, estado); se muestra en tabla; los errores se propagan con código ORA al toast. El `ZERO_DIVIDE` controlado vive en `fn_promedio_seguro`, verificado en P3. |
| `pkg_reportes_gatoteca.fn_json_perfil_gato` | *Gatos y salud → Perfil JSON* | Genera JSON (`JSON_OBJECT` + `JSON_ARRAYAGG`) con salud y patologías; se muestra en modal. |
| `pkg_reportes_gatoteca.sp_generar_reporte_consumo` (loops anidados gatos→alimentaciones; excepciones de usuario `e_periodo_invalido`, `e_sin_gatos`, `e_sin_consumo`, `e_reporte_duplicado`; `DUP_VAL_ON_INDEX`) | *Reportes → Generar reportes* (periodo, raza, encolar) | Genera/actualiza `REPORTE_GATO`, trigger de fila agrega auditoría; `ORA-20004`, `ORA-20003`, `ORA-20014`, etc. se muestran como error. |
| `pkg_reportes_gatoteca.sp_encolar_reporte` | *Reportes* (check *Encolar para MongoDB* o *Encolar* por fila); *MongoDB → Sincronizar cola* previo | Inserta/actualiza `SINCRONIZACION_NOSQL` `PENDIENTE`. |
| `pkg_reportes_gatoteca.sp_marcar_sincronizado` | Ejecutado por `POST /api/sync` tras cada `replaceOne`/`deleteOne`, con `ENVIADO` o `ERROR` + `mensaje_error` | Cierra el ciclo de la cola con `fecha_envio`. |
| `pkg_gatoteca.sp_registrar_prestamo` + `trg_prestamo_bir` + `trg_prestamo_estado_ejemplar` | *Préstamos → Nuevo préstamo* (socio, ejemplar disponible, empleado; plazo 7 días) | Inserta `PRESTAMO`; `sp_registrar_prestamo` responde `ORA-20013` si el ejemplar no está `DISPONIBLE` / `ORA-20012` si no existe; `trg_prestamo_bir` protege la inserción `ORA-20030` / `ORA-20032`; `trg_prestamo_estado_ejemplar` pasa `EJEMPLAR` a `PRESTADO`. |
| `pkg_gatoteca.sp_devolucion_ejemplar` + `trg_prestamo_estado_ejemplar` + `fn_calcular_multa` + `registrar_multa` (privada) | *Préstamos → Devolver* | Registra devolución; trigger actualiza ejemplar; si hay atraso, multa `$500/día`. |
| `POST /api/multas/:id/pagar` → `UPDATE multa SET pagada='S' WHERE id_multa=:id` + `trg_multa_aud_stmt` | *Préstamos → Pagar multa* | Marca la multa como pagada (`pagada='N'→'S'`); `trg_multa_aud_stmt` agrega `UPDATE` a `aud_gatoteca`. La EP2 no define `sp_pagar_multa`. |
| `pkg_gatoteca.fn_total_gatos_activos` | *Tablero → Gatos registrados* (`GET /api/dashboard`) | Cuenta todos los `GATO`; **Gatos activos** filtra `estado_biblioteca='ACTIVO'`. |
| `pkg_gatoteca.sp_generar_multas_masivo` | *Préstamos → Generar multas vencidas* (`POST /api/multas/masivo`) | Recorre préstamos vencidos sin devolver; `fn_calcular_multa`; `registrar_multa`; `trg_multa_aud_stmt`. |
| `pkg_gatoteca.sp_registrar_alimentacion` + `trg_ef_alimentacion_sentencia` (y `aud_reporte`) | *Alimentación* (gato, alimento, porciones 1–5, socio, empleado; preview de precio; app lista `cantidad * precio`) | `sp_registrar_alimentacion` inserta; `fn_total_alimentacion` **privada** calcula subtotal; trigger de sentencia agrega **1** evento de auditoría por sentencia DML; errores `ORA-20001..ORA-20006`. |
| `fn_ef_ingreso_gato(id_gato, dias)` | *Gatos y salud* (ingreso 30 días por gato y total) y *Tablero* (ingreso 30 días) | Gasto en alimentación del periodo. |
| `sp_ef_actualizar_estado_gato` | *Gatos y salud → Estado* (`ACTIVO` / `ADOPTADO` / `FALLECIDO`) | Cambia `estado_biblioteca`; `ORA-20011`, `ORA-20012`. |
| `trg_ef_reporte_fila` | *Auditoría* + *Tablero* (últimos eventos) | `AFTER INSERT OR UPDATE OR DELETE FOR EACH ROW` en `REPORTE_GATO`; registra `INSERT`/`UPDATE`/`DELETE`, `id_reporte`, usuario, fecha, nivel `FILA`. |
| `trg_ef_alimentacion_sentencia` | *Auditoría* + *Tablero* | `AFTER INSERT OR UPDATE OR DELETE` en `ALIMENTACION`; **1** evento por sentencia, nivel `SENTENCIA`. |
| `aud_gatoteca` (triggers EP2 `trg_prestamo_bir`, `trg_prestamo_estado_ejemplar`, `trg_multa_aud_stmt`, auditoría) | *Auditoría* | Evidencia de triggers heredados de la EP2. |

**CRUD real en MongoDB** (colección `reportes_consumo`, validador `$jsonSchema`, validación estricta `validationLevel: strict`, `validationAction: error`, índice único `uq_gato_periodo` sobre `gato.id_gato + periodo.inicio + periodo.fin`, e índices `ix_estado_salud`, `ix_raza`, creados por `ensureSchema` en la app o por `scripts/03_ef_reportes_crud.mongodb.js`): la vista *MongoDB* implementa **Create** (`insertOne`, `_id` máximo + 1, `origen: "APP"`, `sincronizado: false`), **Read** (`find`, filtro por `gato.nombre` con `$regex`, `estado_salud`), **Update** (`updateOne` + `$set` sobre `estado_salud`, `observaciones`, `sincronizado`; `_id` no se modifica), **Delete** (`deleteOne`), agregaciones (`$group`, `$sort`, `$limit`, `$unwind`, `$project`, `$sum`, `$avg`, `$round`: *por estado*, *top gatos*, *por alimento*, *resumen*), y la **sincronización** Oracle→Mongo (`POST /api/sync` lee `PENDIENTE`, `replaceOne({_id}, doc, {upsert:true})`, marca `ENVIADO`, errores por fila no abortan el resto, si Mongo no responde la cola queda intacta). Si el documento no cumple `$jsonSchema`, MongoDB rechaza (código 121 `DocumentValidationFailure`, traducido por la app a HTTP 400); si choca `uq_gato_periodo`, MongoDB rechaza con código 11000 (HTTP 409). Un documento mínimo inválido (p. ej. `estado_salud: "DESCONOCIDO"`) también queda rechazado.

**Resultado de las pruebas:** los 18 bloques de `anexos/pruebas_ef.sql` se ejecutaron sin errores no controlados. Se generaron 12 reportes (uno por gato activo), se actualizaron correctamente al repetir el proceso, y se dispararon las excepciones y triggers en los casos esperados. La aplicación Full Stack fue verificada contra Oracle XE 21c real y MongoDB Atlas (ver §10.4): ciclo completo Préstamo→Devolución, préstamo bloqueado `ORA-20013` (procedimiento; `trg_prestamo_bir` también `ORA-20030` en inserción directa), alimentación, VARRAY (`Mestizo` → 9), perfil JSON, cambio de estado con restauración, sincronización de 12 documentos `_id` 1–12, creación/edición/eliminación manual, rechazo por `$jsonSchema`, duplicado por clave única, y todas las vistas sin errores de JavaScript. Capturas en `docs/capturas/`.

---

## 2. Contexto y problema

GatoTeca es una biblioteca que combina el préstamo de libros con un café de gatos. Además de la operación bibliotecaria, administra la convivencia, alimentación, salud y adopción de los gatos del espacio.

La EP2 resolvió la operación bibliotecaria con 14 tablas en 3FN (`PRESTAMO`, `MULTA`, `ALIMENTACION`, `GATO`, `RAZA`, `ALIMENTO`, entre otras). La EP3 modeló la ficha del gato como un documento en MongoDB.

La EF debe **unir ambos modelos**, no reemplazarlos. El problema concreto es:

> GatoTeca necesita un reporte periódico de consumo y salud por gato que se calcule en Oracle y quede disponible en MongoDB para consulta y análisis, sin duplicar la lógica de negocio ni perder la trazabilidad del dato.

La información de consumo vive en las tablas `ALIMENTACION` y `ALIMENTO`; la salud, en las nuevas tablas `SALUD_GATO` y `PATOLOGIA_GATO`. El reporte resultante es un documento que combina datos de varias tablas y que se lee como una unidad en MongoDB.

### Decisión de diseño

Se mantiene **Oracle como fuente de verdad transaccional** y **MongoDB como capa de consulta documental**. La integración se resuelve con una cola de sincronización (`SINCRONIZACION_NOSQL`) y un payload JSON generado por PL/SQL. Sobre ambos motores se construye la **aplicación Full Stack** descrita en §1.1: un monolito Node.js/Express (`app/`) que expone la SPA, ejecuta PL/SQL y CRUD MongoDB, y orquesta la sincronización; además los scripts SQL/PL/SQL y el script de MongoDB son reproducibles por separado.

---

## 3. Objetivos

### 3.1 Objetivo general

Diseñar e implementar un proceso integrado entre Oracle PL/SQL y MongoDB que genere, almacene y publique reportes de consumo y salud por gato, aplicando los objetos avanzados del lenguaje y un modelo documental validado.

### 3.2 Objetivos específicos

1. Extender el esquema relacional de la EP2 con las tablas `SALUD_GATO`, `PATOLOGIA_GATO`, `REPORTE_GATO`, `SINCRONIZACION_NOSQL` y `AUD_REPORTE`.
2. Implementar tipos compuestos `RECORD` y `VARRAY` para transportar filas de gatos.
3. Implementar cursores explícitos con parámetros y loops anidados para recorrer gatos y sus alimentaciones.
4. Implementar excepciones predefinidas y definidas por el usuario con mensajes de negocio.
5. Implementar funciones y procedimientos standalone, además de un paquete con especificación y cuerpo.
6. Implementar un trigger de fila y un trigger de sentencia con auditoría.
7. Generar documentos JSON desde Oracle y encolarlos para MongoDB.
8. Crear la colección `reportes_consumo` con validador `$jsonSchema` e índices.
9. Ejecutar un CRUD NoSQL completo: `insertOne`, `insertMany`, `find`, `aggregate`, `updateOne`, `updateMany`, `deleteOne` y `deleteMany`.
10. Documentar las pruebas, los resultados y las decisiones técnicas.
11. Construir una **aplicación Full Stack** (frontend + backend) que integre todos los objetos Oracle y el CRUD MongoDB con propósito visible, reutilizando el trabajo de la EP2 y la EP3; ver defensa de 10 minutos alternando uso y revisión de código en `docs/Guion_Defensa_EF.md`.

---

## 4. Alcance y arquitectura

### 4.1 Alcance incluido

* **Aplicación Full Stack** (`app/`): SPA frontend (8 vistas, formularios, modales, toasts, filtros) + backend Express 5 + API REST `/api`; integración real con Oracle (`oracledb`) y MongoDB (`mongodb`); conexión con el resto de la EP2 (préstamos, multas, alimentación, auditoría) y EP3 (`gatos`, con `reportes_consumo` nuevo); `npm start`.
* Scripts SQL/PL/SQL reproducibles en Oracle 19c/21c.
* Esquema relacional extendido y datos de prueba de salud.
* Paquete `PKG_REPORTES_GATOTECA` con la lógica del reporte.
* Paquete `PKG_GATOTECA` reutilizado para préstamos, devoluciones, multas y alimentación.
* Función y procedimiento standalone.
* Triggers de fila y de sentencia (nuevos `trg_ef_reporte_fila`, `trg_ef_alimentacion_sentencia`; reutilizados `trg_prestamo_bir`, `trg_prestamo_estado_ejemplar`, `trg_multa_aud_stmt`, etc.).
* Cola de sincronización y payload JSON.
* Script MongoDB con validador, índices y CRUD completo.
* Capturas en `docs/capturas/`.
* Informe, presentación y guion de defensa (10 minutos, alternando app y código; individual).

### 4.2 Fuera de alcance

* Migración histórica completa de Oracle a MongoDB.
* Sincronización en tiempo real mediante Change Streams (la sincronización se dispara por `POST /api/sync`, manualmente o por el operador; no hay worker permanente).
* **Login Oracle con bloqueo tras 3 intentos fallidos, rol, auditoría y desbloqueo incluido.** *(Paquete `PKG_EF_SEGURIDAD`, `EF_USUARIOS_SISTEMA`, `EF_USUARIOS_AUDITORIA`, `trg_ef_bloqueo_usuario`, app `Acceso / Seguridad`.)* *Fuera de alcance:* autenticación web de producción, SSO, OAuth, JWT, RBAC completo, MFA, recuperación de contraseña, cifrado en tránsito/reposo adicional, políticas de contraseña reales.
* Despliegue en producción / hospedaje público.

### 4.3 Arquitectura

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│  FRONTEND  (app/public/, SPA vanilla JS + CSS, servida por Express)          │
│  GatoTeca · Sistema de gestión                                               │
│  Tablero · Préstamos · Alimentación · Gatos y salud · Reportes ·             │
│  MongoDB · Auditoría      + formularios, modales, toasts, filtros             │
└───────────────────────────────────┬──────────────────────────────────────────┘
                                    │  fetch()  →  /api/...   (JSON REST)
                                    ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  BACKEND  (Node.js + Express 5 · monolito · app/server.js, app/src/)         │
│                                                                              │
│  src/api.js     rutas REST; validación; llamadas PL/SQL; transacciones;      │
│                 sincronización Oracle→Mongo; CRUD + agregaciones Mongo       │
│  src/oracle.js  pool oracledb (thin); all/one/call/transaction/callReturning/│
│                 callWithOutput; dbError                                      │
│  src/mongo.js   MongoClient; $jsonSchema; índices; mongoStatus; getReportes  │
└──────────────┬───────────────────────────────────────────┬───────────────────┘
               │  PL/SQL  (BEGIN pkg... END; SELECT...)    │  BSON documents
               ▼                                           ▼
┌──────────────────────────────────────────────┐   ┌───────────────────────────┐
│  ORACLE DATABASE 19c / 21c (XE 21c probado)  │   │  MONGODB ATLAS            │
│  schema GatoTecaDeveloper                    │   │  base gatoteca_db         │
│                                              │   │                           │
│  EP2: GATO RAZA ALIMENTACION ALIMENTO        │   │  gatos        (EP3)       │
│       PRESTAMO EJEMPLAR LIBRO SOCIO EMPLEADO │   │  reportes_consumo (EF)    │
│       MULTA AUD_GATOTECA                     │   │   • validador $jsonSchema │
│  EF : SALUD_GATO PATOLOGIA_GATO REPORTE_GATO │   │   • uq_gato_periodo único │
│       SINCRONIZACION_NOSQL AUD_REPORTE       │   │   • ix_estado_salud       │
│       + columna gato.estado_biblioteca       │   │   • ix_raza               │
│                                              │   │   • CRUD + agregaciones   │
│  PKG_GATOTECA           (EP2 reutilizado)    │   └───────────────────────────┘
│  PKG_REPORTES_GATOTECA  (EF: RECORD VARRAY   │
│     cursores loops excepciones JSON cola)     │
│  fn_ef_ingreso_gato  sp_ef_actualizar_...    │
│  triggers fila/sentencia + triggers EP2      │
└──────────────────────────────────────────────┘

Ciclo principal:
  POST /api/reportes/generar → sp_generar_reporte_consumo (+ sp_encolar_reporte)
  → SINCRONIZACION_NOSQL PENDIENTE
  → POST /api/sync → replaceOne(..., {upsert:true}) en reportes_consumo
  → sp_marcar_sincronizado ENVIADO | ERROR
```

---

## 5. Modelo relacional de la EF

El script `database/03_ef_esquema.sql` se ejecuta después de `01_gatoteca_init.sql` y `02_objetos_apoyo.sql`. Es idempotente: elimina y recrea solo sus propios objetos. El script `database/04_ef_acceso.sql` se ejecuta después de la EF y agrega `EF_USUARIOS_SISTEMA`, `EF_USUARIOS_AUDITORIA`, `SEQ_EF_USUARIOS`, seeds demo e índice; es re-ejecutable y no sobrescribe intentos ni claves existentes.

### 5.1 Cambio en la tabla `GATO`

Se agrega la columna `ESTADO_BIBLIOTECA` para alinear el modelo relacional con el documental:

```sql
ALTER TABLE gato ADD (
  estado_biblioteca VARCHAR2(10) DEFAULT 'ACTIVO' NOT NULL
  CONSTRAINT ck_gato_estado_bib
  CHECK (estado_biblioteca IN ('ACTIVO','ADOPTADO','FALLECIDO'))
);
```

El script verifica `USER_TAB_COLUMNS` antes de alterar, por lo que puede repetirse sin error.

### 5.2 Tablas nuevas

| Tabla | Propósito | Clave / restricción |
|---|---|---|
| `SALUD_GATO` | Datos base de salud del gato | PK `id_gato`, FK a `GATO` |
| `PATOLOGIA_GATO` | Patologías con tipo, fecha y estado | PK `id_patologia`, FK a `GATO` |
| `REPORTE_GATO` | Reporte agregado por gato y periodo | PK `id_reporte`, única `(id_gato, periodo_inicio, periodo_fin)` |
| `SINCRONIZACION_NOSQL` | Cola de payloads hacia MongoDB | PK `id_sync`, estado `PENDIENTE/ENVIADO/ERROR` |
| `AUD_REPORTE` | Auditoría de triggers | PK `id_aud` IDENTITY, nivel `FILA/SENTENCIA` |
| `EF_USUARIOS_SISTEMA` *(script 04)* | Usuarios del sistema y bloqueo | PK `id_usuario`, `username UNIQUE`, `password_hash` SHA-256, `rol`, `intentos_fallidos 0..3`, `estado_cuenta ACTIVA/BLOQUEADA`, `fecha_bloqueo`, `ultimo_acceso` |
| `EF_USUARIOS_AUDITORIA` *(script 04)* | Auditoría de acceso | PK `id_aud` IDENTITY, `id_usuario`, `username`, `evento`, `detalle`, `fecha`, `usuario_bd` |

### 5.3 Diccionario de datos principal

#### `SALUD_GATO`

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id_gato` | `NUMBER(5)` | No | PK y FK a `GATO` |
| `esterilizado` | `CHAR(1)` | No | `S` o `N` |
| `alergias` | `VARCHAR2(200)` | Sí | Texto libre |

#### `PATOLOGIA_GATO`

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id_patologia` | `NUMBER(5)` | No | PK |
| `id_gato` | `NUMBER(5)` | No | FK a `GATO` |
| `tipo` | `VARCHAR2(12)` | No | `LESION`, `INFECCION`, `CRONICA` |
| `nombre` | `VARCHAR2(100)` | No | Descripción |
| `fecha` | `DATE` | No | Fecha de diagnóstico |
| `estado` | `VARCHAR2(12)` | No | `ACTIVA`, `CONTROLADA`, `RESUELTA` |

#### `REPORTE_GATO`

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id_reporte` | `NUMBER(8)` | No | PK, desde `SEQ_REPORTE_GATO` |
| `id_gato` | `NUMBER(5)` | No | FK a `GATO` |
| `periodo_inicio` | `DATE` | No | Inicio truncado |
| `periodo_fin` | `DATE` | No | Fin truncado |
| `total_porciones` | `NUMBER(6)` | No | Suma de porciones |
| `total_gastado` | `NUMBER(10)` | No | Suma de subtotales |
| `num_alimentaciones` | `NUMBER(5)` | No | Cantidad de registros |
| `promedio_por_visita` | `NUMBER(10,2)` | No | Gasto / alimentaciones |
| `estado_salud` | `VARCHAR2(20)` | No | `SIN_DATOS`, `SANO`, `EN_TRATAMIENTO`, `CRONICO` |
| `payload_json` | `CLOB` | Sí | Documento para MongoDB |
| `fecha_generacion` | `DATE` | No | `SYSDATE` |

La restricción `UNIQUE (id_gato, periodo_inicio, periodo_fin)` es la que permite detectar un reporte duplicado y actualizarlo en lugar de insertarlo dos veces.

#### `SINCRONIZACION_NOSQL`

| Columna | Tipo | Descripción |
|---|---|---|
| `id_sync` | `NUMBER(8)` | PK, desde `SEQ_SINCRONIZACION` |
| `entidad` | `VARCHAR2(30)` | `REPORTE_GATO` o `GATO` |
| `id_origen` | `NUMBER(8)` | Id del registro de origen |
| `operacion` | `VARCHAR2(10)` | `INSERT`, `UPDATE`, `DELETE` |
| `payload_json` | `CLOB` | Documento listo para MongoDB |
| `estado` | `VARCHAR2(10)` | `PENDIENTE`, `ENVIADO`, `ERROR` |
| `fecha_creacion` | `DATE` | Alta en la cola |
| `fecha_envio` | `DATE` | Confirmación de carga |
| `mensaje_error` | `VARCHAR2(400)` | Detalle de fallo |

#### `EF_USUARIOS_SISTEMA`

| Columna | Tipo | Descripción |
|---|---|---|
| `id_usuario` | `NUMBER(8)` | PK, `SEQ_EF_USUARIOS` |
| `username` | `VARCHAR2(50)` | Único; comparación `UPPER(username)` |
| `password_hash` | `VARCHAR2(64)` | SHA-256 hex; contraseña nunca se guarda |
| `rol` | `VARCHAR2(30)` | `ADMIN`, `BIBLIOTECARIO`, ... |
| `intentos_fallidos` | `NUMBER(2)` | `0..3`; `CHECK`; 3 dispara trigger |
| `estado_cuenta` | `VARCHAR2(10)` | `ACTIVA`, `BLOQUEADA` |
| `fecha_bloqueo` | `DATE` | `SYSDATE` al bloquear; `NULL` al desbloquear |
| `ultimo_acceso` | `DATE` | Último login exitoso |
| `fecha_creacion` | `DATE` | `SYSDATE` |

#### `EF_USUARIOS_AUDITORIA`

`id_aud`, `id_usuario`, `username`, `evento`, `detalle`, `fecha`, `usuario_bd`. Eventos `LOGIN_FALLIDO`, `LOGIN_EXITOSO`, `LOGIN_CUENTA_BLOQUEADA`, `CUENTA_BLOQUEADA`, `CUENTA_DESBLOQUEADA`, `USUARIO_INEXISTENTE`. No se registra contraseña ni `password_hash`.

### 5.4 Datos de salud sembrados

| Gato | Esterilizado | Alergias | Patologías |
|---|---|---|---|
| 1 Nana | S | Pollo | Sin patologías |
| 2 Laboon | S | — | Lesión activa |
| 5 Naruto | S | — | Lesión activa |
| 7 Michi | S | Polvo | Crónica controlada |
| 9 Morocha | S | — | Crónica controlada |
| 10 Maki | S | — | Infección resuelta |
| 12 Jaspeao | — | — | Sin fila en `SALUD_GATO` (caso `SIN_DATOS`) |

La ausencia intencional del gato 12 permite demostrar el estado `SIN_DATOS`.

---

## 6. Modelo documental NoSQL

### 6.1 Colección `reportes_consumo`

La colección se crea en `scripts/03_ef_reportes_crud.mongodb.js` con validación estricta. El `_id` es el mismo `id_reporte` de Oracle, lo que hace la carga idempotente.

```javascript
db.createCollection("reportes_consumo", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["_id", "gato", "periodo", "consumo", "estado_salud",
                 "detalle_alimentaciones", "generado_en"],
      properties: {
        _id: { bsonType: "int" },
        gato: {
          bsonType: "object",
          required: ["id_gato", "nombre", "raza", "sexo", "estado_biblioteca"],
          properties: {
            id_gato: { bsonType: "int" },
            nombre: { bsonType: "string" },
            raza: { bsonType: "string" },
            sexo: { enum: ["M", "H"] },
            estado_biblioteca: { enum: ["ACTIVO", "ADOPTADO", "FALLECIDO"] }
          }
        },
        periodo: {
          bsonType: "object",
          required: ["inicio", "fin"],
          properties: {
            inicio: { bsonType: "date" },
            fin: { bsonType: "date" }
          }
        },
        consumo: {
          bsonType: "object",
          required: ["total_porciones", "total_gastado",
                     "num_alimentaciones", "promedio_por_visita"],
          properties: {
            total_porciones: { bsonType: "int", minimum: 0 },
            total_gastado: { bsonType: "number", minimum: 0 },
            num_alimentaciones: { bsonType: "int", minimum: 0 },
            promedio_por_visita: { bsonType: "number", minimum: 0 }
          }
        },
        estado_salud: {
          enum: ["SIN_DATOS", "SANO", "EN_TRATAMIENTO", "CRONICO"]
        },
        detalle_alimentaciones: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["fecha", "alimento", "cantidad", "precio", "subtotal"],
            properties: {
              fecha: { bsonType: "date" },
              alimento: { bsonType: "string" },
              cantidad: { bsonType: "int", minimum: 1 },
              precio: { bsonType: "number", minimum: 0 },
              subtotal: { bsonType: "number", minimum: 0 }
            }
          }
        },
        generado_en: { bsonType: "date" },
        sincronizado: { bsonType: "bool" }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
```

Índices:

```javascript
db.reportes_consumo.createIndex(
  { "gato.id_gato": 1, "periodo.inicio": 1, "periodo.fin": 1 },
  { unique: true, name: "uq_gato_periodo" }
);
db.reportes_consumo.createIndex({ estado_salud: 1 }, { name: "ix_estado_salud" });
db.reportes_consumo.createIndex({ "gato.raza": 1 }, { name: "ix_raza" });
```

### 6.2 Documento de ejemplo

Documento cargado en MongoDB a partir de la salida de `sp_generar_reporte_consumo` para Nana. El `_id` corresponde al `id_reporte` de Oracle:

```json
{
  "_id": 1,
  "gato": {
    "id_gato": 1,
    "nombre": "Nana",
    "raza": "Mestizo",
    "sexo": "H",
    "estado_biblioteca": "ACTIVO"
  },
  "periodo": { "inicio": "2026-11-11", "fin": "2026-12-11" },
  "consumo": {
    "total_porciones": 4,
    "total_gastado": 4900,
    "num_alimentaciones": 3,
    "promedio_por_visita": 1633.33
  },
  "estado_salud": "SANO",
  "detalle_alimentaciones": [
    { "fecha": "2026-11-21", "alimento": "Pate de Pollo", "cantidad": 1, "precio": 1500, "subtotal": 1500 },
    { "fecha": "2026-11-22", "alimento": "Snack de Atun", "cantidad": 2, "precio": 800, "subtotal": 1600 },
    { "fecha": "2026-12-10", "alimento": "Sobre de Salmon", "cantidad": 1, "precio": 1800, "subtotal": 1800 }
  ],
  "generado_en": "2026-12-11T18:18:35"
}
```

En MongoDB las fechas se almacenan como tipo `Date` y `generado_en` como `Date`; la conversión ocurre en el proceso de carga. En el documento cargado se agrega `sincronizado: true` para marcar el reporte como publicado. El payload completo está en `anexos/reporte_consumo_ejemplo.json`.

### 6.3 Relacional vs. documental

| Aspecto | Oracle (reporte) | MongoDB (reporte) |
|---|---|---|
| Unidad de lectura | Varias tablas + `JOIN` | Un documento |
| Detalle de alimentaciones | Filas en `ALIMENTACION` | Arreglo embebido |
| Esquema | Rígido, columnas tipadas | Flexible, validado con `$jsonSchema` |
| Duplicados | Restricción `UNIQUE` | Índice único compuesto |
| Consulta del tablero | Agregaciones SQL | `find`, `$elemMatch`, `aggregate` |
| Integración | Fuente de verdad | Capa de consulta/publicación |

La decisión de embeber `detalle_alimentaciones` responde a que el detalle se lee siempre junto con el reporte y no se actualiza por separado. Esto evita una colección adicional y reduce las lecturas del tablero.

---

## 7. Objetos PL/SQL de la EF

### 7.1 Tipos compuestos `RECORD` y `VARRAY`

En la especificación del paquete se declaran dos tipos públicos:

```sql
TYPE t_gato_rec IS RECORD (
    id_gato       gato.id_gato%TYPE,
    nombre        gato.nombre%TYPE,
    nombre_raza   raza.nombre%TYPE,
    sexo          gato.sexo%TYPE,
    fecha_llegada gato.fecha_llegada%TYPE,
    estado        gato.estado_biblioteca%TYPE
);

TYPE t_gatos_varray IS VARRAY(50) OF t_gato_rec;
```

`t_gato_rec` se usa en `fn_gato_por_nombre` para devolver una fila completa. `t_gatos_varray` se usa en `fn_gatos_por_raza` y en `sp_generar_reporte_consumo` para acumular los gatos procesados.

Uso del VARRAY:

```sql
v_arr := pkg_reportes_gatoteca.fn_gatos_por_raza('Mestizo');

FOR i IN 1 .. v_arr.COUNT LOOP
    DBMS_OUTPUT.PUT_LINE(v_arr(i).id_gato || ' - ' || v_arr(i).nombre);
END LOOP;
```

Resultado de la prueba:

```text
Cantidad de gatos Mestizo: 9
1 - Nana - Mestizo - ACTIVO
3 - Amira - Mestizo - ACTIVO
4 - Pandora - Mestizo - ACTIVO
5 - Naruto - Mestizo - ACTIVO
7 - Michi - Mestizo - ACTIVO
8 - Ñaña - Mestizo - ACTIVO
10 - Maki - Mestizo - ACTIVO
11 - Negra - Mestizo - ACTIVO
12 - Jaspeao - Mestizo - ACTIVO
```

### 7.2 Cursores con parámetros y loops anidados

El paquete declara dos cursores explícitos:

```sql
CURSOR c_gatos (p_id_raza NUMBER, p_estado VARCHAR2) IS
    SELECT g.id_gato, g.nombre, r.nombre AS raza,
           g.sexo, g.fecha_llegada, g.estado_biblioteca
      FROM gato g
      JOIN raza r ON r.id_raza = g.id_raza
     WHERE (p_id_raza IS NULL OR g.id_raza = p_id_raza)
       AND g.estado_biblioteca = p_estado
     ORDER BY g.id_gato;

CURSOR c_consumo (p_id_gato NUMBER, p_fecha_inicio DATE, p_fecha_fin DATE) IS
    SELECT a.id_alimentacion, a.fecha, a.cantidad,
           al.nombre AS alimento, al.precio,
           a.cantidad * al.precio AS subtotal
      FROM alimentacion a
      JOIN alimento al ON al.id_alimento = a.id_alimento
     WHERE a.id_gato = p_id_gato
       AND TRUNC(a.fecha) BETWEEN TRUNC(p_fecha_inicio) AND TRUNC(p_fecha_fin)
     ORDER BY a.fecha;
```

El procedimiento principal usa un **loop externo** sobre los gatos activos y un **loop interno** sobre sus alimentaciones:

```sql
FOR r_gato IN c_gatos(p_id_raza, c_estado_activo) LOOP
    v_total_porciones := 0;
    v_total_gastado := 0;
    v_num_alimentaciones := 0;

    BEGIN
        FOR r_consumo IN c_consumo(r_gato.id_gato, v_inicio, v_fin) LOOP
            v_total_porciones    := v_total_porciones + r_consumo.cantidad;
            v_total_gastado      := v_total_gastado + r_consumo.subtotal;
            v_num_alimentaciones := v_num_alimentaciones + 1;
        END LOOP;

        IF v_num_alimentaciones = 0 THEN
            RAISE e_sin_consumo;
        END IF;

        -- Cálculo del promedio y del estado de salud...
    EXCEPTION
        WHEN e_sin_consumo THEN
            DBMS_OUTPUT.PUT_LINE('Sin consumo en el periodo: ' || r_gato.nombre);
    END;
END LOOP;
```

El cursor externo aplica el filtro por raza y estado; el interno aplica el filtro por gato y periodo. La combinación permite procesar varios gatos y, para cada uno, varios consumos, sin cursores anidados declarados globalmente.

### 7.3 Excepciones

#### Excepciones definidas por el usuario

```sql
e_sin_gatos         EXCEPTION;
e_sin_consumo       EXCEPTION;
e_periodo_invalido  EXCEPTION;
e_reporte_duplicado EXCEPTION;
PRAGMA EXCEPTION_INIT(e_reporte_duplicado, -20002);
```

| Excepción | Se lanza cuando | Resultado |
|---|---|---|
| `e_periodo_invalido` | Inicio nulo o fin menor que inicio | `ORA-20004` |
| `e_sin_gatos` | Ningún gato cumple el filtro | `ORA-20003` |
| `e_sin_consumo` | Un gato no tiene alimentaciones en el periodo | Mensaje y continúa con el siguiente |
| `e_reporte_duplicado` | Se repite gato + periodo (`DUP_VAL_ON_INDEX`) | Actualiza el reporte existente |

#### Excepciones predefinidas usadas

| Excepción | Dónde se usa | Manejo |
|---|---|---|
| `NO_DATA_FOUND` | `fn_gato_por_nombre`, `fn_json_perfil_gato`, `sp_encolar_reporte` | `ORA-20013`, `ORA-20005`, `ORA-20007` |
| `TOO_MANY_ROWS` | `fn_gato_por_nombre`, `fn_json_perfil_gato` | `ORA-20014`, `ORA-20006` |
| `DUP_VAL_ON_INDEX` | `INSERT` en `REPORTE_GATO` | Convierte a `e_reporte_duplicado` |
| `ZERO_DIVIDE` | `fn_promedio`, `fn_promedio_seguro`, app `GET /api/promedio-seguro` | Devuelve `0` |
| `OTHERS` | Loop de reportes | Audita el error y continúa |

Resultados reales:

```text
Promedio seguro (100 / 0): 0
Error esperado: ORA-20004: Periodo invalido...
Error esperado: ORA-20003: No se genero ningun reporte...
Error esperado: ORA-20013: No existe un gato llamado GatoInexistente
Error esperado: ORA-20014: Hay mas de un gato llamado Nana
```

### 7.4 Paquete `PKG_REPORTES_GATOTECA`

La especificación declara tipos, excepciones y API pública. El cuerpo implementa helpers privados, la lógica del reporte y la cola de sincronización.

| Objeto | Tipo | Propósito |
|---|---|---|
| `t_gato_rec` | Tipo `RECORD` | Fila de gato |
| `t_gatos_varray` | Tipo `VARRAY(50)` | Colección de gatos |
| `fn_gatos_por_raza` | Función | Devuelve VARRAY de gatos de una raza |
| `fn_gato_por_nombre` | Función | Devuelve un RECORD por nombre |
| `fn_promedio_seguro` | Función | Promedio con `ZERO_DIVIDE` controlado |
| `fn_json_perfil_gato` | Función | Documento JSON de ficha y salud |
| `sp_generar_reporte_consumo` | Procedimiento | Genera reportes del periodo |
| `sp_encolar_reporte` | Procedimiento | Inserta el payload en la cola |
| `sp_marcar_sincronizado` | Procedimiento | Marca `ENVIADO` o `ERROR` |

El paquete incluye una **sección de inicialización** que se ejecuta una vez por sesión:

```sql
BEGIN
    DBMS_OUTPUT.PUT_LINE('pkg_reportes_gatoteca inicializado.');
END pkg_reportes_gatoteca;
```

Salida observada en la primera llamada:

```text
pkg_reportes_gatoteca inicializado.
```

### 7.5 Función y procedimiento standalone

#### `fn_ef_ingreso_gato`

Función fuera de paquete, usable directamente en SQL:

```sql
SELECT g.id_gato,
       g.nombre,
       fn_ef_ingreso_gato(g.id_gato) AS ingreso_30_dias
  FROM gato g
 ORDER BY g.id_gato;
```

Resultado parcial:

```text
ID_GATO NOMBRE        INGRESO_30_DIAS
------- ------------- ---------------
      1 Nana                     4900
      2 Laboon                   1600
      3 Amira                    1000
      4 Pandora                  2700
      5 Naruto                   1800
```

La función valida que `p_dias` no sea negativo (`ORA-20015`) y devuelve `0` si el gato no existe.

#### `sp_ef_actualizar_estado_gato`

Procedimiento standalone con excepción de usuario:

```sql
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
EXCEPTION
    WHEN e_estado_invalido THEN
        RAISE_APPLICATION_ERROR(-20012, 'Estado invalido: ' || p_estado);
END;
```

Resultados:

```text
Gato 1 actualizado a ADOPTADO
Gato 1 actualizado a ACTIVO
Error esperado: ORA-20012: Estado invalido: DESCONOCIDO...
```

### 7.6 Triggers de fila y de sentencia

#### Trigger de fila sobre `REPORTE_GATO`

```sql
CREATE OR REPLACE TRIGGER trg_ef_reporte_fila
AFTER INSERT OR UPDATE OR DELETE ON reporte_gato
FOR EACH ROW
DECLARE
    v_operacion  VARCHAR2(10);
    v_id_reporte NUMBER(8);
BEGIN
    IF INSERTING THEN
        v_operacion := 'INSERT';  v_id_reporte := :NEW.id_reporte;
    ELSIF UPDATING THEN
        v_operacion := 'UPDATE';  v_id_reporte := :NEW.id_reporte;
    ELSE
        v_operacion := 'DELETE';  v_id_reporte := :OLD.id_reporte;
    END IF;

    INSERT INTO aud_reporte (id_reporte, tabla, operacion, nivel, detalle)
    VALUES (v_id_reporte, 'REPORTE_GATO', v_operacion, 'FILA',
            'Trigger de fila sobre REPORTE_GATO');
END;
```

Se ejecuta una vez por cada fila afectada. Por eso la generación de 12 reportes agrega 12 filas de auditoría.

#### Trigger de sentencia sobre `ALIMENTACION`

```sql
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
END;
```

Se ejecuta **una vez por sentencia**, sin importar cuántas filas afecte. En la prueba se actualizaron 3 filas y la auditoría subió solo 1.

Resultados:

```text
P12. Trigger de FILA
AUD_ANTES = 24 → 1 fila actualizada → AUD_DESPUES = 25  (+1)

P13. Trigger de SENTENCIA
AUD_ANTES = 25 → 3 filas actualizadas → AUD_DESPUES = 26  (+1)
```

---

### 7.7 Paquete `PKG_EF_SEGURIDAD`, login + bloqueo tras 3 intentos

**Archivos:** `database/04_ef_acceso.sql`, `packages/pkg_ef_seguridad.sql`, `triggers/trg_ef_acceso.sql`, `app/src/api.js`, `app/public/app.js`, `app/public/index.html`. 

**Tipos y constructores**

* `t_usuario_rec IS RECORD` (`id_usuario`, `username`, `rol`, `intentos_fallidos`, `estado_cuenta`, `fecha_bloqueo`, `ultimo_acceso`).
* **Públicos `SPEC`:** `fn_usuario_rec_vacio RETURN t_usuario_rec` (sin parámetros); `fn_crear_usuario_rec(...) RETURN t_usuario_rec` (con parámetros).
* **Privados `BODY`:** `fn_construir_usuario_rec(...) RETURN t_usuario_rec`, llamado por `fn_usuario_rec_vacio`, `fn_crear_usuario_rec`, `sp_ef_autenticar_usuario`. También `fn_hash_sha256`, `pr_registrar_intento_fallido`, `pr_auditar_autonomo`, `c_max_intentos=3`.

**Procedimientos públicos**

```sql
PROCEDURE sp_ef_autenticar_usuario (
    p_username      IN VARCHAR2,
    p_password      IN VARCHAR2,
    p_id_usuario    OUT NUMBER,
    p_rol           OUT VARCHAR2,
    p_ultimo_acceso OUT DATE,
    p_mensaje       OUT VARCHAR2
);

PROCEDURE sp_ef_desbloquear_usuario(p_username IN VARCHAR2);
```

1. Usuario no existe: `NO_DATA_FOUND` interno → `e_usuario_inexistente` → `RAISE_APPLICATION_ERROR(-20040,...)`. No se incrementa ninguna otra cuenta. 
2. Cuenta `BLOQUEADA`: `e_cuenta_bloqueada` → `ORA-20041`. No permite login aunque la contraseña sea correcta. 
3. Contraseña incorrecta en `ACTIVA`: `e_password_invalido` → `ORA-20042`; `pr_registrar_intento_fallido` incrementa `intentos_fallidos`; en el tercer error `ORA-20041`. 
   * intento 1 `ORA-20042`, `1/3`; intento 2 `ORA-20042`, `2/3`; intento 3 `ORA-20041`, `3/3 BLOQUEADA`; intento 4 `ORA-20041`. 
   * `PRAGMA AUTONOMOUS_TRANSACTION` hace `UPDATE`, `INSERT` auditoría, `COMMIT` en `pr_registrar_intento_fallido`; si el caller hace `RAISE_APPLICATION_ERROR`, su `ROLLBACK` no borra el conteo. `pr_auditar_autonomo` usa `COMMIT` autónomo para eventos no bloqueantes. 
4. Credenciales vacías `e_credenciales_vacias` → `ORA-20043`; estado inválido `e_estado_invalido` → `ORA-20044`. `ZERO_DIVIDE`, `TOO_MANY_ROWS`, `DUP_VAL_ON_INDEX` se capturan en otros objetos donde aplica. 
5. Correcto: verifica `STANDARD_HASH(p_password,'SHA256') = password_hash`, reinicia `intentos_fallidos=0`, `estado_cuenta='ACTIVA'`, `fecha_bloqueo=NULL`, `ultimo_acceso=SYSDATE`; `LOGIN_EXITOSO`; devuelve `id`, `rol`, `ultimo_acceso`, `mensaje`, `t_usuario_rec`. 
6. `sp_ef_desbloquear_usuario` `SELECT`; `NO_DATA_FOUND`→`ORA-20040`; `UPDATE intentos=0,ACTIVA,fecha_bloqueo=NULL`; `CUENTA_DESBLOQUEADA`. No borra historial. 

**Trigger `trg_ef_bloqueo_usuario`**

```sql
CREATE OR REPLACE TRIGGER trg_ef_bloqueo_usuario
BEFORE UPDATE OF intentos_fallidos ON ef_usuarios_sistema
FOR EACH ROW
BEGIN
    IF :NEW.intentos_fallidos >= 3 THEN
        :NEW.estado_cuenta := 'BLOQUEADA';
        :NEW.fecha_bloqueo := SYSDATE;
        INSERT INTO ef_usuarios_auditoria (..., evento, ...)
        VALUES (..., 'CUENTA_BLOQUEADA', ...);
    END IF;
END;
```

* **Qué dispara:** cualquier `UPDATE` que afecte `intentos_fallidos`, incluido el `+1` del procedimiento. `UPDATE` sin cambio de valor también dispara si Oracle considera la columna actualizada. Condición `>=3` bloquea. `UPDATE intentos=0` no bloquea. 
* **Por qué:** invariante `intentos_fallidos >=3 => BLOQUEADA`, `fecha_bloqueo`, evento auditable; `FOR EACH ROW` porque el bloqueo es por cuenta/usuario. No `FOR EACH ROW` vs sentencia confusión. 
* **ORA-04091:** tabla mutante evitado; trigger no inserta en `ef_usuarios_sistema`, solo modifica `:NEW`, y audita en `ef_usuarios_auditoria`, tabla separada. No hay `PRAGMA AUTONOMOUS_TRANSACTION` en el trigger; no hace `COMMIT`. 
* **Frontend:** `renderSeguridad`, intentos `1/3`, `2/3`, `3/3`, `BLOQUEADA`, `ORA-20041`, `ORA-20042`, `ORA-20040`, `ORA-20043`, `fecha_bloqueo`, `auditoría`, `Desbloquear cuenta (Demo)`. Panel `DB_TRACE`. 
* **API:** `POST /api/auth/login`, `POST /api/auth/desbloquear`, `GET /api/auth/usuarios`, `GET /api/auth/auditoria`, `GET /api/auth/usuario-rec-vacio`. 

**Credenciales exclusivamente demo (documentadas en README):** `admin_gatoteca / GatoTeca2026!`, `bibliotecario / Biblioteca2026!`. No `.env`, no producción, no contraseñas reales, no `password_hash` en respuestas, no contraseña en auditoría. 

**Pruebas:** P19 auditoría rúbrica; P19b constructores; P20 1→2→3→4; P21 auditoría; P22 desbloqueo + login; P23 `NO_DATA_FOUND`, usuario inexistente, excepciones; P24 limpieza; verificación app 3 intentos + reset. 

---

## 8. Integración Oracle → MongoDB

### 8.1 Flujo

**Desde la aplicación Full Stack** (vista *Reportes* → *Generar reportes*; vista *MongoDB* → *Sincronizar cola*; o *Tablero* → *Sincronizar ahora*):

```text
1. FRONTEND  →  POST /api/reportes/generar  { inicio, fin, id_raza?, encolar: true }

2. BACKEND  →  BEGIN pkg_reportes_gatoteca.sp_generar_reporte_consumo(
                   TO_DATE(:inicio,'YYYY-MM-DD'), TO_DATE(:fin,'YYYY-MM-DD'), :raza
                 ); END;

   Oracle (inside sp_generar_reporte_consumo):
   a. Valida el periodo            (e_periodo_invalido  → ORA-20004)
   b. Recorre gatos activos con c_gatos(p_id_raza, 'ACTIVO')
   c. Recorre alimentaciones con c_consumo(id_gato, inicio, fin)
   d. Acumula totales, calcula promedio con fn_promedio (privada; fn_promedio_seguro expone el mismo patrón)
      y el estado de salud con salud_gato + patologia_gato
   e. Construye el JSON con ficha, consumo y detalle
   f. Inserta en REPORTE_GATO o actualiza (e_reporte_duplicado / DUP_VAL_ON_INDEX)
   g. Trigger trg_ef_reporte_fila audita cada inserción/actualización

3. Si encolar=true, BACKEND → BEGIN pkg_reportes_gatoteca.sp_encolar_reporte(:id); END;
   por cada reporte generado.  → SINCRONIZACION_NOSQL PENDIENTE
   (sp_encolar_reporte valida existencia — ORA-20007, si ya hay PENDIENTE no duplica;
    operación por defecto 'INSERT'; admite p_operacion INSERT/UPDATE/DELETE — ORA-20008;
    una fila ya ENVIADO/ERROR no bloquea reencolar; las ya PENDIENTE no se duplican)

4. SINCRONIZACIÓN  (por fila, en orden id_sync; errores por fila no abortan el resto)
   a. Si Mongo no responde (mongoStatus=false) → 503, la cola queda intacta.
   b. SELECT id_sync, id_origen, operacion, payload_json
        FROM sincronizacion_nosql WHERE estado='PENDIENTE' ORDER BY id_sync
   c. payloadToDocument(JSON.parse(payload_json), id_origen):
      _id Int32(id_reporte); tipos BSON int32/double; fechas Date; sincronizado:true
   d. operacion='DELETE'  →  db.reportes_consumo.deleteOne({ _id })
      resto            →  db.reportes_consumo.replaceOne({ _id }, doc, { upsert: true })
   e. ÉXITO  →  BEGIN pkg_reportes_gatoteca.sp_marcar_sincronizado(:id,'ENVIADO',NULL); END;
   f. ERROR  →  BEGIN pkg_reportes_gatoteca.sp_marcar_sincronizado(:id,'ERROR',:mensaje); END;
                (mensaje truncado; la cola no pierde datos; puede reintentarse)

5. También disponibles: POST /api/reportes/:id/encolar;  GET /api/reportes/:id/payload;
   GET /api/sync;  GET /api/mongo/reportes...
```

**Equivalencia en MongoDB Playground** (mismo contrato; script `scripts/03_ef_reportes_crud.mongodb.js`):

```text
1. sp_generar_reporte_consumo(...); sp_encolar_reporte(id_reporte);   [Oracle]
2. payload → db.reportes_consumo.insertOne(payload)   (o replaceOne/upsert)
3. sp_marcar_sincronizado(id_sync, 'ENVIADO');        [Oracle]
```

### 8.2 Estructura del payload

El payload se genera con `JSON_OBJECT`, `JSON_ARRAYAGG` y `JSON_QUERY`. El detalle de alimentaciones se construye con una subconsulta agregada:

```sql
'detalle_alimentaciones' VALUE JSON_QUERY(
    (
        SELECT NVL(
                   JSON_ARRAYAGG(
                       JSON_OBJECT(
                           'fecha'    VALUE TO_CHAR(a.fecha, 'YYYY-MM-DD'),
                           'alimento' VALUE al.nombre,
                           'cantidad' VALUE a.cantidad,
                           'precio'   VALUE al.precio,
                           'subtotal' VALUE a.cantidad * al.precio
                       )
                       ORDER BY a.fecha
                   ),
                   JSON_ARRAY()
               )
          FROM alimentacion a
          JOIN alimento al ON al.id_alimento = a.id_alimento
         WHERE a.id_gato = r_gato.id_gato
           AND TRUNC(a.fecha) BETWEEN v_inicio AND v_fin
    ),
    '$'
)
```

Se usa `JSON_QUERY(..., '$')` para que el arreglo se incruste como arreglo JSON y no como texto escapado. Es una corrección necesaria en Oracle 21c.

### 8.3 Idempotencia

* En Oracle: `UNIQUE (id_gato, periodo_inicio, periodo_fin)`.
* En MongoDB: índice único `uq_gato_periodo`.
* `_id` en MongoDB = `id_reporte` en Oracle (`Int32`); la carga usa `replaceOne({_id}, doc, {upsert: true})`.
* En la cola: `sp_encolar_reporte` evita duplicar un `PENDIENTE` para el mismo reporte; `sp_marcar_sincronizado` marca `ENVIADO`.
* Regenerar un periodo recalcula el mismo `REPORTE_GATO`, reutiliza `id_reporte`, encola o reutiliza la fila `PENDIENTE`, y `replaceOne` reescribe el mismo documento sin duplicar.

Esto permite repetir la generación y la carga sin duplicar documentos. El documento manual `origen: "APP"` con `_id` máximo + 1 no choca con los `_id` 1..12 sincronizados salvo si el usuario ya creó documentos; un documento manual siempre se verifica contra `uq_gato_periodo`.

---

## 9. CRUD en MongoDB

**En la aplicación Full Stack**, la vista *MongoDB* implementa CRUD real contra `reportes_consumo` sin necesidad de Playground. Además, el script `scripts/03_ef_reportes_crud.mongodb.js` es reproducible: elimina y recrea la colección con su validador e índices, inserta 12 documentos, ejecuta CREATE/READ/UPDATE/DELETE y agregaciones, y verifica rechazo por `$jsonSchema`.

**Endpoints de la app:**

| Operación | Endpoint | MongoDB |
|---|---|---|
| Create | `POST /api/mongo/reportes` `{ id_gato, inicio, fin, estado_salud }` | `insertOne`, `_id` = máximo + 1, `origen: "APP"`, `sincronizado: false` |
| Read | `GET /api/mongo/reportes?q=&estado=` | `find`, `$regex` en `gato.nombre`, `estado_salud`, `sort`, `limit` |
| Read | `GET /api/mongo/agregaciones` | `aggregate` (por estado, top gatos, por alimento, resumen) |
| Update | `PATCH /api/mongo/reportes/:id` `{ estado_salud?, observaciones?, sincronizado? }` | `updateOne` + `$set`; `_id` no se modifica |
| Delete | `DELETE /api/mongo/reportes/:id` | `deleteOne({ _id })` |
| Sync | `POST /api/sync` | `replaceOne` + `upsert` / `deleteOne` + `sp_marcar_sincronizado` |

Las operaciones masivas `insertMany`, `updateMany`, `deleteMany`, `$elemMatch`, `$inc`, `$or`, `$group`, `$unwind`, `$round`, etc. están verificadas en el script `scripts/03_ef_reportes_crud.mongodb.js` (§9.1–9.5). La app expone el subconjunto necesario para la defensa con CRUD completo.

### 9.1 CREATE

```javascript
db.reportes_consumo.insertOne(documentos[0]);
db.reportes_consumo.insertMany(documentos.slice(1));
```

Se insertan 12 reportes, uno por gato.

### 9.2 READ

| Consulta | Técnica |
|---|---|
| Gatos crónicos | `find` + filtro + `sort` |
| Reportes por raza | notación punto `"gato.raza"` + `$in` |
| Alimentaciones específicas | `$elemMatch` sobre `detalle_alimentaciones` |
| Periodo y porciones | `$or` + `$gte` |
| Totales por raza | `aggregate` + `$group` + `$project` + `$round` |
| Top alimentos | `$unwind` + `$group` + `$sort` |

Ejemplo de agregación por raza:

```javascript
db.reportes_consumo.aggregate([
  { $group: {
      _id: "$gato.raza",
      gatos: { $sum: 1 },
      total_gastado: { $sum: "$consumo.total_gastado" },
      promedio_gasto: { $avg: "$consumo.total_gastado" }
  }},
  { $sort: { total_gastado: -1 } },
  { $project: {
      _id: 0,
      raza: "$_id",
      gatos: 1,
      total_gastado: 1,
      promedio_gasto: { $round: ["$promedio_gasto", 2] }
  }}
]);
```

### 9.3 UPDATE

```javascript
db.reportes_consumo.updateOne(
  { _id: 98 },
  {
    $set: { estado_salud: "CRONICO" },
    $inc: { "consumo.total_porciones": 1, "consumo.total_gastado": 800 }
  }
);

db.reportes_consumo.updateMany(
  { sincronizado: { $ne: true } },
  { $set: { sincronizado: true } }
);
```

### 9.4 DELETE

```javascript
db.reportes_consumo.deleteOne({ _id: 11 });
db.reportes_consumo.deleteMany({ estado_salud: "SIN_DATOS" });
```

### 9.5 Validación del esquema

El script intenta insertar un documento con `estado_salud: "DESCONOCIDO"`. El validador lo rechaza y el bloque `try/catch` lo reporta:

```text
OK: documento rechazado por el validador -> Document failed validation
```

---

## 10. Pruebas y resultados

El archivo `anexos/pruebas_ef.sql` ejecuta 18 bloques sobre Oracle. Cada bloque imprime el resultado esperado.

| # | Prueba | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| P1 | `VARRAY` + `RECORD`: gatos Mestizo | 9 registros | 9 registros listados |
| P2 | `RECORD`: buscar Nana | Datos de Nana | `1 - Nana - Mestizo - H - ACTIVO` |
| P3 | `ZERO_DIVIDE` | Promedio 0 | `0` |
| P4 | JSON de perfil | Documento con salud | JSON válido con `salud` y `patologias` |
| P5 | Reporte del periodo | 12 reportes | 12 reportes |
| P6 | Reporte duplicado | Actualiza, no duplica | 12 "Reporte actualizado", total 12 |
| P7 | Periodo inválido | `ORA-20004` | `ORA-20004` |
| P8 | Sin consumo | `e_sin_consumo` + `ORA-20003` | 12 mensajes + `ORA-20003` |
| P9 | `NO_DATA_FOUND` | `ORA-20013` | `ORA-20013` |
| P10 | `TOO_MANY_ROWS` | `ORA-20014` | `ORA-20014` |
| P11 | Encolar reportes | 12 `PENDIENTE` | 12 `PENDIENTE` |
| P12 | Trigger de fila | Auditoría +1 | 24 → 25 |
| P13 | Trigger de sentencia | Auditoría +1 con 3 filas | 25 → 26 |
| P14 | Función standalone | Ingreso por gato | Nana `4900`, etc. |
| P15 | Procedimiento standalone | ADOPTADO → ACTIVO | Actualizado correctamente |
| P16 | Excepción de usuario | `ORA-20012` | `ORA-20012` |
| P17 | Marcar sincronizado | `ENVIADO` con fecha | `ENVIADO 11/12/2026` |
| P18 | Payload JSON | Documento del reporte | JSON con detalle embebido |

### Evidencia de reportes generados

```text
ID_REPORTE ID_GATO TOTAL_PORCIONES TOTAL_GASTADO NUM_ALIMENTACIONES ESTADO_SALUD
---------- ------- --------------- ------------- ------------------ ------------
         1       1               4          4900                  3 SANO
         2       2               1          1600                  1 EN_TRATAMIENTO
         3       3               1          1000                  1 SANO
         4       4               3          2700                  1 SANO
         5       5               1          1800                  1 EN_TRATAMIENTO
         6       6               2          1400                  1 SANO
         7       7               2          1800                  1 CRONICO
         8       8               1          1200                  1 SANO
         9       9               2          3400                  1 CRONICO
        10      10               1           800                  1 SANO
        11      11               1          1100                  1 SANO
        12      12               3          4000                  2 SIN_DATOS
```

### Observaciones

* El gato 12 (Jaspeao) no tiene fila en `SALUD_GATO`, por lo que su reporte queda `SIN_DATOS`. Es el caso de borde buscado.
* El promedio se redondea a dos decimales tanto en la tabla como en el JSON.
* La prueba P6 demuestra que la restricción única y el manejador `DUP_VAL_ON_INDEX` funcionan juntos.
* Las pruebas de triggers son deterministas: se comparan conteos antes y después.
* Las pruebas de excepciones capturan el error con `WHEN OTHERS` para que el script completo siga ejecutándose.

---

## 10.4 Verificación Full Stack en vivo

Verificación ejecutada contra **Oracle XE 21c real** y **MongoDB Atlas** con el servidor levantado (`npm start`, puerto 3000); sin errores de JavaScript ni errores 5xx. Navegación automatizada de las 8 vistas + acciones (navegador headless contra `http://localhost:3000`), verificación de endpoints con `Invoke-RestMethod`, y revisión de `node --check` en `server.js`, `app/src/*`, `app/public/app.js`. Scripts de humo temporales no se incluyen en el repo.

| Área | Qué se probó | Resultado |
|---|---|---|
| Compilación | Todos los objetos Oracle tras reinstalación con `NLS_LANG=AMERICAN_AMERICA.AL32UTF8` | Todos válidos; `Ñaña` correcta; sin mojibake (`Ã‘aÃ±a`) |
| Tablero | KPIs: 12 gatos activos, 4 préstamos, multas, `fn_ef_ingreso_gato`, reportes, cola `PENDIENTE`, `documentosMongo`; últimos eventos `aud_gatoteca` + `aud_reporte` | Valores reales; cambio `ACTIVO→ADOPTADO→ACTIVO` cambia gatos activos 12→11→12 |
| Préstamos | Crear préstamo (socio + ejemplar disponible + empleado; plazo 7 días); devolver; pagar multa; filtros ACTIVO/ATRASADO/DEVUELTO; trigger bloquea ejemplar no disponible | `#100` creado, `EJEMPLAR`→PRESTADO→DISPONIBLE, sin multa; `ORA-20013` en ejemplar ocupado (`ORA-20030` también desde trigger en inserción directa); multa `$500/día` |
| Alimentación | Registrar alimentación (gato, alimento, porciones 1–5, socio, empleado); preview de precio; subtotal calculado en Oracle / app con `cantidad * precio`; `ORA-20001..ORA-20006`; trigger de sentencia +1 | `#100` registrada por `$2.000`; auditoría +1; datos restaurados |
| Gatos y salud | Lista 12 gatos; `fn_gatos_por_raza` VARRAY + `DBMS_OUTPUT` en tabla; `fn_gato_por_nombre` RECORD por nombre; `ORA-20013` / `ORA-20014`; `fn_json_perfil_gato` modal; `sp_ef_actualizar_estado_gato` + `ORA-20011/20012`; `fn_ef_ingreso_gato(1,30)` | `Mestizo` → 9 (incluye `Ñaña`); `Nana` → `1|Nana|Mestizo|H|...|ACTIVO`; perfil JSON; `Mestizo` → 9; estado restaurado; ingreso `4900`; `fn_total_gatos_activos` EP2 intacto |
| Reportes | `POST /api/reportes/generar` periodo + raza + encolar; `sp_generar_reporte_consumo` loops; `sp_encolar_reporte`; `GET /payload`; trigger fila; `ORA-20004`, `ORA-20003`, `ORA-20014`, `ORA-20002`, `ORA-20007`... | 12 reportes `id_reporte` 1–12; repetir periodo actualiza sin duplicar; 12 `PENDIENTE`; payload JSON con `detalle_alimentaciones`; encolar individual |
| Sincronización | `POST /api/sync`; `replaceOne` + `upsert`; `sp_marcar_sincronizado` `ENVIADO`; errores `ERROR`; `_id` Int32; mapeo `Int32`/`Double`/`Date`; `$jsonSchema`; `uq_gato_periodo`; `mongoStatus` | 12 docs `_id` 1–12; 12 enviados 0 errores; `origen`/extras conservados; reintento idempotente; `ORA-20013` no aplica (es Oracle); campos vacíos `[]` `SIN_DATOS` correctos |
| Mongo CRUD | Create `insertOne` `_id` máx+1 `origen=APP` `sincronizado=false`; Read `find`+`$regex`+`estado`; Update `$set` `estado_salud`,`observaciones`,`sincronizado`; Delete `deleteOne`; `_id` no se modifica | Create `_id` `max+1`; filter; edit + observaciones; delete; duplicado `uq_gato_periodo` → 409; doc inválido `$jsonSchema` → 400; inserción mínima inválida rechazada por MongoDB; `sincronizado:false` creado por app restaurado |
| Agregaciones | `$group`, `$sort`, `$limit`, `$unwind`, `$project`, `$sum`, `$avg`, `$round`, notación punto, `$elemMatch`, `$or`, `$inc`, `insertMany`, `updateMany`, `deleteMany`, `$match`, etc. | App: por estado, top gatos, por alimento, resumen; Script `scripts/03_ef_reportes_crud.mongodb.js` verificado |
| Auditoría | `aud_gatoteca`, `aud_reporte`; triggers fila `trg_ef_reporte_fila`, `trg_ef_alimentacion_sentencia`, `nivel`, `id_reporte`, `usuario`, `fecha`, `operacion`; trigger de sentencia con 3 filas; trigger bloquea operación | `REPORTE_GATO` +1 por fila; `ALIMENTACION` +1 por sentencia; `INSERT/UPDATE/DELETE`; eventos listados; datos temporales limpiados; conteos restaurados |
| EP2 + EF combinadas | `database/01`, `database/02`, `database/03`, `pkg_gatoteca`, `pkg_reportes_gatoteca`, `fn_ef_ingreso_gato`, `sp_ef_actualizar_estado_gato`, `tgr_gatoteca`, `trg_ef_gatoteca`, `anexos/pruebas.sql`, `anexos/pruebas_ef.sql` | `anexos/pruebas_ef.sql` 18 bloques sin errores no controlados; compilación limpia |

**Datos finales restaurados:** 12 gatos `ACTIVO`; reporte del periodo `2026-11-11 → 2026-12-11` regenerado y sincronizado (12 docs); sin registros temporales `#100` ni observaciones de prueba; `.env`, claves y `docs/capturas/` (solo imágenes de resultados).

---

## 11. Instalación y ejecución

### 11.1 Requisitos

* Oracle Database 19c o 21c (XE 21c probado).
* SQL Developer, SQL*Plus o VS Code con extensión Oracle.
* MongoDB Atlas o MongoDB local.
* **Node.js 18+** (probado en Node actual) y `npm`. **No** se requiere Oracle Instant Client (oracledb thin mode).
* MongoDB for VS Code (Playground) *(opcional, para reproducir `scripts/03_ef_reportes_crud.mongodb.js`)*.
* Variable `MONGODB_URI` en el archivo `.env` de la raíz del repositorio (ver `.env.example`); opcional `MONGODB_DB` (por defecto se detecta la base de la URI o `gatoteca_db`); opcional `ORACLE_USER`, `ORACLE_PASSWORD`, `ORACLE_CONNECT_STRING` (por defecto `GatoTecaDeveloper` / `GatoTeca2026` / `localhost:1521/XEPDB1`); opcional `PORT` (3000).
* **Windows:** ejecutar los scripts SQL con `$env:NLS_LANG='AMERICAN_AMERICA.AL32UTF8'` antes de `sqlplus`, para que los acentos (`Ñaña`, `Renata Orellana`, ...) no se inserten como mojibake (`Ã‘aÃ±a`).

**Instalación limpia:** ejecutar en SQL Developer/SQL*Plus (schema `GatoTecaDeveloper`, PDB `XEPDB1`) en este orden, con `NLS_LANG=AMERICAN_AMERICA.AL32UTF8`. Los scripts son re-ejecutables (`CREATE OR REPLACE`, `DROP ... IF EXISTS` vía verificación de catálogo, `DELETE` + reinserta, `ALTER TABLE ... ADD` solo si la columna no existe): `database/01`, `database/02`, `database/03`, paquetes, funciones, procedimientos, triggers. Reinstalar `database/01` borra y recrea los datos base.

### 11.2 Oracle

Conectado al esquema `GatoTecaDeveloper`:

```text
@database/01_gatoteca_init.sql
@database/02_objetos_apoyo.sql
@database/03_ef_esquema.sql
@database/04_ef_acceso.sql
@packages/pkg_gatoteca.sql
@packages/pkg_reportes_gatoteca.sql
@packages/pkg_ef_seguridad.sql
@functions/fn_ef_ingreso_gato.sql
@procedures/sp_ef_actualizar_estado_gato.sql
@triggers/tgr_gatoteca.sql
@triggers/trg_ef_gatoteca.sql
@triggers/trg_ef_acceso.sql
@anexos/pruebas_ef.sql        -- opcional: P1-P24 incluye 18 EF + acceso
@anexos/pruebas.sql           -- opcional: pruebas EP2
```

Credenciales locales de ejemplo (solo entorno de desarrollo):

```text
Usuario:  GatoTecaDeveloper
Password: GatoTeca2026
Cadena:   localhost:1521/XEPDB1
```

> Las credenciales reales no deben publicarse. El repositorio incluye `database/creacion_usuarios.sql` como referencia de instalación.

### 11.3 Full Stack (Node + Express + Oracle + MongoDB)

```bash
cd app
npm install
npm start          # http://localhost:3000
# desarrollo: npm run dev   (node --watch)
```

Un único comando (`npm start`) levanta backend + frontend; no hay build step. La SPA se sirve desde `app/public/`; la API bajo `/api`; `express.static` + fallback SPA. El servidor intenta conectar Oracle y MongoDB y registra `[OK]` / `[ERROR]`; los indicadores de la barra lateral reflejan `GET /api/health`. Si `MONGODB_URI` falta, la app sigue sirviendo Oracle pero `/api/mongo/*` y `/api/sync` responden 500/503 y `documentosMongo` queda `null`; si Oracle no responde, los endpoints devuelven error mapeado por `dbError`.

**CRUD MongoDB sin Playground** (vista *MongoDB*): Create / Read / Update / Delete + agregaciones + sincronización. **Reportes** (vista *Reportes*): generar periodo, opcional raza, encolar; ver payload; *Por alimento*, *Top gatos*, *Por estado*. **Reportes + sync**: *Reportes* generar con encolar → *MongoDB* sincronizar.

**Rutas relevantes:**

```text
GET  /api/health                     GET  /api/bootstrap
GET  /api/dashboard                  GET  /api/auditoria
GET/POST /api/prestamos              POST /api/prestamos/:id/devolucion   POST /api/multas/:id/pagar
POST /api/multas/masivo
GET/POST /api/alimentaciones
GET  /api/gatos                      GET /api/gatos/buscar/:nombre        GET /api/gatos/varray/:raza
GET  /api/gatos/:id/perfil           POST /api/gatos/:id/estado
GET  /api/reportes                   POST /api/reportes/generar
GET  /api/reportes/:id/payload       POST /api/reportes/:id/encolar
GET  /api/sync                       POST /api/sync
GET/POST /api/mongo/reportes         PATCH/DELETE /api/mongo/reportes/:id
GET  /api/mongo/agregaciones
```

**Pruebas MongoDB con Playground** (opcional): conectar `gatoteca_db`, ejecutar `scripts/03_ef_reportes_crud.mongodb.js`; revisar bloques.

### 11.4 Capturas (docs/capturas/)

| Archivo | Vista |
|---|---|
| `docs/capturas/01_tablero.png` | Tablero: KPIs Oracle + MongoDB, flujo, auditoría |
| `docs/capturas/02_prestamos.png` | Préstamos + triggers + multa |
| `docs/capturas/03_alimentacion.png` | Alimentación + trigger de sentencia |
| `docs/capturas/04_gatos_salud.png` | Gatos, salud, VARRAY/RECORD, perfil JSON, estado |
| `docs/capturas/05_reportes.png` | Generar + listar + payload |
| `docs/capturas/06_mongodb.png` | CRUD + agregaciones + sincronización `$jsonSchema` |
| `docs/capturas/07_auditoria.png` | `aud_gatoteca` + `aud_reporte`, FILA/SENTENCIA |

*(Capturas adicionales sugeridas: modales Nuevo préstamo / Registrar alimentación / Nuevo documento; output de `anexos/pruebas_ef.sql`; `node --check`.)*

**Capturas sugeridas para la defensa también:**

| Archivo | Contenido |
|---|---|
| `EF_01_varray_record.png` | P1 y P2 |
| `EF_02_excepciones.png` | P3, P7, P9, P10, P16 + `ORA-20030` + `ORA-20013` + validación Mongo |
| `EF_03_reporte.png` | P5 y tabla de reportes |
| `EF_04_duplicado.png` | P6 y conteo; `uq_gato_periodo` |
| `EF_05_triggers.png` | P12 y P13 con conteos; trigger bloquea |
| `EF_06_payload.png` | P18 |
| `EF_07_mongo_validacion.png` | Creación de colección e índice; `$jsonSchema` rechazado |
| `EF_08_mongo_crud.png` | Create/Read/Update/Delete |
| `EF_09_mongo_agregacion.png` | Agregación por raza y top alimentos |

---

## 12. Conclusiones

1. La integración de Oracle y MongoDB es viable sin duplicar la lógica: Oracle calcula y valida; MongoDB publica y consulta.
2. Los tipos `RECORD` y `VARRAY` permiten transportar filas completas dentro de PL/SQL y simplifican el paso de datos entre cursores y procedimientos.
3. Los cursores con parámetros y los loops anidados expresan con claridad el recorrido jerárquico gato → alimentaciones.
4. Las excepciones de usuario con códigos propios (`ORA-20003`, `ORA-20004`, etc.) permiten distinguir errores de negocio de errores técnicos.
5. La restricción única en Oracle y el índice único en MongoDB son la base de la idempotencia del proceso.
6. Los triggers de fila y de sentencia cubren dos granularidades de auditoría distintas y complementarias.
7. El validador `$jsonSchema` de MongoDB traslada parte de la integridad al modelo documental, sin perder la validación fuerte de Oracle.
8. El resultado es un flujo completo, reproducible y demostrable en defensa.
9. La capa Full Stack (Node + Express + SPA) no reimplementa reglas de negocio: invoca PL/SQL, transporta payloads JSON y ejecuta CRUD MongoDB; cada objeto tiene presencia visible en la interfaz y el ciclo es demostrable en 10 minutos alternando app y código.

---

## 13. Dificultades y aprendizajes

| Dificultad | Solución aplicada |
|---|---|
| `JSON_ARRAYAGG` vacío se mostraba como `null` | `NVL(JSON_ARRAYAGG(...), JSON_ARRAY())` + `JSON_QUERY(..., '$')` |
| El arreglo JSON se escapaba como texto | `JSON_QUERY` sobre la subconsulta agregada |
| `RAISE_APPLICATION_ERROR` dentro del loop abortaba todo | Bloque `BEGIN/EXCEPTION` por gato |
| Reporte duplicado generaba error | `DUP_VAL_ON_INDEX` → `e_reporte_duplicado` → `UPDATE` |
| El promedio mostraba demasiados decimales | `ROUND(v_promedio, 2)` |
| `SUBSTR(SQLERRM)` dentro de `INSERT` daba `ORA-00984` | Variable `v_error` intermedia |
| `ALTER TABLE` fallaba al repetir el script | Verificación en `USER_TAB_COLUMNS` |
| Nombres de campo `raza` chocaban con la tabla `RAZA` | Renombrar el campo del RECORD a `nombre_raza` |
| Trigger de sentencia se confundía con el de fila | Tabla de auditoría con columna `nivel` |

Aprendizajes principales:

* La integración de motores exige acordar un contrato de datos (el payload JSON).
* La idempotencia debe diseñarse desde el esquema, no solo desde el código.
* Las pruebas negativas (errores esperados) son tan importantes como las positivas.
* La auditoría con granularidad de fila y de sentencia responde a preguntas distintas.

---

## 14. Referencias

* Oracle Database 21c — PL/SQL Language Reference.
* Oracle Database 21c — SQL Language Reference (`JSON_OBJECT`, `JSON_ARRAYAGG`, `JSON_QUERY`).
* MongoDB Manual — `$jsonSchema`, `$elemMatch`, Aggregation Pipeline.
* MongoDB for VS Code — Playground.
* Node.js — Runtime; Express 5 — framework web; `oracledb` — driver Oracle (thin mode); `mongodb` — driver MongoDB; `dotenv`.
* Material de la asignatura Taller de Base de Datos (BDY1103); instrucciones de la Evaluación Final Transversal (integración Full Stack Oracle + MongoDB).
* Repositorio del proyecto: rama `ef-transversal`.

---

## 15. Anexo: cobertura de la pauta

| Ítem | Contenido | Sección |
|---|---|---|
| a | Portada e identificación | Encabezado |
| b | Introducción y contexto del negocio | §2 |
| c | Objetivos general y específicos | §3 |
| d | Alcance y arquitectura | §4 |
| e | Modelo relacional y diccionario de datos | §5 |
| f | Modelo documental NoSQL y validador | §6 |
| g | Tipos compuestos `RECORD` y `VARRAY` | §7.1 |
| h | Cursores con parámetros y loops anidados | §7.2 |
| i | Excepciones predefinidas y de usuario | §7.3 |
| j | Funciones y procedimientos standalone | §7.5 |
| k | Paquete con especificación y cuerpo | §7.4 |
| l | Triggers de fila y de sentencia | §7.6 |
| m | Integración Oracle → MongoDB | §8 |
| n | CRUD NoSQL y agregaciones | §9 |
| o | Pruebas, resultados y evidencias | §10 |
| p | Conclusiones, dificultades y referencias | §12–§14 |

### Archivos entregados

```text
database/03_ef_esquema.sql
database/04_ef_acceso.sql
packages/pkg_gatoteca.sql
packages/pkg_reportes_gatoteca.sql
packages/pkg_ef_seguridad.sql
functions/fn_ef_ingreso_gato.sql
procedures/sp_ef_actualizar_estado_gato.sql
triggers/tgr_gatoteca.sql
triggers/trg_ef_gatoteca.sql
triggers/trg_ef_acceso.sql
anexos/pruebas.sql
anexos/pruebas_ef.sql
anexos/reporte_consumo_ejemplo.json
scripts/01_primer_insert.mongodb.js
scripts/02_gatoteca_crud_completo.mongodb.js
scripts/03_ef_reportes_crud.mongodb.js
app/package.json
app/server.js
app/src/oracle.js
app/src/mongo.js
app/src/api.js
app/public/index.html
app/public/app.js
app/public/styles.css
docs/capturas/01_tablero.png
docs/capturas/02_prestamos.png
docs/capturas/03_alimentacion.png
docs/capturas/04_gatos_salud.png
docs/capturas/05_reportes.png
docs/capturas/06_mongodb.png
docs/capturas/07_auditoria.png
docs/capturas/08_acceso_seguridad.png
docs/capturas/09_bloqueo_3_intentos.png
docs/Informe_EF.md
docs/Presentacion_EF.md
docs/Guion_Defensa_EF.md
```

---

## 16. Matriz de indicadores oficiales BDY1103

**Situación Evaluativa 1 — Encargo (40%).** Evaluación del proceso, resultado y objetos creados/implementados en Oracle, MongoDB y su integración. **Situación Evaluativa 2 — Presentación / Defensa Individual (60%).** Argumentación técnica, desarrollo, integración, reutilización, comparación Oracle vs MongoDB y defensa individual; equipo de **4 integrantes**; máximo **10:00 minutos**; alternancia **App ↔ VS Code**.

**Verificación realizada:** repo revisado en `database/`, `packages/`, `triggers/`, `app/`, `anexos/`, `scripts/`, `docs/`; `node --check`; Oracle objetos `VALID`, `USER_OBJECTS INVALID=0`; sin `ORA-04091`; **P1–P24 + P19b**; Oracle XE 21c; **MongoDB Atlas `gatoteca_db`**; app + datos reales; **12** gatos `ACTIVO`; **12** reportes `_id` `1..12`; `sincronizacion_nosql ENVIADO`, `sync_pendientes=0`; periodo `2026-11-11 → 2026-12-11`. **Estado `Cubierto`.**

| Situación evaluativa | Indicador | Ponderación | Enunciado literal de la pauta | Cómo quedó cubierto | Evidencia concreta |
|---|---|---:|---|---|---|
| **1 — Encargo** | `IE1.1.1` | 4% | Tipos de datos compuestos (RECORD y VARRAY) en bloques PL/SQL. | `RECORD` + `VARRAY` reales, poblados y leídos, no solo declarados. | `pkg_reportes_gatoteca.t_gato_rec`, `t_gatos_varray`; `pkg_ef_seguridad.t_usuario_rec`; `fn_gato_por_nombre`, `fn_gatos_por_raza`, `sp_generar_reporte_consumo`, `v_rec`, `v_arr`, `EXTEND`, `COUNT`, `v(i)`; `fn_usuario_rec_vacio`, `fn_crear_usuario_rec`, `fn_construir_usuario_rec`; **P1, P2, P19b**; app *Gatos→Ejecutar VARRAY/Buscar*. |
| **1 — Encargo** | `IE1.2.1` | 4% | Cursores explícitos complejos con parámetros y loops anidados simultáneos. | `CURSOR c_gatos`, `CURSOR c_consumo`; parámetros; `FOR r_gato IN c_gatos(...)` externo + `FOR r_consumo IN c_consumo(...)` interno simultáneos; hijo por `id_gato`. | `packages/pkg_reportes_gatoteca.sql`; `CURSOR c_gatos(p_id_raza,p_estado)`; `CURSOR c_consumo(p_id_gato,p_fecha_inicio,p_fecha_fin)`; `c_gatos(p_id_raza,c_estado_activo)`; `c_consumo(r_gato.id_gato,v_inicio,v_fin)`; **P5, P6**; app llama `sp_generar_reporte_consumo`. |
| **1 — Encargo** | `IE1.3.1` | 4% | Control de excepciones predefinidas por Oracle y definidas por el usuario. | `WHEN NO_DATA_FOUND`, `WHEN TOO_MANY_ROWS`, `WHEN ZERO_DIVIDE`, `WHEN DUP_VAL_ON_INDEX`, `WHEN OTHERS`, `RAISE`, `RAISE_APPLICATION_ERROR`, `PRAGMA EXCEPTION_INIT`, `SQLCODE`, `SQLERRM`; `e_*`. | `NO_DATA_FOUND→ORA-20013`, `TOO_MANY_ROWS→ORA-20014`, `ZERO_DIVIDE→0`, `e_sin_gatos ORA-20003`, `e_sin_consumo`, `e_periodo_invalido ORA-20004`, `e_reporte_duplicado`, `e_usuario_inexistente ORA-20040`, `e_cuenta_bloqueada ORA-20041`, `e_password_invalido ORA-20042`, `e_credenciales_vacias ORA-20043`, `e_estado_invalido ORA-20044`, `ORA-20030`, `ORA-20032`, `ORA-20001..ORA-20012`, `ORA-20020`, `ORA-20021`; **P3, P7–P10, P16, P20–P23**; app muestra `ORA-200xx`. |
| **1 — Encargo** | `IE2.1.1` | 4% | Procedimientos almacenados con y sin parámetros reutilizables. | **Con parámetros:** `IN`, `OUT`, `IN OUT`, `DEFAULT`; **sin parámetros**; públicos/privados; app + SQL + PL/SQL. | **Con:** `sp_registrar_prestamo`, `sp_devolucion_ejemplar`, `sp_registrar_alimentacion`, `sp_generar_reporte_consumo`, `sp_ef_autenticar_usuario`, `sp_ef_desbloquear_usuario`, `sp_ef_actualizar_estado_gato`, `sp_encolar_reporte`, `sp_marcar_sincronizado`, `sp_ef_*`. **Sin:** **`sp_generar_multas_masivo`**. App `POST /api/multas/masivo`, *Préstamos*, *Alimentación*, *Reportes*, *Gatos→Estado*, *Acceso/Seguridad*; **P14, P15, P19, P20–P22**. |
| **1 — Encargo** | `IE2.1.2` | 4% | Funciones almacenadas con y sin parámetros reutilizables. | Funciones usables en SQL/PL/SQL; no procedimientos; `RETURN`; con y sin parámetros; públicos/privados. | **Con:** `fn_ef_ingreso_gato(p_id_gato,p_dias)`, `fn_calcular_multa`, `fn_total_alimentacion`, `fn_json_perfil_gato`, `fn_gatos_por_raza`, `fn_gato_por_nombre`, `fn_promedio_seguro`, `fn_crear_usuario_rec`, `fn_dias_atraso`, `fn_hash_sha256`, `fn_promedio`, `fn_estado_salud`. **Sin:** **`fn_total_gatos_activos`**, **`fn_usuario_rec_vacio`**, `fn_usuario_rec_vacio`. App KPI `fn_total_gatos_activos`, `fn_ef_ingreso_gato`, `fn_json_perfil_gato`, `GET /api/auth/usuario-rec-vacio`, `GET /api/promedio-seguro`; **P3, P4, P9, P10, P14, P19, P19b**. |
| **1 — Encargo** | `IE2.2.1` | 6% | Packages con constructores públicos y privados. | `SPEC`, `BODY`; constructor `FUNCTION ... RETURN` público en `SPEC`, constructor privado solo `BODY`, usado internamente por públicos; tipos + excepciones + helpers privados; no exponer privado. | `pkg_gatoteca`, `pkg_reportes_gatoteca`, **`pkg_ef_seguridad`**. **Público `SPEC`:** `fn_usuario_rec_vacio`, `fn_crear_usuario_rec`. **Privado `BODY`:** `fn_construir_usuario_rec`. `fn_usuario_rec_vacio` + `fn_crear_usuario_rec` llaman `fn_construir_usuario_rec`; `sp_ef_autenticar_usuario` usa constructor privado. Otros privados `pr_registrar_intento_fallido`, `pr_auditar_autonomo`, `fn_hash_sha256`, `fn_promedio`, `fn_estado_salud`, `validar_periodo`, `registrar_multa`, `fn_dias_atraso`, `c_*`. **P19 + P19b**; app *Acceso/Seguridad*, *Reportes*, *Gatos*. |
| **1 — Encargo** | `IE2.3.1` | 4% | Triggers asociados a tablas a nivel de sentencia y de filas (incluyendo `trg_ef_bloqueo_usuario` exigido por el docente). | `FOR EACH ROW` + sentencia; `BEFORE`/`AFTER`; `INSERT`, `UPDATE`, `DELETE`; `INSERTING`, `UPDATING`, `ELSE`, `:NEW`, `:OLD`; auditoría + bloqueo; no `ORA-04091`. | `trg_ef_reporte_fila`, `trg_ef_alimentacion_sentencia`, `trg_prestamo_bir`, `trg_prestamo_estado_ejemplar`, `trg_multa_aud_stmt`, **`trg_ef_bloqueo_usuario`**. `BEFORE UPDATE OF intentos_fallidos ON ef_usuarios_sistema FOR EACH ROW`; `IF :NEW.intentos_fallidos >= 3`, `:NEW.estado_cuenta='BLOQUEADA'`, `:NEW.fecha_bloqueo=SYSDATE`, `INSERT ef_usuarios_auditoria CUENTA_BLOQUEADA`. `ORA-20030`, `ORA-20032`, **`ORA-20041`**. `aud_reporte FILA`, `aud_reporte SENTENCIA`, `aud_gatoteca`, `ef_usuarios_auditoria`. **P12, P13, P20–P22**; app *Auditoría* + *Acceso/Seguridad*. **1/3→2/3→3/3→BLOQUEADA→desbloqueo→login correcto.** |
| **1 — Encargo** | `IE3.2.1` | 4% | Modelo de datos no relacional en MongoDB (`gatos` y `reportes_consumo` con `$jsonSchema` strict). | `gatos` EP3 + `reportes_consumo` EF; `bsonType`, `required`, `properties`, `enum`, `minimum`, `maximum`, `items`, `array`, `object`, `string`, `int`, `bool`, `date`, `number`; `validationLevel:'strict'`, `validationAction:'error'`. | `scripts/01_primer_insert.mongodb.js`, `scripts/02_gatoteca_crud_completo.mongodb.js`, `scripts/03_ef_reportes_crud.mongodb.js`; `app/src/mongo.js reporteSchema`. `gatos` no se rompe. `reportes_consumo` `_id`, `gato`, `periodo`, `consumo`, `estado_salud`, `detalle_alimentaciones`, `generado_en`, `sincronizado`. `uq_gato_periodo`, `ix_estado_salud`, `ix_raza`. Documento inválido `estado_salud='DESCONOCIDO'` rechazado; `$jsonSchema` estricto. |
| **1 — Encargo** | `IE3.3.1` | 6% | Operaciones CRUD en MongoDB (`Create, Read, Update, Delete` y agregaciones). | `insertOne`, `insertMany`, `find`, `findOne`, `updateOne`, `updateMany`, `deleteOne`, `deleteMany`, `aggregate`, `replaceOne`, `$set`, `$unset`, `$inc`, `$push`, `$pull`, `$addToSet`, `$match`, `$group`, `$project`, `$sort`, `$limit`, `$skip`, `$unwind`, `$elemMatch`, `$or`, `$and`, `$in`, `$gte`, `$round`, `$sum`, `$avg`, `$min`, `$max`, notación punto. | App `POST /api/mongo/reportes`, `GET`, `PATCH`, `DELETE`, `GET /api/mongo/agregaciones`, `POST /api/sync`. `renderMongo`, `renderSeguridad`. `reportes_consumo`. Create `_id` máx+1, `origen=APP`, `sincronizado=false`; Read `q`, `estado`, `gato.nombre`, `estado_salud`; Update `estado_salud`, `observaciones`, `sincronizado`; Delete `_id`; por estado, top gatos, por alimento, resumen; Oracle→Mongo `replaceOne` + `upsert`, `_id=id_reporte`, `sp_encolar_reporte`, `sp_marcar_sincronizado`. Scripts EP3 + `scripts/03_ef_reportes_crud.mongodb.js`. |
| **2 — Presentación / Defensa Individual** | `IE1.4.1` | 20% | Argumentación técnica de Procedimientos, Funciones, Packages y Triggers. | Explicar **qué dispara**, **por qué**, **resultado**, **objeto**, **archivo + línea**, **app ↔ VS Code**, **privados/públicos**, **fila/sentencia**, **bloqueo**, **excepciones**, **reutilización**. | `docs/Guion_Defensa_EF.md` **Integrante 1** login + `trg_ef_bloqueo_usuario`; **Integrante 2** `PKG_GATOTECA`, `RECORD`, `VARRAY`, excepciones + triggers; **Integrante 3** `PKG_REPORTES_GATOTECA`, `PKG_EF_SEGURIDAD`, cursores + encolado + sync; **Integrante 4** MongoDB; `docs/Presentacion_EF.md`; `docs/Informe_EF.md §7`. Demo trigger login 1→2→3→4, `ORA-20041`, `ORA-20042`, `ORA-20040`, `ORA-20043`, `CUENTA_BLOQUEADA`, `sp_ef_desbloquear_usuario`. |
| **2 — Presentación / Defensa Individual** | `IE2.4.1` | 25% | Explicación del desarrollo, integración y reutilización de programas PL/SQL. | Desarrollo incremental EP2 + EP3 + EF; instalación ordenada; `NLS_LANG`; reutilizar `pkg_gatoteca`; extender `pkg_reportes`; nuevo `pkg_ef_seguridad`; app invoca, no reimplementa; cola `SINCRONIZACION_NOSQL`; payload `JSON_OBJECT` + `JSON_ARRAYAGG` + `JSON_QUERY`; tests; restauración; errores propios; idempotencia. | `database/01 → 02 → 03 → 04`; `@packages/pkg_gatoteca.sql`, `@packages/pkg_reportes_gatoteca.sql`, `@packages/pkg_ef_seguridad.sql`; `@triggers/*`; `@functions`, `@procedures`; `app/src/api.js`; `app/src/oracle.js`. `P1–P24`; `ORA-200xx`; `aud_*`. `docs/Guion_Defensa_EF.md` Integrante 1 + Integrante 2 + Integrante 3 + Integrante 4. |
| **2 — Presentación / Defensa Individual** | `IE3.1.1` | 15% | Diferencias, ventajas y desventajas entre bases de datos relacionales (Oracle) y no relacionales (MongoDB) según el negocio. | Oracle vs MongoDB; qué negocio usa; transaccional + validación fuerte + joins + PL/SQL + integridad + auditoría vs documento embebido + flexible + `$jsonSchema` + agregaciones + consulta; no reemplazo; `gatos` + `reportes_consumo`; sincronización; `_id`; trade-offs; no `ORA-04091`. | `docs/Guion_Defensa_EF.md` FAQ *¿Por qué MongoDB además de Oracle?*; `docs/Presentacion_EF.md` Lámina 4 + 6 + 11; `docs/Informe_EF.md §2,§4,§6,§8,§9`. Ejemplo `REPORTE_GATO` normalizado → payload embebido `detalle_alimentaciones`; `gatos` EP3 + `reportes_consumo`; `replaceOne` + `uq_gato_periodo`. Full Stack no microservicios obligatorios. |

### Nota de exactitud
- **Exclusivamente los 12 indicadores oficiales literales listados en la pauta BDY1103**; no se incluyen celdas ni códigos no oficiales. 
- **Situación Evaluativa 1:** `IE1.1.1`, `IE1.2.1`, `IE1.3.1`, `IE2.1.1`, `IE2.1.2`, `IE2.2.1`, `IE2.3.1`, `IE3.2.1`, `IE3.3.1`. 
- **Situación Evaluativa 2:** `IE1.4.1`, `IE2.4.1`, `IE3.1.1`. 
- Requisitos adicionales del docente (**Full Stack**, Login + `trg_ef_bloqueo_usuario` tras 3 intentos, **a–p**, **8 vistas**, **10 min**, **4 integrantes**) se incorporan **dentro** de los 12 indicadores, sin crear indicadores nuevos. 
- **Equipo de 4 integrantes**; defensa individual. 