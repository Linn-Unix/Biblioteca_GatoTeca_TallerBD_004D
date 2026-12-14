# GatoTeca - Sistema de Gestión de Biblioteca y Café de Gatos

Repositorio de la asignatura **Taller de Base de Datos (BDY1103)**. Reúne la implementación relacional en Oracle SQL/PL/SQL de la Evaluación Parcial 2, el diseño e implementación NoSQL en MongoDB Atlas de la Evaluación Parcial 3 y la integración de ambos mundos en la Evaluación Final Transversal.

GatoTeca es un establecimiento que combina el préstamo de libros con un espacio de convivencia y alimentación de gatos. La EP3 modela la **gestión de los gatos de la biblioteca** en una colección documental única llamada `gatos`, dentro de la base de datos `gatoteca_db`.

---

## Información del Proyecto

- **Asignatura:** Taller de Base de Datos (BDY1103)
- **Sección:** 004D
- **Docente:** Carlos Orellana
- **Integrantes:**
  - Aolani Caiguan
  - Felipe Barra
  - Renata Orellana
  - Isidora Díaz

---

## Tecnologías Utilizadas

### Evaluación Final Transversal (Oracle + MongoDB)
- Oracle Database 21c Express Edition
- PL/SQL avanzado: `RECORD`, `VARRAY`, cursores, loops, excepciones, paquetes y triggers
- MongoDB Atlas
- JSON generado desde Oracle (`JSON_OBJECT`, `JSON_ARRAYAGG`, `JSON_QUERY`)
- MongoDB Playground (`.mongodb.js`) y `$jsonSchema`
- Aplicación Full Stack: Node.js + Express 5 + SPA Vanilla JS

### Evaluación Parcial 3 (NoSQL)
- MongoDB Atlas
- MongoDB for VS Code
- MongoDB Playground (`.mongodb.js`)
- Validación de esquema con `$jsonSchema`
- Git y GitHub

### Evaluación Parcial 2 (Relacional)
- Oracle Database 19c / 21c
- SQL / PL/SQL
- Oracle SQL Developer
- Git

---

## Estructura del Repositorio

```text
.
├── app/
├── scripts/
│   ├── 01_primer_insert.mongodb.js
│   ├── 02_gatoteca_crud_completo.mongodb.js
│   └── 03_ef_reportes_crud.mongodb.js
├── anexos/
│   ├── esquema_gato.json
│   ├── reporte_consumo_ejemplo.json
│   ├── pruebas.sql
│   └── pruebas_ef.sql
├── docs/
│   ├── Informe_EF.md
│   ├── Presentacion_EF.md
│   ├── Guion_Defensa_EF.md
│   ├── Informe_GatoTeca_EA3.md
│   ├── Guion_Defensa_Oral.md
│   ├── Informe_GatoTeca_004D.md
│   └── capturas/
├── database/
│   ├── 01_gatoteca_init.sql
│   ├── 02_objetos_apoyo.sql
│   ├── 03_ef_esquema.sql
│   ├── 04_ef_acceso.sql
│   ├── 03_practica_et.sql
│   └── creacion_usuarios.sql
├── packages/
│   ├── pkg_gatoteca.sql
│   ├── pkg_reportes_gatoteca.sql
│   └── pkg_ef_seguridad.sql
├── functions/
│   └── fn_ef_ingreso_gato.sql
├── procedures/
│   └── sp_ef_actualizar_estado_gato.sql
├── triggers/
│   ├── tgr_gatoteca.sql
│   ├── trg_ef_gatoteca.sql
│   └── trg_ef_acceso.sql
├── .env.example
├── .gitignore
└── README.md
```

---

## Caso de Negocio EP3

La biblioteca necesita administrar la ficha de cada gato que vive o ha vivido en el espacio de convivencia. Cada documento debe conservar, en una sola unidad:

- La identificación del gato: `_id`, nombre, raza y sexo.
- Las fechas relevantes: nacimiento y llegada a la biblioteca.
- El estado dentro de la biblioteca: activo, adoptado o fallecido.
- La personalidad y las preferencias de convivencia.
- La configuración de alimentación: porciones diarias máximas y alimentos prohibidos.
- La información de salud: esterilización, alergias y patologías.

### Colección única

```text
Base de datos: gatoteca_db
Colección:     gatos
Validación:    $jsonSchema estricta (validationLevel: "strict")
```

### Esquema oficial

La colección se crea con el siguiente validador al inicio de ambos scripts:

```javascript
db.createCollection("gatos", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["_id", "nombre", "raza", "sexo", "fecha_llegada", "estado_biblioteca", "alimentacion_config", "salud"],
      properties: {
        _id: { bsonType: "int" },
        nombre: { bsonType: "string" },
        raza: { bsonType: "string" },
        sexo: { enum: ["M", "H"] },
        fecha_nacimiento: { bsonType: "date" },
        fecha_llegada: { bsonType: "date" },
        estado_biblioteca: { enum: ["ACTIVO", "ADOPTADO", "FALLECIDO"] },
        personalidad: { bsonType: "array", items: { bsonType: "string" } },
        alimentacion_config: {
          bsonType: "object",
          required: ["porciones_diarias_max"],
          properties: {
            porciones_diarias_max: { bsonType: "int", minimum: 1, maximum: 5 },
            alimentos_prohibidos: { bsonType: "array", items: { bsonType: "string" } }
          }
        },
        salud: {
          bsonType: "object",
          required: ["esterilizado"],
          properties: {
            esterilizado: { bsonType: "bool" },
            alergias: { bsonType: "array", items: { bsonType: "string" } },
            patologias: {
              bsonType: "array",
              items: {
                bsonType: "object",
                required: ["tipo", "nombre", "fecha", "estado"],
                properties: {
                  tipo: { enum: ["LESION", "INFECCION", "CRONICA"] },
                  nombre: { bsonType: "string" },
                  fecha: { bsonType: "date" },
                  estado: { enum: ["ACTIVA", "CONTROLADA", "RESUELTA"] }
                }
              }
            }
          }
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
```

### Campos del documento

| Campo | Tipo | Obligatorio | Ejemplo |
|---|---|---|---|
| `_id` | Int | Sí | `1` |
| `nombre` | String | Sí | `"Nana"` |
| `raza` | String | Sí | `"Mestizo"` |
| `sexo` | String | Sí | `"M"` o `"H"` |
| `fecha_nacimiento` | Date | No | `new Date("2020-03-15")` |
| `fecha_llegada` | Date | Sí | `new Date("2021-06-10")` |
| `estado_biblioteca` | String | Sí | `"ACTIVO"`, `"ADOPTADO"`, `"FALLECIDO"` |
| `personalidad` | Array<String> | No | `["tranquilo", "sociable"]` |
| `alimentacion_config` | Object | Sí | `{ porciones_diarias_max, alimentos_prohibidos }` |
| `alimentacion_config.porciones_diarias_max` | Int | Sí | `3` (entre 1 y 5) |
| `alimentacion_config.alimentos_prohibidos` | Array<String> | No | `["chocolate", "cebolla"]` |
| `salud` | Object | Sí | `{ esterilizado, alergias, patologias }` |
| `salud.esterilizado` | Bool | Sí | `true` |
| `salud.alergias` | Array<String> | No | `["polvo"]` |
| `salud.patologias` | Array<Object> | No | `[{ tipo, nombre, fecha, estado }]` |

El documento de referencia para la defensa oral está en `anexos/esquema_gato.json`.

---

## Conexión a MongoDB Atlas desde VS Code

### 1. Preparar el clúster en Atlas

1. Crear una cuenta y un clúster gratuito en [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Crear un usuario de base de datos con permisos de lectura y escritura.
3. Configurar `Network Access` con la IP del equipo o, para pruebas acotadas, `0.0.0.0/0`.
4. Obtener la cadena de conexión del tipo `mongodb+srv://...`.

La cadena debe incluir el nombre de la base de datos:

```text
mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/gatoteca_db
```

### 2. Instalar la extensión en VS Code

1. Abrir VS Code.
2. Ir a la vista de extensiones.
3. Buscar e instalar **MongoDB for VS Code**.
4. Abrir la vista **MongoDB** en la barra lateral.
5. Seleccionar **Add Connection** o ejecutar en la paleta de comandos:

```text
MongoDB: Connect with Connection String
```

6. Pegar la cadena `mongodb+srv://...` y confirmar la conexión.
7. Verificar que aparezcan la base de datos `gatoteca_db` y la colección `gatos`.

### 3. Variables de entorno

El archivo `.env.example` documenta la variable esperada:

```env
MONGODB_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/gatoteca_db
```

Crear una copia local llamada `.env` y completar las credenciales reales. El archivo `.env` está incluido en `.gitignore` y **no debe subirse al repositorio**. La extensión de VS Code administra su propia conexión; `.env` queda como plantilla para herramientas locales o scripts Node que consuman la URI.

---

## Orden de Ejecución de los Scripts

El orden es obligatorio para que las capturas y los resultados sean coherentes:

### Paso 1: ejecutar y capturar el script 01

1. Abrir `scripts/01_primer_insert.mongodb.js`.
2. Verificar que la conexión activa apunte a `gatoteca_db`.
3. Presionar **Run** o **Play** en el Playground.
4. Comprobar la creación de la colección `gatos` con validación estricta y la inserción de `Nana` (`_id: 1`).
5. Guardar la captura en `docs/capturas/`, por ejemplo `EA3_01_insert_one.png`.

> **Importante:** ejecutar y capturar el script 01 **antes** de correr el script 02, porque el script 02 vuelve a eliminar y crear la colección `gatos` para que el CRUD completo sea reproducible. Si se ejecuta primero el 02, el primer documento se elimina y se pierde la evidencia de la primera inserción.

### Paso 2: ejecutar y capturar el script 02

1. Abrir `scripts/02_gatoteca_crud_completo.mongodb.js`.
2. Presionar **Run** o **Play**.
3. El script:
   - Elimina y recrea la colección con el validador oficial.
   - Inserta 1 gato con `insertOne()` y 11 con `insertMany()` (12 en total).
   - Ejecuta las consultas de lectura.
   - Aplica las actualizaciones.
   - Elimina un gato puntual y un lote de gatos adoptados sin patologías.
   - Muestra el conteo y los documentos finales.
4. Guardar las capturas de cada bloque en `docs/capturas/`.

### Paso 3: verificar desde la extensión

1. Abrir la vista **MongoDB**.
2. Refrescar `gatoteca_db` → `gatos`.
3. Revisar los documentos finales y el resultado de las consultas.

---

## Operaciones Incluidas en el Script 02

### CREATE
- `insertOne()` para el primer gato (`Nana`, `_id: 1`).
- `insertMany()` para un lote de 11 gatos con estados, razas, sexos, edades, alimentación, personalidad y salud variadas.

### READ
- Rangos numéricos con `$gte` y `$lte` sobre `alimentacion_config.porciones_diarias_max` y `_id`.
- Operadores de arreglos `$in`, `$all` y `$nin` sobre `personalidad`.
- Notación punto sobre subdocumentos y arreglos: `alimentacion_config.alimentos_prohibidos` y `salud.patologias.estado`.
- Operador lógico `$or`.
- Proyección con `_id: 0`, `sort()` y `limit()`.
- `distinct()` sobre `estado_biblioteca` y `raza`.

### UPDATE
- `updateOne()` con `$set` para cambiar `estado_biblioteca` y `$inc` para aumentar `porciones_diarias_max`.
- `updateMany()` con `$set` y `$push` para registrar una dieta especial por alergia y agregar una etiqueta de seguimiento a la personalidad.

### DELETE
- `deleteOne()` por `_id`.
- `deleteMany()` para gatos adoptados sin patologías registradas.
- Se insertan 12 documentos; después de eliminar 1 ficha puntual y 2 fichas adoptadas, quedan 9.

---

## Documentación de la EP3

- Informe: `docs/Informe_GatoTeca_EA3.md`
- Guion de defensa oral: `docs/Guion_Defensa_Oral.md`
- Láminas de la presentación: `docs/Presentacion_EA3_Laminas.md`
- Esquema JSON: `anexos/esquema_gato.json`
- Capturas: `docs/capturas/`

---

## Componente relacional: Oracle SQL y PL/SQL

El repositorio conserva la implementación relacional de GatoTeca, modelada en 3FN. La base consta de 14 tablas:

- **Transaccionales:** `PRESTAMO`, `MULTA`, `ALIMENTACION`, `EJEMPLAR`.
- **Referenciales:** `LIBRO`, `AUTOR`, `LIBRO_AUTOR`, `EDITORIAL`, `CATEGORIA`, `SOCIO`, `EMPLEADO`, `GATO`, `RAZA`, `ALIMENTO`.

### Componentes implementados

El package `pkg_gatoteca` expone procedimientos con parámetros para préstamos, devoluciones y alimentación, además de `sp_generar_multas_masivo` sin parámetros. Sus funciones públicas son `fn_calcular_multa(p_id_prestamo)` y `fn_total_gatos_activos()`; esta última cuenta todas las filas de `GATO`, porque la tabla no contiene un atributo de estado. El cuerpo mantiene privadas las validaciones, `fn_dias_atraso`, `fn_total_alimentacion` y `registrar_multa`.

Los triggers implementados son:
- `trg_prestamo_bir`: bloquea el préstamo si el ejemplar no está `DISPONIBLE` (`ORA-20030`) o no existe (`ORA-20032`). `pkg_gatoteca.sp_registrar_prestamo` verifica antes y responde `ORA-20013` / `ORA-20012`.
- `trg_prestamo_estado_ejemplar`: actualiza el estado del ejemplar al prestar o devolver.
- `trg_multa_aud_stmt`: registra auditoría por sentencia sobre `multa`. La multa por atraso (`fn_calcular_multa`, `$500` diarios) la inserta/actualiza `registrar_multa`, procedimiento privado llamado por `pkg_gatoteca.sp_devolucion_ejemplar`.

No hay un trigger de horario en el código actual.

### Instalación y pruebas Oracle (EP2)

1. Ejecutar `database/01_gatoteca_init.sql` para crear el esquema y los datos de prueba.
2. Ejecutar `database/02_objetos_apoyo.sql`, `packages/pkg_gatoteca.sql` y `triggers/tgr_gatoteca.sql`.
3. Ejecutar `anexos/pruebas.sql` para validar el comportamiento de funciones, procedimientos, package y triggers.
4. Ejecutar `database/03_practica_et.sql` para practicar `RECORD`, `VARRAY`, cursores explícitos parametrizados con loops anidados y excepciones. El script es de solo lectura.

---

## Evaluación Final Transversal: integración Oracle + MongoDB

La EF integra los dos modelos de las evaluaciones anteriores en un flujo único:

> **Oracle calcula el reporte de consumo y salud por gato; MongoDB lo publica como documento validado.**

### Aplicación Full Stack (`app/`)

Monolito **Node.js + Express 5 + SPA vanilla JS** (sin build step); **Oracle 19c/21c** vía `oracledb` (thin); **MongoDB** vía `mongodb`. Un comando levanta backend + frontend en `http://localhost:3000`. Aplicación `GatoTeca · Sistema de gestión`; vistas **Tablero · Préstamos · Alimentación · Gatos y salud · Reportes · MongoDB · Auditoría · Acceso / Seguridad**; API `/api`; panel `DB_TRACE` indica qué objeto de BD se ejecuta; todos los objetos tienen propósito visible; CRUD real en `reportes_consumo`; `MongoDB` también muestra `gatos` con `$jsonSchema`; sincronización Oracle→Mongo `PENDIENTE`→`replaceOne` upsert→`ENVIADO`. Reutiliza `pkg_gatoteca`, `pkg_reportes_gatoteca`, `pkg_ef_seguridad`, triggers, `gatos` + `reportes_consumo`. **Acceso / Seguridad** prueba `sp_ef_autenticar_usuario`, `trg_ef_bloqueo_usuario`, `sp_ef_desbloquear_usuario`, `ef_usuarios_sistema`, `ef_usuarios_auditoria`, 3 intentos → `BLOQUEADA`. Detalle y verificación en `docs/Informe_EF.md` §1.1, §8–§10; defensa `docs/Guion_Defensa_EF.md` (10 min, app ↔ código, individual).

```bash
# 1) Instalar/verificar Oracle EF (SQL*Plus / SQL Developer / VS Code)
#    con NLS_LANG=AMERICAN_AMERICA.AL32UTF8:
#    database/01 -> database/02 -> database/03 -> database/04_ef_acceso.sql ->
#    packages/pkg_gatoteca.sql -> packages/pkg_reportes_gatoteca.sql -> packages/pkg_ef_seguridad.sql ->
#    functions -> procedures ->
#    triggers/tgr_gatoteca.sql -> triggers/trg_ef_gatoteca.sql -> triggers/trg_ef_acceso.sql
# 2) .env raíz con MONGODB_URI=mongodb+srv://...   (no commitear)
#    opcional ORACLE_USER ORACLE_PASSWORD ORACLE_CONNECT_STRING
#    ORACLE_USER=GatoTecaDeveloper  ORACLE_PASSWORD=GatoTeca2026
#    ORACLE_CONNECT_STRING=localhost:1521/XEPDB1  MONGODB_DB=gatoteca_db
cd app
npm install
npm start          # http://localhost:3000   (npm run dev opcional)
```

```text
Ciclo demo:
Préstamos crear/devolver/multa/pago · Alimentación 1–5 ·
Gatos VARRAY/RECORD/perfil/estado/fn_ef_ingreso_gato ·
Reportes generar periodo + raza + encolar ·
MongoDB reportes_consumo + gatos + sincronizar + CRUD + agregaciones ·
Auditoría trg_ef_reporte_fila (FILA) + trg_ef_alimentacion_sentencia (SENTENCIA) ·
Acceso/Seguridad login Oracle + 3 intentos fallidos + ORA-20041 + desbloqueo + login correcto
```

**Pruebas:** `anexos/pruebas_ef.sql` (P1–P24), `anexos/pruebas.sql` (EP2), `node --check app/server.js`, `node --check app/src/*.js`, `node --check app/public/app.js`. Script Mongo opcional: `scripts/03_ef_reportes_crud.mongodb.js`.

### Credenciales de demo — Login + bloqueo

**Sólo para la defensa / desarrollo local. No son cuentas de producción, no se guardan contraseñas en `.env`, no se commitea `.env`, no se imprime `password_hash`.**

| Usuario (`username`) | Contraseña demo | Rol | Prueba |
|---|---|---|---|
| `admin_gatoteca` | `GatoTeca2026!` | `ADMIN` | login correcto; clave `clave-mala`; 1/3 → 2/3 → 3/3 `BLOQUEADA` `ORA-20041`; desbloquear; login `GatoTeca2026!`. |
| `bibliotecario` | `Biblioteca2026!` | `BIBLIOTECARIO` | segunda cuenta semilla; mismo trigger. |

Flujo: `http://localhost:3000/#seguridad` → `POST /api/auth/login`. **3 intentos fallidos** con clave incorrecta `clave-mala` → `ORA-20042`, `ORA-20042`, `ORA-20041`. `intentos_fallidos=3`, `estado_cuenta='BLOQUEADA'`, `fecha_bloqueo=SYSDATE`. `ORA-20040` usuario inexistente; `ORA-20043` credenciales vacías. Un intento en `BLOQUEADA` → `ORA-20041`. **Desbloquear cuenta (Demo)** / `POST /api/auth/desbloquear` `{ "username": "admin_gatoteca" }` → `sp_ef_desbloquear_usuario`, `intentos_fallidos=0`, `ACTIVA`, `fecha_bloqueo=NULL`, evento `CUENTA_DESBLOQUEADA`. Ver `GET /api/auth/usuarios`, `GET /api/auth/auditoria`.

### Proceso central

1. `pkg_reportes_gatoteca.sp_generar_reporte_consumo(fecha_inicio, fecha_fin)` recorre los gatos activos y sus alimentaciones.
2. Calcula porciones, gasto, número de alimentaciones, promedio y estado de salud (`SANO`, `EN_TRATAMIENTO`, `CRONICO`, `SIN_DATOS`).
3. Construye un documento JSON con la ficha del gato, el periodo, los totales y el detalle de alimentaciones.
4. Guarda el reporte en `REPORTE_GATO` y lo encola en `SINCRONIZACION_NOSQL`.
5. El payload se carga en la colección `reportes_consumo` de MongoDB.
6. La sincronización se confirma con `sp_marcar_sincronizado`.

### Objetos PL/SQL incorporados

| Requisito | Implementación |
|---|---|
| `RECORD` | `pkg_reportes_gatoteca.t_gato_rec` |
| `VARRAY` | `pkg_reportes_gatoteca.t_gatos_varray` |
| Cursores con parámetros | `c_gatos`, `c_consumo` |
| Loops anidados | Gatos → alimentaciones |
| Excepciones de usuario | `e_sin_gatos`, `e_sin_consumo`, `e_periodo_invalido`, `e_reporte_duplicado` |
| Excepciones predefinidas | `NO_DATA_FOUND`, `TOO_MANY_ROWS`, `DUP_VAL_ON_INDEX`, `ZERO_DIVIDE` |
| Paquete | `pkg_reportes_gatoteca`, `pkg_ef_seguridad` (especificación + cuerpo); `pkg_gatoteca` reutilizado |
| Constructores públicos / privados | `pkg_ef_seguridad.fn_usuario_rec_vacio`, `fn_crear_usuario_rec` / `fn_construir_usuario_rec`; `t_usuario_rec`; también `t_gato_rec`, `t_gatos_varray`; con/sin parámetros verificados |
| Función standalone | `fn_ef_ingreso_gato`; `fn_total_gatos_activos`, `fn_calcular_multa`, etc. en `pkg_gatoteca`; `fn_promedio_seguro`, `fn_gato_por_nombre`, `fn_gatos_por_raza`, `fn_json_perfil_gato`, `fn_usuario_rec_vacio`, `fn_crear_usuario_rec` |
| Procedimiento standalone | `sp_ef_actualizar_estado_gato`. Package: `sp_registrar_prestamo`, `sp_devolucion_ejemplar`, `sp_registrar_alimentacion`, `sp_generar_multas_masivo`, `sp_ef_autenticar_usuario`, `sp_ef_desbloquear_usuario`, `sp_generar_reporte_consumo`, `sp_encolar_reporte`, `sp_marcar_sincronizado`. **Procedimiento sin parámetros:** `sp_generar_multas_masivo`. |
| Trigger de fila | `trg_ef_reporte_fila` sobre `reporte_gato`; `trg_ef_bloqueo_usuario` sobre `ef_usuarios_sistema`; `trg_prestamo_bir`; `trg_prestamo_estado_ejemplar`. **Condición login:** `BEFORE UPDATE OF intentos_fallidos`; `IF :NEW.intentos_fallidos >= 3`. |
| Trigger de sentencia | `trg_ef_alimentacion_sentencia` sobre `alimentacion`; `trg_multa_aud_stmt` sobre `multa`. |

### Tablas y secuencias nuevas

- `SALUD_GATO`: esterilización y alergias.
- `PATOLOGIA_GATO`: tipo, nombre, fecha y estado de cada patología.
- `REPORTE_GATO`: totales por gato y periodo, con `payload_json`.
- `SINCRONIZACION_NOSQL`: cola de payloads hacia MongoDB.
- `AUD_REPORTE`: auditoría de los triggers de fila y de sentencia.
- `SEQ_REPORTE_GATO` y `SEQ_SINCRONIZACION`.
- `EF_USUARIOS_SISTEMA`: `id_usuario`, `username UNIQUE`, `password_hash`, `rol`, `intentos_fallidos`, `estado_cuenta`, `fecha_bloqueo`, `ultimo_acceso`, `fecha_creacion`.
- `EF_USUARIOS_AUDITORIA`: eventos `LOGIN_FALLIDO`, `LOGIN_EXITOSO`, `CUENTA_BLOQUEADA`, `CUENTA_DESBLOQUEADA`, `LOGIN_CUENTA_BLOQUEADA`, `USUARIO_INEXISTENTE`; no contraseñas.
- `SEQ_EF_USUARIOS`.

### Instalación y pruebas

El orden es obligatorio:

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
@anexos/pruebas_ef.sql
```

Luego, en MongoDB for VS Code conectado a `gatoteca_db`:

```text
scripts/03_ef_reportes_crud.mongodb.js
```

`anexos/pruebas_ef.sql` cubre **P1–P24**: `RECORD`, `VARRAY`, constructores públicos/privados, procedimientos/funciones con/sin parámetros, cursores, loops anidados, `ZERO_DIVIDE`, JSON, generación de reportes, duplicados, periodo inválido, gato sin consumo, `NO_DATA_FOUND`, `TOO_MANY_ROWS`, `RAISE_APPLICATION_ERROR`, excepciones de usuario, cola de sincronización, triggers de fila/sentencia, objetos standalone, marcado de sincronización, login 1→2→3→4, `ORA-20040/41/42/43`, `CUENTA_BLOQUEADA`, auditoría, desbloqueo y login correcto.

### Documentación de la EF

- Informe: `docs/Informe_EF.md`
- Presentación: `docs/Presentacion_EF.md`
- Guion de defensa: `docs/Guion_Defensa_EF.md`
- Pruebas Oracle: `anexos/pruebas_ef.sql`
- Payload de ejemplo: `anexos/reporte_consumo_ejemplo.json`
- CRUD MongoDB: `scripts/03_ef_reportes_crud.mongodb.js`

---

## Reglas de Negocio Relacionales

1. La duración estándar de un préstamo es de 7 días corridos.
2. Un ejemplar en estado `PRESTADO`, `DANADO` o `PERDIDO` no puede asignarse a un nuevo préstamo.
3. La multa fija por atraso es de $500 diarios.
4. Las compras de alimento para gatos deben estar entre 1 y 5 porciones y son supervisadas por un empleado.
5. El código actual no implementa una regla de bloqueo por horario; esa condición no debe presentarse como una validación activa.

## Preparación de la Evaluación Final Transversal

La pauta considera un encargo grupal (40%) y una defensa individual (60%). La práctica Oracle está en `database/03_practica_et.sql`; el informe y el guion de preparación están en `docs/Informe_GatoTeca_004D.md` y `docs/Guion_Defensa_Oral.md`. Para la parte NoSQL, usar el esquema, scripts y evidencias indicados en las secciones anteriores. El script CRUD reinicia `gatoteca_db.gatos`; ejecutar primero el script 01 solo si se necesita capturar la inserción inicial de Nana.

---

## Notas de Seguridad

- No subir `.env` ni credenciales reales al repositorio.
- Usar `.env.example` como plantilla.
- Restringir el acceso de red del clúster de Atlas a las IP necesarias.
- Las capturas deben mostrar resultados, no cadenas de conexión ni contraseñas.