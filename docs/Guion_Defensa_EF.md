# Guion de Defensa — Evaluación Final Transversal (máx. 10 minutos)
## GatoTeca Full Stack · Oracle PL/SQL + MongoDB · BDY1103

**Integrantes (3):** Aolani Caiguan · Felipe Barra · Renata Orellana  
**Sección:** 004D · **Docente:** Carlos Orellana · **Rama:** `ef-transversal`

**Regla del instructor (transcripción):** *"Su evaluación final transversal será la integración de sus bases de datos, en una aplicación Full Stack, pueden usar cualquier tecnología que quieran, puede ser una aplicación monolitica o microservicios, se pueden usar herramientas de IA, el proyecto puede ser grupos de 3 personas; tienen que hacer un informe, una presentación y tienen 10 minutos por grupo en la sala; su exposición sera en mi sala en el notebook, pueden usar herramientas de inteligencia artificial, se evaluara la aplicación y código, uno al mismo tiempo, preguntando en donde esta esto, preguntando porqué lo hiciste así, preguntando qué trigger, etc. los objetos que crearon para cada base de datos, todos los objetos que tiene la base de datos tiene que ser utilizados por la aplicación tiene que tener un propósito: ejemplo cursor mostrar una tabla, una función que calcule, un proceso que procese, trigger que se dispare o que bloquee algo; MongoDB integrado con CRUD real; la defensa se revisa app y código; Oracle 19c/21c con SQL Developer o VS Code; cada persona defiende individualmente pero conoce todo el proyecto."*

---

## 0. Preparación antes de subir al notebook (no contar en los 10 min)

### Repositorio y arranque

```bash
git checkout ef-transversal
# 1) Oracle: instalar/reinstalar con NLS_LANG=AMERICAN_AMERICA.AL32UTF8
#    database/01 -> database/02 -> database/03 -> packages -> functions
#    -> procedures -> triggers -> (anexos/pruebas_ef.sql)
# 2) .env en raíz con MONGODB_URI=...   (no mostrar contraseña)
cd app
npm install
npm start        # http://localhost:3000
```

```powershell
# Windows, scripts SQL
$env:NLS_LANG='AMERICAN_AMERICA.AL32UTF8'
```

### Estado demo limpio (recomendado, ~1 min previo, no contar)

1. `GET /api/health` → `oracle: true`, `mongo: true`.
2. App viva en `http://localhost:3000`, vista *Tablero*. 12 gatos `ACTIVO`, reportes + cola `ENVIADO`, `documentosMongo=12`.
3. Periodo sugerido: **inicio `2026-11-11`, fin `2026-12-11`**, raza vacía. Periodo repetible (actualiza sin duplicar).
4. Gato sugerido: **Nana** (id 1, Mestizo, ingreso 30d `4900`, 4 porciones, SANO); **Ñaña** para mostrar acento correcto; **Jaspeao** para `SIN_DATOS`; **Laboon** para `EN_TRATAMIENTO`; **Michi/Morocha** para `CRONICO`.
5. Préstamo sugerido: socio existente + **ejemplar `DISPONIBLE`** + empleado + plazo 7 días. Para `ORA-20013`, intentar prestar un ejemplar ya `PRESTADO`; para `ORA-20030`, probar inserción directa `INSERT INTO prestamo` o inspeccionar `trg_prestamo_bir`.
6. Alimentación sugerida: gato Nana + alimento existente + **1–2 porciones** + socio + empleado. Porciones válidas **1..5**; errores `ORA-20001..ORA-20006`.
7. Mongo sugerida: crear doc `_id` máx+1 `origen=APP`, editar `estado_salud` + `observaciones`, eliminar; doc inválido `estado_salud=DESCONOCIDO` (Playground o prueba API) rechazado; duplicado `gato + periodo` rechazado `uq_gato_periodo`.
8. Fallbacks: screenshots `docs/capturas/01_tablero.png`, `02_prestamos.png`, `03_alimentacion.png`, `04_gatos_salud.png`, `05_reportes.png`, `06_mongodb.png`, `07_auditoria.png`; output `anexos/pruebas_ef.sql`; `docs/Informe_EF.md` §10.

### Mapa de código (saber dónde está todo; cada integrante puede saltar)

| Área | Archivo | Qué hay |
|---|---|---|
| App | `app/package.json` | `npm start`, Express, `oracledb`, `mongodb`, `dotenv`. |
| Server | `app/server.js` | Express `/api`, `app/public`, SPA fallback, JSON, error handler, puerto 3000, `mongoStatus`. |
| Frontend | `app/public/index.html` | Sidebar `GatoTeca`, nav `data-view`; `#view`; `#modal-root`; `#toast-root`. |
| Frontend | `app/public/app.js` | Router `showView`, `api()`, `openModal`, `toast`, renderers de 8 vistas, eventos `data-action`, `data-form`. |
| Frontend | `app/public/styles.css` | Diseño, responsive, `stat`, `card`, `table`, `badge`, `modal`. |
| Backend | `app/src/oracle.js` | Pool `oracledb` thin; `all`, `one`, `transaction`, `call`, `callReturning`, `callWithOutput`, `dbError`, `NLS` no; `ORACLE_*`. |
| Backend | `app/src/mongo.js` | `MongoClient`; `MONGODB_URI`; db `gatoteca_db`; `$jsonSchema` `reporteSchema`; `uq_gato_periodo`; `ix_estado_salud`; `ix_raza`; `mongoStatus`. |
| Backend | `app/src/api.js` | Rutas REST; PL/SQL; `payloadToDocument`; `POST /api/sync`; Mongo CRUD; agregaciones; `fail` mapping `ORA`, `121`, `11000`. |
| EF SQL | `database/03_ef_esquema.sql` | `gato.estado_biblioteca`; `salud_gato`; `patologia_gato`; `reporte_gato`; `sincronizacion_nosql`; `aud_reporte`; `seq_*`; seed. |
| EP2 SQL | `database/01_gatoteca_init.sql` | Base 14 tablas; `gato`, `raza`, `alimentacion`, `alimento`, `prestamo`, `ejemplar`, `libro`, `socio`, `empleado`, `multa`, `aud_gatoteca`, `seq_*`, datos. |
| EP2 SQL | `database/02_objetos_apoyo.sql` | `seq_*`/apoyo idempotentes; `fn_total_*`, etc. según archivo. |
| EP2 pkg | `packages/pkg_gatoteca.sql` | **Públicas:** `sp_registrar_prestamo`, `sp_devolucion_ejemplar`, `sp_registrar_alimentacion`, `fn_total_gatos_activos`, `fn_calcular_multa`, `sp_generar_multas_masivo`. **Privadas:** `registrar_multa`, `fn_dias_atraso`, `fn_total_alimentacion`, `existe_*`, `estado_ejemplar`. Constantes `c_*`. |
| EF pkg | `packages/pkg_reportes_gatoteca.sql` | `t_gato_rec`, `t_gatos_varray`, `c_gatos`, `c_consumo`, excepciones, `fn_gatos_por_raza`, `fn_gato_por_nombre`, `fn_promedio_seguro`, `fn_json_perfil_gato`, `sp_generar_reporte_consumo`, `sp_encolar_reporte`, `sp_marcar_sincronizado`. |
| Standalone fn | `functions/fn_ef_ingreso_gato.sql` | `fn_ef_ingreso_gato(p_id_gato,p_dias)`. |
| Standalone proc | `procedures/sp_ef_actualizar_estado_gato.sql` | `sp_ef_actualizar_estado_gato(p_id_gato,p_estado)`. |
| EP2 triggers | `triggers/tgr_gatoteca.sql` | `trg_prestamo_bir`, `trg_prestamo_estado_ejemplar`, `trg_multa_aud_stmt`. |
| EF triggers | `triggers/trg_ef_gatoteca.sql` | `trg_ef_reporte_fila`, `trg_ef_alimentacion_sentencia`. |
| Tests | `anexos/pruebas.sql`, `anexos/pruebas_ef.sql` | 18 + EP2; `anexos/reporte_consumo_ejemplo.json`. |
| Mongo script | `scripts/03_ef_reportes_crud.mongodb.js` | Collection + validator + indexes; insertOne/insertMany/find/aggregate/updateOne/updateMany/deleteOne/deleteMany; invalid doc. |
| Docs | `docs/Informe_EF.md`, `docs/Presentacion_EF.md`, `docs/Guion_Defensa_EF.md`, `docs/capturas/` | Informe a–p; presentación a–h; capturas. |

---

## 1. Guion por bloques — 10:00 con **app usage ↔ source code review** (App ↔ VS Code)

**Formato obligatorio:** alternar uso de `http://localhost:3000` con revisión del código en VS Code. No basta con mostrar resultados: explicar **qué dispara**, **por qué**, **resultado**, **archivo + línea/objeto exacto**.  
**Nomenclatura:** **[APP]** = mostrar/usar pantalla; **[CÓDIGO]** = abrir archivo y señalar línea/objeto; **[DB]** = evidencia Oracle/Mongo (opcional si sobra tiempo); **[DIJO]** = qué responder.

### Bloque A — Apertura + arquitectura Full Stack (0:00–1:00)

**[APP 0:00–0:30]** Abrir *Tablero* `GatoTeca · Sistema de gestión`.

> “Somos tres; cada uno conoce todo. GatoTeca reutiliza la EP2 (Oracle biblioteca) y EP3 (MongoDB gatos). Construimos **una aplicación Full Stack**: SPA + API + Oracle + MongoDB. Un monolito Node + Express, sin build step. No reimplementamos reglas en JavaScript: la app invoca PL/SQL, transporta JSON y ejecuta CRUD MongoDB.”

Mostrar: 12 `Gatos activos`, *Préstamos activos*, *Multas pendientes*, `fn_ef_ingreso_gato`, *Reportes*, `sincronizacion_nosql`, `documentosMongo`, indicadores *Oracle XE* / *MongoDB Atlas*, *Auditoría*.

**[CÓDIGO 0:30–1:00]** `app/server.js`, `app/src/api.js`, `app/public/app.js`, `app/src/oracle.js`, `app/src/mongo.js`, `app/package.json`.

```text
app/public  → fetch('/api/...') → app/src/api.js → pkg_gatoteca / pkg_reportes_gatoteca
                                               → oracledb → Oracle XE
                                               → mongodb  → MongoDB Atlas reportes_consumo
```

**[DIJO]**
- **a. Portada/identificación; b. problema:** consumo + salud por gato; operación bibliotecaria + café de gatos; Oracle transaccional + MongoDB documental.
- **c. Objetivos:** reporte de consumo y salud por gato; periodo; porciones; gasto; promedio; estado `SANO/EN_TRATAMIENTO/CRONICO/SIN_DATOS`; sync `reportes_consumo`; Full Stack; reutilizar EP2/EP3.
- **d. Alcance:** incluido app + scripts + triggers + tests + login Oracle/bloqueo; excluido Change Streams, autenticación/web de producción, migración histórica, despliegue. **Monolito, no microservicios.**
- **Arquitectura:** `spa → express → PL/SQL/Mongo`. **Modelo relacional:** `GATO`, `RAZA`, `ALIMENTACION`, `ALIMENTO`, `PRESTAMO`, `EJEMPLAR`, `MULTA`, `SALUD_GATO`, `PATOLOGIA_GATO`, `REPORTE_GATO`, `SINCRONIZACION_NOSQL`, `AUD_REPORTE`, `AUD_GATOTECA`; **NoSQL:** `gatos`, `reportes_consumo`.

### Bloque B — **Login + trigger `trg_ef_bloqueo_usuario` + seguridad** (1:00–2:00)

**[APP 1:00–1:30]** Abrir **Acceso / Seguridad** en `http://localhost:3000`. Elegir `admin_gatoteca`. Con clave incorrecta `clave-mala`, enviar 1 → `ORA-20042`, `1/3`, `ACTIVA`; 2 → `ORA-20042`, `2/3`; 3 → `ORA-20041`, `3/3`, `BLOQUEADA`, `fecha_bloqueo`. Un intento 4 → `ORA-20041`, no incrementa. Mostrar tabla `intentos_fallidos`, `estado_cuenta`, `fecha_bloqueo`, `ultimo_acceso`; eventos `LOGIN_FALLIDO`, `CUENTA_BLOQUEADA`, `LOGIN_CUENTA_BLOQUEADA`, `LOGIN_EXITOSO`. **No mostrar contraseña ni `password_hash`.**

**[CÓDIGO 1:30–2:00]** 
- `database/04_ef_acceso.sql`: `EF_USUARIOS_SISTEMA`, `EF_USUARIOS_AUDITORIA`, `seq_ef_usuarios`, SHA-256 `password_hash`, `intentos_fallidos DEFAULT 0`, `estado_cuenta ACTIVA/BLOQUEADA`, `fecha_bloqueo`, `ultimo_acceso`, `rol`, `username UNIQUE`, seeds. 
- `packages/pkg_ef_seguridad.sql`: `sp_ef_autenticar_usuario`, `sp_ef_desbloquear_usuario`, `e_usuario_inexistente`, `e_cuenta_bloqueada`, `e_password_invalido`, `e_credenciales_vacias`, `e_estado_invalido`, `fn_hash_sha256`, `pr_registrar_intento_fallido` **`PRAGMA AUTONOMOUS_TRANSACTION`**, `pr_auditar_autonomo`; errores `ORA-20040`, `ORA-20041`, `ORA-20042`, `ORA-20043`, `ORA-20044`. 
- `triggers/trg_ef_acceso.sql`: `BEFORE UPDATE OF intentos_fallidos ON ef_usuarios_sistema FOR EACH ROW`; `IF :NEW.intentos_fallidos >= 3`, `:NEW.estado_cuenta := 'BLOQUEADA'`, `:NEW.fecha_bloqueo := SYSDATE`, `INSERT` auditoría `CUENTA_BLOQUEADA`. **Sin `PRAGMA AUTONOMOUS_TRANSACTION` en el trigger** porque audita otra tabla; **sin `ORA-04091`.**
- `app/src/api.js`: `POST /api/auth/login`, `POST /api/auth/desbloquear`, `GET /api/auth/usuarios`, `GET /api/auth/auditoria`, `GET /api/auth/usuario-rec-vacio`; `oracledb.BIND_OUT`; `loginFail` devuelve `oraCode`, `message`, `intentos`, `estado`, `objetos_disparados`, sin contraseña. 
- `app/public/app.js` `renderSeguridad`, form `seguridad-login`, `data-action="desbloquear-usuario"`.

**[APP/CÓDIGO]** Presionar **Desbloquear cuenta (Demo)** / `POST /api/auth/desbloquear {username}` → `sp_ef_desbloquear_usuario` reinicia `intentos_fallidos=0`, `estado_cuenta='ACTIVA'`, `fecha_bloqueo=NULL`, evento `CUENTA_DESBLOQUEADA`. Luego login con `admin_gatoteca / GatoTeca2026!` o `bibliotecario / Biblioteca2026!`; contraseña incorrecta nunca se registra.

**Por qué:** seguridad no puede vivir solo en frontend; trigger protege el invariante en la base; autonomous transaction persiste intentos aunque `RAISE_APPLICATION_ERROR` revierta la transacción externa; auditoría separada; usuario inexistente `NO_DATA_FOUND` interno → `ORA-20040`; `RAISE_APPLICATION_ERROR`, `RAISE`, `EXCEPTION`, `PRAGMA`, `SYSDATE`, `COMMIT`, `ROLLBACK`, `UPPER`, `TRIM`. No impide navegar otras vistas.

---

### Bloque C — VARRAY + RECORD + cursores + loops + excepciones (2:00–3:00)

**[APP 1:15–1:35]** *Gatos y salud* → raza **Mestizo** → *Ejecutar VARRAY*. Mostrar tabla id/nombre/raza/sexo/llegada/estado + `total=9`. *Buscar gato* `Nana`; error `NombreInexistente`. **[CÓDIGO 1:35–2:00]** `app/public/app.js renderVarrayResult`, form `data-form="varray"`, `GET /gatos/varray/:raza`, `GET /gatos/buscar/:nombre`; `app/src/api.js`; `packages/pkg_reportes_gatoteca.sql`.

**Código clave**

```sql
TYPE t_gato_rec IS RECORD (
    id_gato, nombre, nombre_raza, sexo, fecha_llegada, estado
);
TYPE t_gatos_varray IS VARRAY(50) OF t_gato_rec;

CURSOR c_gatos (p_id_raza NUMBER, p_estado VARCHAR2) IS ...
CURSOR c_consumo (p_id_gato NUMBER, p_inicio DATE, p_fin DATE) IS ...

FOR r_gato IN c_gatos(p_id_raza, 'ACTIVO') LOOP
    FOR r_consumo IN c_consumo(r_gato.id_gato, v_inicio, v_fin) LOOP
        ...
    END LOOP;
END LOOP;

FUNCTION fn_gatos_por_raza(p_raza) RETURN t_gatos_varray;
FUNCTION fn_gato_por_nombre(p_nombre) RETURN t_gato_rec;
FUNCTION fn_promedio_seguro(p_total, p_cantidad) RETURN NUMBER;  -- ZERO_DIVIDE
```

**[DIJO]**
- **RECORD:** una fila completa de gato; evita variables sueltas; `fn_gato_por_nombre`.
- **VARRAY:** arreglo acotado `VARRAY(50)`, orden, `COUNT`, `FIRST..LAST`, `v(i)`, `EXTEND`; `fn_gatos_por_raza`; se pasa entre subprogramas; también `t_gatos_varray` se usa para acumular gatos procesados en `sp_generar_reporte_consumo`.
- **Cursores con parámetros:** `c_gatos(id_raza,'ACTIVO')`, `c_consumo(id_gato,inicio,fin)`; no recorrer todo + filtrar en JS; `FOR ... IN cursor(params)`.
- **Loops anidados:** externo gatos; interno alimentaciones; acumula `v_total_porciones`, `v_total_gastado`, `v_num_alimentaciones`, `v_promedio`, `v_detalle`; hijo se consulta por `id_gato`.
- **Excepciones predefinidas:** `NO_DATA_FOUND`→`ORA-20013`, `TOO_MANY_ROWS`→`ORA-20014`, `DUP_VAL_ON_INDEX`, `ZERO_DIVIDE`, `OTHERS`; `fn_gato_por_nombre` re-lanza `ORA-20013` / `ORA-20014`; `fn_promedio_seguro` captura `ZERO_DIVIDE` → `0`.
- **Excepciones de usuario:** `e_sin_gatos`→`ORA-20003`; `e_sin_consumo` (gato sin alimentaciones: mensaje, **no aborta**; ese gato no inserta reporte; si ningún gato tiene consumo `e_sin_gatos`→`ORA-20003`); `e_periodo_invalido`→`ORA-20004`; `e_reporte_duplicado` (`PRAGMA EXCEPTION_INIT(..., -20002)`; `DUP_VAL_ON_INDEX`→`e_reporte_duplicado`; **actualiza** no falla); `ORA-20001/20002`... en alimentación `sp_registrar_alimentacion`; `ORA-20011` gato inexistente + `ORA-20012` estado inválido `sp_ef_actualizar_estado_gato`; `ORA-20005` `fn_json_perfil_gato`; `ORA-20006` `fn_json_perfil_gato`; `ORA-20007` `sp_encolar_reporte`; `ORA-20008/9/10` `sp_encolar_reporte` / `sp_marcar_sincronizado`; `ORA-20030` `trg_prestamo_bir`; `ORA-20032` `trg_prestamo_bir`. *Nota:* `sp_registrar_prestamo` responde `ORA-20013` ejemplar no disponible / `ORA-20012` inexistente / `ORA-20010` socio / `ORA-20011` empleado antes de llegar al trigger.
- **Gato sin consumo:** no hay rows en `c_consumo`; inner loop no acumula; `e_sin_consumo`; mensaje; **no inserta reporte** para ese gato; `ORA-20003` solo si `v_arr.COUNT=0`. **No confundir con sin salud:** `SIN_DATOS` si no hay `salud_gato`; `SANO` si hay `salud_gato` sin patologías; ejemplo `Jaspeao` `SIN_DATOS`. Un documento `num_alimentaciones=0`, `total_*=0`, `detalle_alimentaciones=[]` puede existir en Mongo si se inserta manualmente o si el validador lo permite, pero `sp_generar_reporte_consumo` no lo crea.
- **Gato sin salud:** sin `SALUD_GATO` → `SIN_DATOS`; con `SALUD_GATO` sin patologías → `SANO`; patología `CRONICA` → `CRONICO`; patología `ACTIVA` → `EN_TRATAMIENTO` (`CRONICO` tiene prioridad); patología inactiva sin otra activa → `SANO`.
- **Estado de salud:** por prioridad `CRONICO > EN_TRATAMIENTO > SANO`, con `SIN_DATOS` si no hay registro de salud; no se inventa diagnóstico.

### Bloque D — Paquete + funciones + procedimientos + triggers (3:00–5:00)

**[APP + CÓDIGO]** Alternar con cada acción.

1. **Función que calcula `fn_ef_ingreso_gato`** — *Gatos* `Ingreso 30 d`, *Tablero* `Ingreso 30 días`; `SELECT fn_ef_ingreso_gato(1,30)`. Suma `alimentacion.cantidad * alimento.precio` donde `fecha >= SYSDATE - p_dias`; valida/raise según implementación; **no es el mismo `fn_total_alimentacion(id_alimentacion)`** (subtotal privado de una alimentación) ni `fn_total_gatos_activos`. **Por qué:** cifra de negocio reusable en SQL y app; no duplicar suma en frontend.
2. **Función `fn_json_perfil_gato`** — *Gatos→Perfil JSON*; `GET /gatos/:id/perfil`. `JSON_OBJECT`, `JSON_ARRAYAGG`, salud + patologías; `NO_DATA_FOUND`→`ORA-20005`; `TOO_MANY_ROWS`→`ORA-20006`; **por qué:** una sola verdad Oracle, payload validado, reutilizable.
3. **Función `fn_calcular_multa`** — *Préstamos* multa `$500/día`; `fn_dias_atraso`; `GREATEST(0, dias_atraso) * c_multa_por_dia`; `sp_devolucion_ejemplar`. **Función privada `fn_total_alimentacion`** — `sp_registrar_alimentacion`; `cantidad * precio`; `alimento`; **no se llama desde la app**; la app lista `subtotal` con `cantidad * precio`. **Función `fn_total_gatos_activos`** — EP2 intacta; *Tablero* usa `estado_biblioteca='ACTIVO'` para gatos activos; **no se alteró EP2**.
4. **Procedimiento `sp_registrar_prestamo`** — *Préstamos→Nuevo préstamo*; socio + ejemplar `DISPONIBLE` + empleado; `seq_prestamo.NEXTVAL`; fecha `TRUNC(SYSDATE)`, estimada `+7`; plazo 7 días. **Errores:** `ORA-20010` socio; `ORA-20011` empleado; `ORA-20012` ejemplar inexistente; `ORA-20013` ejemplar no disponible. **Qué dispara:** `trg_prestamo_bir` **antes** de insertar (`ORA-20030` / `ORA-20032`); `trg_prestamo_estado_ejemplar` **después** insertar; `aud_gatoteca`. **Resultado:** `PRESTAMO` + `EJEMPLAR=PRESTADO`, mensaje, `Auditoría`. `PRESTAMO.fecha_devolucion_real NULL`. *(README registra la regla EP2 de domingo/horario, pero `sp_registrar_prestamo` no la verifica en el código actual.)*
5. **Procedimiento `sp_devolucion_ejemplar`** — *Préstamos→Devolver*; `fecha_devolucion_real=TRUNC(SYSDATE)`; `fn_dias_atraso`; `registrar_multa(id, fn_calcular_multa(id))`; `multa` `pagada='N'`, `monto`, `seq_multa`; `multa` `UNIQUE por préstamo`; `ORA-20020/20021`. **Qué dispara:** `trg_prestamo_estado_ejemplar` `EJEMPLAR=DISPONIBLE`; `trg_multa_aud_stmt` `INSERT/UPDATE MULTA`; `AUD_GATOTECA`. **Resultado:** `Multa` `$X`, `Pagar multa` si `pagada=N`. **Pago multa:** app `POST /multas/:id/pagar` `UPDATE multa SET pagada='S'` (no existe `sp_pagar_multa`); `trg_multa_aud_stmt UPDATE`; `Multas pendientes` baja. **Masivo:** app *Generar multas vencidas* `POST /multas/masivo` `sp_generar_multas_masivo`.
6. **Procedimiento `sp_registrar_alimentacion`** — *Alimentación*; valida porciones `1..5`, `ORA-20001`,`ORA-20002`, socio `ORA-20003`, gato `ORA-20004`, alimento `ORA-20005`, empleado `ORA-20006`; `fecha=SYSDATE`; `id_alimentacion=seq_alimentacion.NEXTVAL`. **Qué dispara:** `trg_ef_alimentacion_sentencia` **una vez por sentencia**; `aud_reporte`. **Resultado:** tabla `ALIMENTACION`, `subtotal`, `Auditoría`, luego *Reportes* puede incorporar el consumo. El procedimiento calcula `v_monto` con `fn_total_alimentacion` privada; la app también muestra `cantidad * precio`.
7. **Procedimiento standalone `sp_ef_actualizar_estado_gato`** — *Gatos→Estado*; `ACTIVO`,`ADOPTADO`,`FALLECIDO`; `UPPER`; `SQL%ROWCOUNT`; `ORA-20011`,`ORA-20012`. **Por qué:** operación simple y clara, reusable, no esconder `UPDATE`. **Resultado:** `gato.estado_biblioteca`, `Gatos activos`, `VARRAY` filtra `ACTIVO`, `GATOS` lista; se puede restaurar `ACTIVO`.
8. **Procedimiento `sp_generar_reporte_consumo`** — *Reportes→Generar reportes* `inicio`, `fin`, `id_raza`, `encolar`. Valida `fin >= inicio`; `c_gatos(id_raza,'ACTIVO')`; `c_consumo`; inserta `REPORTE_GATO` `id_reporte=seq_reporte_gato.NEXTVAL`, `periodo_inicio/fin`, `total_*`, `promedio`, `estado_salud`, `payload_json`, `fecha_generacion`; **clave única `(id_gato,periodo_inicio,periodo_fin)`**; `e_reporte_duplicado`→`UPDATE`, `DUP_VAL_ON_INDEX`→`UPDATE`, `e_sin_gatos`→`ORA-20003`, `e_periodo_invalido`→`ORA-20004`. **Payload Oracle** `gato{id_gato,nombre,raza,sexo,estado_biblioteca}`, `periodo`, `consumo`, `estado_salud`, `detalle_alimentaciones[]`, `generado_en`. **App añade `_id`** = `id_reporte` (o `payload._id` si existe) y `sincronizado=true`. *(Si se exporta el payload crudo, `_id` debe agregarse antes de `insertOne`.)* **Qué dispara:** `trg_ef_reporte_fila` `INSERT/UPDATE`; **resultado:** tabla *Reportes*, *Payload JSON*, *Encolar*.
9. **Procedimiento `sp_encolar_reporte`** — `POST /reportes/:id/encolar` o check *Encolar* en *Reportes*. `SINCRONIZACION_NOSQL` `id_sync=seq_sincronizacion.NEXTVAL`, `entidad='REPORTE_GATO'`, `id_origen=id_reporte`, `operacion='INSERT'` (admite `UPDATE/DELETE`), `payload_json`, `estado='PENDIENTE'`, `fecha_creacion`. Si `PENDIENTE` mismo id no duplica; `NO_DATA_FOUND`→`ORA-20007`. **Por qué cola:** desacoplar Oracle→Mongo; reintentos; idempotencia; no bloquear Oracle si Mongo está caído.
10. **Procedimiento `sp_marcar_sincronizado`** — `POST /api/sync`. `ENVIADO` `fecha_envio=SYSDATE`, `mensaje_error=NULL`; `ERROR` `mensaje_error`; `ORA-20009`,`ORA-20010`. *MongoDB* `PENDIENTE`, `ENVIADO`, `ERROR`, `mensaje_error`. **Por qué:** trazabilidad; no perder fila; reintentar `PENDIENTE`.

**Triggers EF**

- `trg_ef_reporte_fila` `AFTER INSERT OR UPDATE OR DELETE ON reporte_gato FOR EACH ROW`; `INSERTING/UPDATING/ELSE`; `aud_reporte(id_reporte,tabla='REPORTE_GATO',operacion,nivel='FILA',usuario,fecha,detalle)`. **Fila vs sentencia:** 12 reportes→12; `INSERT`+`UPDATE` en la app; `DELETE`; **por qué:** auditoría granular por reporte.
- `trg_ef_alimentacion_sentencia` `AFTER INSERT OR UPDATE OR DELETE ON alimentacion`; `id_reporte NULL`, `tabla='ALIMENTACION'`, `nivel='SENTENCIA'`; **1 por sentencia** no por fila; ejemplo 3 filas→1; **por qué:** complementar auditoría sin inundar. **Ambos** se ven *Auditoría* y *Tablero*.

**Triggers EP2 reutilizados**

- `trg_prestamo_bir` `BEFORE INSERT ON prestamo FOR EACH ROW`; `SELECT ejemplar.estado`; si `UPPER(estado) <> 'DISPONIBLE'` `RAISE_APPLICATION_ERROR(-20030, ...)`; `NO_DATA_FOUND` `ORA-20032`; **bloquea** la inserción; ejemplar `DISPONIBLE/PRESTADO/DANADO/PERDIDO`. **Por qué:** integridad no puede depender del frontend; la app recibe `ORA-20013` vía `sp_registrar_prestamo`; inserción directa recibe `ORA-20030`.
- `trg_prestamo_estado_ejemplar` `AFTER INSERT OR UPDATE OF fecha_devolucion_real ON prestamo FOR EACH ROW`; insert con `fecha_devolucion_real NULL`→`PRESTADO`; update `OLD NULL`+`NEW NOT NULL`→`DISPONIBLE`. **Por qué:** `EJEMPLAR.estado` sincronizado en la misma transacción; no hay tabla mutante.
- `trg_multa_aud_stmt` `AFTER INSERT OR UPDATE OR DELETE ON multa`; `aud_gatoteca(tabla='MULTA',operacion)`. **Por qué:** sentencia, no por fila; pago multa `UPDATE` auditado; no confundir con trigger EF.
- `aud_gatoteca`, `aud_reporte`. **Paquete `PKG_GATOTECA` + `PKG_REPORTES_GATOTECA`; especificación pública + cuerpo.** **[CÓDIGO]** abrir `PACKAGE ... AS`, `PACKAGE BODY`, `PRAGMA`, `RAISE_APPLICATION_ERROR`, `SQLERRM`, `DBMS_OUTPUT`, `JSON_OBJECT`, `JSON_ARRAYAGG`, `JSON_QUERY`.

### Bloque E — Oracle→MongoDB + Mongo CRUD + agregaciones (5:00–8:00)

**[APP + CÓDIGO]** *Reportes* generar con encolar → *MongoDB* sincronizar. **[CÓDIGO]** `app/src/api.js`, `app/src/mongo.js`, `scripts/03_ef_reportes_crud.mongodb.js`, `anexos/reporte_consumo_ejemplo.json`.

```text
POST /api/reportes/generar { inicio, fin, id_raza, encolar }
→ sp_generar_reporte_consumo → payload_json
→ sp_encolar_reporte
→ sincronizacion_nosql PENDIENTE

POST /api/sync
1. SELECT pendientes ORDER BY id_sync
2. payloadToDocument(JSON.parse(payload_json))
3. _id Int32(id_reporte); _id = id_reporte Oracle
   periodo.inicio/fin Date; consumo int32/double;
   detalle.fecha Date; generado_en Date  →  salida `generado_en`
   sincronizado=true; replaceOne({_id}, doc, {upsert:true})
   DELETE → deleteOne({_id})
4. sp_marcar_sincronizado(...ENVIADO...)  |  ERROR + mensaje
```

**Validador `$jsonSchema` + índices** (`app/src/mongo.js`, idéntico a `scripts/03...`):

```javascript
validationLevel: 'strict', validationAction: 'error'
required: _id, gato, periodo, consumo, estado_salud,
          detalle_alimentaciones, generado_en
_id: int; gato.id_gato int; nombre string; raza string;
gato.sexo enum M/H; estado_biblioteca ACTIVO/ADOPTADO/FALLECIDO
periodo.inicio/fin date; consumo.total_porciones int min 0;
total_gastado number min 0; num_alimentaciones int min 0;
promedio_por_visita number min 0
estado_salud enum SIN_DATOS/SANO/EN_TRATAMIENTO/CRONICO
detalle[]: fecha date; alimento string; cantidad int min1;
           precio number min0; subtotal number min0
sincronizado bool; extra fields permitidos (observaciones, origen,...)
createIndex({gato.id_gato,periodo.inicio,periodo.fin},
            {unique:true,name:'uq_gato_periodo'})
createIndex({estado_salud:1},{name:'ix_estado_salud'})
createIndex({gato.raza:1},{name:'ix_raza'})
```

**MongoDB CRUD REAL** — app + `MongoDB` view + script `mongosh`-less Playground:

| Requisito | En la app | En el script | Por qué / qué aparece |
|---|---|---|---|
| **CREATE** | `POST /api/mongo/reportes`; `insertOne`; `_id` máx+1; `origen='APP'`; `sincronizado=false`; `observaciones` opcional; `consumo` `0`, `detalle=[]`. Botón *+ Nuevo documento*. | `insertOne(documentos[0])`; `insertMany(documentos.slice(1))`. | Documento con `_id`, `gato`, `periodo`, `consumo`, `estado_salud`, `detalle`, `generado_en`, `sincronizado`. `_id` manual no choca si no existe. Clave `gato+periodo` única. Validador rechaza forma inválida. |
| **READ** | `GET /mongo/reportes?q=&estado=`; `find`; `$regex` `gato.nombre`; `estado_salud`; `sort _id`; `limit`; `GET /mongo/reportes`; doc detail. | `find`, `findOne`, `$elemMatch`, `$or`, `$gte`, `$in`, `notación punto`, `sort`, `$match`, `projection`. | *Filtrar* por nombre/estado; tabla `_id`, `gato`, `periodo`, `porciones`, `gasto`, `salud`, `sincronizado`, `origen`. Agregados abajo. |
| **UPDATE** | `PATCH /mongo/reportes/:id`; `updateOne({_id},{$set:...})`; `estado_salud`, `observaciones`, `sincronizado`; `_id` no se modifica. Botón *Editar*. | `updateOne`, `updateMany`, `$set`, `$inc`, `$unset`, `$rename`, `$push`, etc. según script. | `modifiedCount`, `matchedCount`; `observaciones` extra; rechazo `121`, `11000`; no se pierde `_id`. Si sync regenera `_id`, `replaceOne` reescribe doc pero no cambia `_id`. |
| **DELETE** | `DELETE /mongo/reportes/:id`; `deleteOne({_id})`. Botón *Eliminar*. | `deleteOne`, `deleteMany`. | `deletedCount`, confirmación; `_id` no reaparece hasta re-sync. |
| **Agregación** | `GET /mongo/agregaciones`. | `aggregate`. | **Por estado** `$group _id=estado_salud`, `documentos`, `gasto`, `porciones`, `$sort`; **Top gatos** `$sort total_gastado`, `$limit`, `$project`, `nombre`, `raza`, `gasto`; **Por alimento** `$unwind detalle_alimentaciones`, `$group _id=alimento`, `porciones`, `gasto`, `$sort`; **Resumen** `documentos`, `gastoTotal`, `porciones`, `promedio`. Script además *por raza*, *top alimentos*, `$round`. |
| **Validación** | `fail` `121`→400, `11000`→409, `dbError`; app valida `estado`; `_id` `Int32`. | `try/catch`, `Document failed validation`, `Document failed validation`, `Duplicate key`. | `$jsonSchema`; `uq_gato_periodo`; `estado_salud=DESCONOCIDO`; `_id` duplicado; `periodo` fechas; `cantidad=0`; etc. |
| **Sync extra** | `GET /api/sync`, `POST /api/sync`. | Playground recibe doc exportado. | `mongoStatus`; `PENDIENTE` no bloquea; `ERROR` `mensaje_error`; `ENVIADO`; reintento; `replaceOne` + `upsert`; `_id` Int32. |

**Otra colección `gatos` (EP3)** — no se confundir con `reportes_consumo`. `gatos` tiene ficha del gato validada; **no se sincroniza borrando/reescribiendo**; `reportes_consumo` embebe snapshot `gato` en el reporte. La app no borra `gatos`. **Otra `aud_gatoteca`/`aud_reporte`** son Oracle. **NoSQL `reportes_consumo`, no `reportes`**.

### Bloque F — Pruebas + cierre (8:00–9:30)

**[APP + CÓDIGO + DB]**

- `node --check`; `anexos/pruebas_ef.sql` 18 bloques P1–P18; `anexos/pruebas.sql` EP2; todo objeto `VALID`; reinstalación con `NLS_LANG=AMERICAN_AMERICA.AL32UTF8`; `Ñaña` no `Ã‘aÃ±a`; datos restaurados.
- **Pruebas P1–P18** a `docs/Informe_EF.md §10`, incluyendo `ZERO_DIVIDE`, `NO_DATA_FOUND`, `TOO_MANY_ROWS`, `DUP_VAL_ON_INDEX`, `e_reporte_duplicado`, `e_sin_consumo`, `e_sin_gatos`, `e_periodo_invalido`, `ORA-20011/12`, `ORA-20013`, `ORA-20014`, `ORA-20030`, `ORA-20032`, `trg_*`.
- **Verificación app** `docs/Informe_EF.md §10.4`, screenshots `docs/capturas`. 12 reportes `_id`1–12; `total_porciones`, `total_gastado`, `num_alimentaciones`, `promedio`; `detalle_alimentaciones`; `SIN_DATOS` `[]`; `CRONICO`, `EN_TRATAMIENTO`.
- **Conclusiones; dificultades; referencias.** Dificultades reales ya resueltas: mojibake `NLS_LANG`; `JSON_QUERY` para no escapar arreglo; `NVL(JSON_ARRAYAGG...,JSON_ARRAY())`; `DUP_VAL_ON_INDEX`; `SUBSTR(SQLERRM)` `ORA-00984`; `SQL%ROWCOUNT`; `CURRVAL` misma sesión; `Int32`/`Double`; `_id` int; validator; `replaceOne` vs `insertOne`; trigger mutating table; `SYSDATE` fechas; `NLS`.
- **Cierre:** “Oracle calcula y valida; MongoDB publica y consulta; la app Full Stack orquesta; `RECORD/VARRAY/cursores/loops/excepciones/funciones/procedimientos/paquetes/triggers`, `$jsonSchema`, CRUD + agregaciones, cola idempotente `sp_encolar_reporte`, `_id=id_reporte`, `replaceOne`, `sp_marcar_sincronizado`; trigger fila vs sentencia; bloqueo + auditoría.”

### Cuadro resumen por integrante — qué archivo abrir y qué decir

**Equipo de 3; grupo total 10:00; defensa individual.** Cada integrante puede responder cualquier parte; rotar **[APP] ↔ [CÓDIGO]** dentro del bloque. **Reparto sugerido sin contar reserva:** Integrante 1 app + acceso + integración; Integrante 2 Oracle PL/SQL + triggers; Integrante 3 MongoDB + pruebas + arquitectura. **Tiempo por integrante en los 9:30 minutos útiles:** `3:10` aprox.; mantener la agenda `A–F` como reparto temático si el tiempo no obliga a rotar por persona.

| Archivo abrir | Qué objeto señalar | Qué decir (app + por qué + resultado) |
|---|---|---|
| `app/public/index.html` | `#view`, `#db-trace`, `#modal-root`, `#toast-root`, nav `data-view`, `seguridad`, `mongo`, `reportes`. | SPA servida por Express; 8 vistas; `DB_TRACE` muestra objeto de BD; app usage + VS Code alternado. |
| `app/public/app.js` | `api()`, `showView`, `renderDashboard`, `renderPrestamos`, `renderAlimentacion`, `renderGatos`, `renderReportes`, `renderMongo`, `renderAuditoria`, `renderSeguridad`, `renderVarrayResult`, `renderSecurityResult`, `openModal`, `toast`. | Qué pantalla dispara qué endpoint; renderiza resultado; no reimplementa reglas; errores `ORA-200xx`. |
| `app/public/styles.css` | `.db-trace`, `.stat`, `.card`, `.table`, `.modal`, responsive. | No relevante para objetos DB; apoyo visual. |
| `app/server.js` | `app.use('/api',api)`, `app.use(express.static(...))`, `PORT`, JSON error handler, SPA fallback. | Backend + frontend un solo monolito; `npm start`. |
| `app/src/api.js` | `POST /api/auth/login`, `POST /api/auth/desbloquear`, `GET /api/auth/usuarios`, `GET /api/auth/auditoria`, `GET /api/gatos/varray/:raza`, `GET /api/gatos/buscar/:nombre`, `GET /api/promedio-seguro`, `GET /api/gatos/:id/perfil`, `POST /api/gatos/:id/estado`, `POST /api/prestamos`, `POST /api/prestamos/:id/devolucion`, `POST /api/multas/:id/pagar`, `POST /api/multas/masivo`, `POST /api/alimentaciones`, `POST /api/reportes/generar`, `GET /api/reportes/:id/payload`, `POST /api/reportes/:id/encolar`, `POST /api/sync`, `GET/POST/PATCH/DELETE /api/mongo...`, `GET /api/mongo/gatos`, `GET /api/mongo/agregaciones`, `GET /api/auditoria`. | Cada route invoca objeto Oracle/Mongo exacto; `call`, `transaction`, `callWithOutput`, `callReturning`, `fail`, `loginFail`. |
| `app/src/oracle.js` | `getPool`, `all`, `one`, `call`, `transaction`, `callReturning`, `callWithOutput`, `dbError`, `oracledb`. | `GatoTecaDeveloper`, `XEPDB1`, `BEGIN pkg...END;`, commit/rollback; errores `errorNum`. |
| `app/src/mongo.js` | `MongoClient`, `getDb`, `getReportes`, `ensureSchema`, `reporteSchema`, `uq_gato_periodo`, `mongoStatus`, `mongoError`, `Int32`, `Double`. | `$jsonSchema`, validation strict, `gatos`, `reportes_consumo`, CRUD + agregación, `MONGODB_URI`. |
| `database/01_gatoteca_init.sql` | `GATO`, `RAZA`, `ALIMENTACION`, `ALIMENTO`, `PRESTAMO`, `EJEMPLAR`, `MULTA`, `SOCIO`, `EMPLEADO`, `LIBRO`, `AUD_GATOTECA`, `seq_*`, seeds. | Oracle relacional EP2 reutilizado; `NLS_LANG`. |
| `database/02_objetos_apoyo.sql` | secuencias/auditoría re-ejecutables, `seq_prestamo`, `seq_multa`, `seq_alimentacion`, `aud_gatoteca`. | Precondiciones EP2, sin romper. |
| `database/03_ef_esquema.sql` | `gato.estado_biblioteca`, `SALUD_GATO`, `PATOLOGIA_GATO`, `REPORTE_GATO`, `SINCRONIZACION_NOSQL`, `AUD_REPORTE`, `seq_reporte_gato`, `seq_sincronizacion`, `uq_reporte_periodo`. | Modelo EF; payload; cola; trigger audit. |
| `database/04_ef_acceso.sql` | `EF_USUARIOS_SISTEMA`, `EF_USUARIOS_AUDITORIA`, `SEQ_EF_USUARIOS`, SHA-256 `password_hash`, checks, seeds. | Login + bloqueo; 3 intentos; `admin_gatoteca`, `bibliotecario`; no `.env`. |
| `packages/pkg_gatoteca.sql` | `sp_registrar_prestamo`, `sp_devolucion_ejemplar`, `sp_registrar_alimentacion`, `fn_calcular_multa`, `fn_total_gatos_activos`, `sp_generar_multas_masivo`, `registrar_multa`, `fn_dias_atraso`, `fn_total_alimentacion`, `c_*`. | Reutilizar procedimientos/funciones con/sin parámetros; `$500`; `1..5`; `7 días`. |
| `packages/pkg_reportes_gatoteca.sql` | `t_gato_rec`, `t_gatos_varray`, `c_gatos`, `c_consumo`, `e_*`, `fn_gatos_por_raza`, `fn_gato_por_nombre`, `fn_promedio_seguro`, `fn_promedio`, `fn_estado_salud`, `fn_json_perfil_gato`, `sp_generar_reporte_consumo`, `sp_encolar_reporte`, `sp_marcar_sincronizado`. | RECORD + VARRAY + cursores + nested loops + excepciones; JSON; outbox; `replaceOne`. |
| `packages/pkg_ef_seguridad.sql` | `t_usuario_rec`, `fn_usuario_rec_vacio`, `fn_crear_usuario_rec`, `fn_construir_usuario_rec`, `fn_hash_sha256`, `pr_registrar_intento_fallido`, `pr_auditar_autonomo`, `sp_ef_autenticar_usuario`, `sp_ef_desbloquear_usuario`. | Constructor público + privado; login; `SHA256`; `ORA-20040/41/42/43`; `PRAGMA AUTONOMOUS_TRANSACTION`. |
| `triggers/tgr_gatoteca.sql` | `trg_prestamo_bir`, `trg_prestamo_estado_ejemplar`, `trg_multa_aud_stmt`. | `BEFORE INSERT`, `AFTER`, `FOR EACH ROW`, sentencia; `ORA-20030`, `PRESTADO/DISPONIBLE`, audit. |
| `triggers/trg_ef_gatoteca.sql` | `trg_ef_reporte_fila`, `trg_ef_alimentacion_sentencia`. | `reporte_gato` FILA; `alimentacion` SENTENCIA; `INSERT/UPDATE/DELETE`; `aud_reporte`. |
| `triggers/trg_ef_acceso.sql` | **`trg_ef_bloqueo_usuario`** `BEFORE UPDATE OF intentos_fallidos`, `FOR EACH ROW`. | `:NEW.intentos_fallidos >=3`; `BLOQUEADA`; `fecha_bloqueo`; `CUENTA_BLOQUEADA`; no `ORA-04091`. |
| `functions/fn_ef_ingreso_gato.sql` | `fn_ef_ingreso_gato`. | Gasto `cantidad*precio`, `p_dias`, `SYSDATE`, `0`, `ORA-20015`. |
| `procedures/sp_ef_actualizar_estado_gato.sql` | `sp_ef_actualizar_estado_gato`. | `ACTIVO/ADOPTADO/FALLECIDO`; `ORA-20011`, `ORA-20012`. |
| `scripts/01_primer_insert.mongodb.js` | `gatos`, `$jsonSchema`, `validationLevel`, `validationAction`, `insertOne`. | EP3 no se rompe. |
| `scripts/02_gatoteca_crud_completo.mongodb.js` | CRUD + agregaciones `gatos`. | EP3 intacto. |
| `scripts/03_ef_reportes_crud.mongodb.js` | `reportes_consumo`, `$jsonSchema`, `uq_gato_periodo`, `insertOne`, `insertMany`, `find`, `aggregate`, `updateOne`, `updateMany`, `deleteOne`, `deleteMany`, `$elemMatch`, `$unwind`, `$group`. | EF Mongo; no romper `gatos`. |
| `anexos/pruebas_ef.sql` | **P1–P24**, P19b. | Pruebas verificadas + limpieza + restauración. |
| `anexos/pruebas.sql` | EP2. | Regresiones `pkg_gatoteca`. |
| `docs/Informe_EF.md` | §1–§16, **a–p**, `IE1.1.1`, `IE1.2.1`, `IE1.3.1`, `IE2.1.1`, `IE2.1.2`, `IE2.2.1`, `IE2.3.1`, `IE3.2.1`, `IE3.3.1`, `IE1.4.1`, `IE2.4.1`, `IE3.1.1`. | Los **12** indicadores oficiales + informe. |
| `docs/Presentacion_EF.md` | Láminas, checklist **a–h**, Lámina 10b, agenda. | Presentación. |
| `docs/capturas/*.png` | `01_...`, `09_bloqueo_3_intentos`. | Evidencia. |

### Cierre 9:30–10:00 — minuto reserva

Si sobra tiempo, mostrar uno: `GET /api/reportes/1/payload`, `GET /api/gatos/1/perfil`, `aud_reporte`, `sincronizacion_nosql`, `ORA-20030`, `ORA-20013`, `ORA-20014`, `ORA-20004`, `ORA-20012`, `uq_gato_periodo`, `Ñaña`. Si no, responder preguntas. **No iniciar nada que no pueda terminar.**

---

## 2. Secuencia mínima garantizada (si el tiempo se corta)

1. **[APP]** *Tablero* → KPIs + sync + auditoría. **[CÓDIGO]** `app/src/api.js` `/dashboard`, `app/public/app.js renderDashboard`.
2. **[APP]** *Préstamos* crear + devolver; intentar ejemplar ocupado `ORA-20013`. **[CÓDIGO]** `pkg_gatoteca.sp_registrar_prestamo`, `sp_devolucion_ejemplar`, `trg_prestamo_bir`, `trg_prestamo_estado_ejemplar`, `trg_multa_aud_stmt`, `fn_calcular_multa`. *Auditoría*.
3. **[APP]** *Alimentación* registrar 1–5. **[CÓDIGO]** `sp_registrar_alimentacion`, `fn_total_alimentacion`, `trg_ef_alimentacion_sentencia`. *Auditoría*.
4. **[APP]** *Gatos* `Mestizo`→9 VARRAY, Nana `RECORD`, Perfil JSON, `fn_ef_ingreso_gato`, `sp_ef_actualizar_estado_gato`. **[CÓDIGO]** `pkg_reportes_gatoteca`, `fn_ef_ingreso_gato`, `sp_ef_actualizar_estado_gato`. Restaurar `ACTIVO`.
5. **[APP]** *Reportes* periodo `2026-11-11..2026-12-11`, encolar; `POST /api/reportes/generar`. **[CÓDIGO]** `sp_generar_reporte_consumo`, `c_gatos`, `c_consumo`, `t_gato_rec`, `t_gatos_varray`, `e_*`, `fn_promedio`, `payload_json`, `sp_encolar_reporte`, `trg_ef_reporte_fila`. Payload JSON. *(Opcional `GET /api/promedio-seguro`.)*
6. **[APP]** *MongoDB* sync `POST /api/sync`. **[CÓDIGO]** `app/src/api.js payloadToDocument`, `replaceOne`, `sp_marcar_sincronizado`, `app/src/mongo.js`. **[APP]** CRUD create/read/update/delete + agregaciones + `$jsonSchema`. **[CÓDIGO]** `insertOne`, `find`, `updateOne`, `deleteOne`, `aggregate`. `scripts/03_ef_reportes_crud.mongodb.js`.
7. **[APP]** *Auditoría* `aud_gatoteca` + `aud_reporte`, `FILA` + `SENTENCIA`. Conclusiones.

---

## 3. Preguntas probables y respuestas por objeto

### App / arquitectura

1. **¿Dónde está el frontend?** `app/public/index.html`, `app/public/app.js`, `app/public/styles.css`; vanilla JS; SPA; `fetch('/api')`; modales/toasts; **8 vistas** incluida **Acceso / Seguridad**; no framework. **¿Qué vista muestra qué?** ver mapa Bloque A + `DB_TRACE`.
2. **¿Dónde está el backend?** `app/server.js`, `app/src/api.js`, `app/src/oracle.js`, `app/src/mongo.js`. Express `/api`. **¿Monolito o microservicios?** Monolito. **¿Qué tecnologías?** Node + Express + `oracledb` + `mongodb`; Oracle + MongoDB. **¿Build?** no; `npm install`, `npm start`. **¿Puerto?** 3000. **¿Cómo se conecta Oracle?** pool `oracledb`, `ORACLE_*`, thin. **¿Mongo?** `MONGODB_URI`, `MONGODB_DB`, `gatoteca_db`, `reportes_consumo`, `gatos`. **¿Qué endpoints?** lista §11.3 Informe.
3. **¿Qué es `call`, `callReturning`, `callWithOutput`, `transaction`?** `call` PL/SQL con commit; `callReturning` `CURRVAL` en misma sesión; `callWithOutput` lee `DBMS_OUTPUT` (VARRAY); `transaction` rollback. **¿Cómo se capturan errores ORA?** `fail`, `dbError`, `err.errorNum`, `ORA-200xx`, toast; no se muestra `SQLERRM` sensible.
4. **¿Qué protege `validation`, `safe`, `esc`, `money`, `num`, `badge`, `soloFecha`, `fechaHora`, `emptyRow`, `openModal`, `navigate`?** (responder si preguntan detalle de código del frontend). HTML escaping, formatos, navegación, modales.

### Paquete `pkg_reportes_gatoteca`

**Objetos y disparadores:**

| Objeto | Qué lo invoca/dispara | Por qué | Dónde aparece |
|---|---|---|---|
| `t_gato_rec` | `SELECT INTO`, `c_gatos`, `v_arr`, `fn_gato_por_nombre` | Fila completa reusable | *Gatos→Buscar*; VARRAY items |
| `t_gatos_varray` | `fn_gatos_por_raza`; acumular `v_procesados`; `v_arr` | Lista acotada en memoria PL/SQL; pasar conjuntos | *Gatos→Ejecutar VARRAY* table + `total`; reporte `v_procesados` |
| `c_gatos(p_id_raza,p_estado)` | `FOR r_gato IN c_gatos(...'ACTIVO')` | Filtrar en Oracle, solo gatos relevantes; parámetros | reportes + VARRAY |
| `c_consumo(p_id_gato,p_inicio,p_fin)` | inner `FOR r_consumo IN c_consumo(r_gato.id_gato,v_inicio,v_fin)` | alimentaciones por gato/periodo; embeber detalle + totales | `reporte_gato`, payload `detalle`, `total_*` |
| `e_sin_gatos` | ningún `r_gato`, `v_arr.COUNT=0`, `SQL%ROWCOUNT` etc. | error vs `e_sin_consumo`; `ORA-20003` | app error; P8 |
| `e_sin_consumo` | inner sin rows; `v_num_alimentaciones=0` | no perder gato en BD; mensaje; `WHEN e_sin_consumo`; continuar siguiente; no `INSERT`; no `ORA-20001`; si ninguno `e_sin_gatos` | `Sin consumo en el periodo`; P8 |
| `e_periodo_invalido` | `p_fecha_fin < p_fecha_inicio` | datos de entrada; `ORA-20004`; no consulta | app *Reportes*; P7 |
| `e_reporte_duplicado` | `DUP_VAL_ON_INDEX`; clave única `id_gato+periodo`; `PRAGMA EXCEPTION_INIT(-20002)` | repetir periodo no duplica; `UPDATE`; app `Reportes` mensaje `encolar`; P6 | `REPORTE_GATO` update; `AUD_REPORTE UPDATE`; Mongo `replaceOne` |
| `fn_gatos_por_raza` | app `GET /gatos/varray/:raza`; `DBMS_OUTPUT`; interno `e_sin_gatos` returns empty | lista completa por raza; `UPPER(raza)`; no `ORDER BY` no; `LIMIT` no; cursor param | tabla VARRAY; `total=9` Mestizo |
| `fn_gato_por_nombre` | app `GET /gatos/buscar/:nombre`; `UPPER(nombre)`; `SELECT ... INTO`; `NO_DATA_FOUND`,`TOO_MANY_ROWS` | recuperar RECORD; no `LIKE`; error ORA-20013/20014 | tabla RECORD; errores toast; P9/P10 |
| `fn_promedio` **privada** | `v_total_gastado / v_num_alimentaciones`, `sp_generar...`; `WHEN ZERO_DIVIDE THEN RETURN 0` | promedio sin dividir por cero | `promedio_por_visita`; `0` |
| `fn_promedio_seguro` **pública** | app `GET /api/promedio-seguro?total&cantidad`, P3; `RETURN fn_promedio(...)` | wrapper accesible; captura `ZERO_DIVIDE` vía `fn_promedio`; `cantidad=0`→`0`. | *Gatos→Promedio seguro*; `promedio=0` |
| `fn_json_perfil_gato` | app `GET /gatos/:id/perfil` | JSON para integrar/consultar; salud+patologías; `SYSDATE` etc. | modal `Perfil JSON`; P4/P18-style |
| `sp_generar_reporte_consumo` | app `POST /api/reportes/generar`; `TO_DATE(:inicio,'YYYY-MM-DD')`; `p_id_raza`; `p_fecha_inicio`,`p_fecha_fin` | motor principal EF; cálculo en Oracle; transaccional; idempotente; payload para Mongo | `reporte_gato`, `payload_json`, `reporte` app, `sync`, `auditoria` |
| `sp_encolar_reporte` | app after `sp_generar...` if `encolar`; app `POST /reportes/:id/encolar`; p_operacion default `INSERT`, `p_id_reporte` | outbox; no requerir Mongo en Oracle; no duplicar `PENDIENTE`; validar operación | `sincronizacion_nosql`, *MongoDB sync*, `sync_pendientes` |
| `sp_marcar_sincronizado` | `POST /api/sync` success/failure; `p_id_sync`, `p_estado`, `p_error`, `mensaje_error`, `fecha_envio` | confirmar carga; reintentar; `ENVIADO`/`ERROR`; `ORA-20009/20010` | `sincronizacion_nosql`, `GET /sync`, *MongoDB*, `sync_pendientes` |

**Tipos / SQL Oracle adicionales:** `VARCHAR2`, `NUMBER`, `DATE`, `CLOB`, `TO_CHAR`, `TO_DATE`, `TRUNC`, `SYSDATE`, `ROUND`, `NVL`, `COALESCE`, `GREATEST`, `LEAST`, `UPPER`, `LOWER`, `TRIM`, `SUBSTR`, `INSTR`, `REPLACE`, `CASE`, `DECODE`, `JOIN`, `LEFT JOIN`, `UNION ALL`, `EXISTS`, `IN`, `ANY`, `ALL`, `BETWEEN`, `LIKE`, `RLIKE`, `REGEXP`, `ROWNUM`, `FETCH FIRST`, `ORDER BY`, `GROUP BY`, `HAVING`, `PARTITION`, `CONNECT BY`, `WITH`, `DUAL`, `USER`, `SYS_CONTEXT`, `SQLCODE`, `SQLERRM`, `RAISE`, `RAISE_APPLICATION_ERROR`, `PRAGMA EXCEPTION_INIT`, `DBMS_OUTPUT`, `DBMS_LOB`, `UTL_FILE`, `APEX`, `INSERT`, `UPDATE`, `DELETE`, `MERGE`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`, `LOCK`, `FOR UPDATE`, `SELECT FOR UPDATE`, `BULK COLLECT`, `FORALL`, `CURSOR` (instrucción), `OPEN`, `FETCH`, `CLOSE`, `REF CURSOR`, `SYS_REFCURSOR`, `%TYPE`, `%ROWTYPE`, `IN`, `OUT`, `IN OUT`, `DEFAULT`, `PACKAGE`, `PACKAGE BODY`, `PROCEDURE`, `FUNCTION`, `TRIGGER`, `VIEW`, `INDEX`, `SEQUENCE`, `CONSTRAINT`, `PRIMARY KEY`, `FOREIGN KEY`, `CHECK`, `UNIQUE`, `NOT NULL`, `REFERENCES`, `ON DELETE CASCADE`, `ON DELETE SET NULL`. Responder solo si el instructor pregunta; no diluir los objetos reales.

### Paquete `pkg_gatoteca`

| Objeto | Disparo | Por qué | Salida |
|---|---|---|---|
| `sp_registrar_prestamo(p_id_socio,p_id_ejemplar,p_id_empleado)` | app `POST /prestamos`; `seq_prestamo.NEXTVAL`. | `PRESTAMO`, 7 días, validaciones; trigger protege disponible. | `PRESTAMO`, `EJEMPLAR=PRESTADO`, `AUD`, app. |
| `sp_devolucion_ejemplar(p_id_prestamo)` | app `POST /prestamos/:id/devolucion`. | `fecha_real`, multa `500/día`, `registrar_multa`. | `EJEMPLAR=DISPONIBLE`, `MULTA`, `AUD`. |
| `registrar_multa(p_id_prestamo,p_monto)` | `sp_devolucion_ejemplar`, `sp_generar_multas_masivo`. | `multa UNIQUE id_prestamo`; `pagada='N'`; update si `N`. | `MULTA`. |
| `fn_calcular_multa(p_id_prestamo)` | `sp_devolucion_ejemplar`; app `multas_pendientes` no; `pagada`. | `GREATEST(0,fn_dias_atraso(...)) * 500`. | monto. |
| `fn_total_alimentacion(p_id_alimentacion)` | `sp_registrar_alimentacion`. | `cantidad * precio` de `alimento`. | `subtotal`. |
| `sp_registrar_alimentacion(...)` | app `POST /alimentaciones`. | porciones 1–5; existencia; insert. | `ALIMENTACION`, `aud_reporte`. |
| `fn_ef_ingreso_gato` standalone | app `fn_ef_ingreso_gato(id,30)`, tablero. | separar función standalone; gasto por gato/período. | KPI. |

### Triggers — qué dispara, por qué, dónde aparece

| Trigger | Evento | Qué verifica/inserta | Por qué | Dónde |
|---|---|---|---|---|
| `trg_ef_reporte_fila` | `AFTER INSERT OR UPDATE OR DELETE ON reporte_gato FOR EACH ROW` | `INSERTING`,`UPDATING`,`ELSE`; `:NEW`,`:OLD`; `aud_reporte` | auditoría granular; no puede olvidar evento; captura id | *Auditoría* `FILA`; `REPORTE_GATO`; `trg_ef_reporte_fila`. |
| `trg_ef_alimentacion_sentencia` | `AFTER INSERT OR UPDATE OR DELETE ON alimentacion` | `aud_reporte` `nivel=SENTENCIA`; `id_reporte NULL` | comparar granularidad; eficiencia; 1 por sentencia | *Alimentación*; *Auditoría* `SENTENCIA`. |
| `trg_prestamo_bir` | `BEFORE INSERT ON prestamo FOR EACH ROW` | `ejemplar.estado='DISPONIBLE'`; `ORA-20030`; `ORA-20032`; app `ORA-20013` vía procedimiento | bloquear inconsistencia; no confiar frontend | *Préstamos*; error toast; no `PRESTAMO`. |
| `trg_prestamo_estado_ejemplar` | `AFTER INSERT OR UPDATE OF fecha_devolucion_real ON prestamo FOR EACH ROW` | `PRESTADO`,`DISPONIBLE` | sincronizar disponibilidad transaccional | *Préstamos*; `ejemplares disponibles`. |
| `trg_multa_aud_stmt` | `AFTER INSERT OR UPDATE OR DELETE ON multa` | `aud_gatoteca` `MULTA` | auditar sentencia sin inflar | *Préstamos pagar*; *Auditoría*. |
| `trg_multa_aud_stmt` vs `trg_ef_alimentacion_sentencia` | `MULTA` vs `ALIMENTACION`; `aud_gatoteca` vs `aud_reporte`. | distinguir. | *Auditoría*. |

### MongoDB `$jsonSchema`, claves, CRUD, agregaciones, sincronización

1. **¿Por qué MongoDB además de Oracle?** Documento por gato/periodo con subdocumentos + arreglo embebido; consulta/agregación; no perder Oracle transaccional. **¿Qué hace MongoDB con reglas complejas?** no recalcular PL/SQL; `$jsonSchema` valida forma, no semántica Oracle. 
2. **¿Qué valida `$jsonSchema` y qué no?** required/types/enums/min; no clave única (índice); no que `gato.id_gato` exista Oracle; no `periodo.inicio <= fin`; no recalcular `subtotal`. 
3. **¿Qué hace `uq_gato_periodo`?** unique `gato.id_gato + periodo.inicio + periodo.fin`; no `_id`; no `gato.nombre`; error `11000`. 
4. **¿`_id` vs `id_reporte`?** `_id` Mongo = `id_reporte` Oracle `Int32`; no usar ObjectId; app `_id` máx+1 para manual; `origen=APP`. 
5. **¿`insertOne` vs `replaceOne`?** sync `replaceOne` + `upsert`, no `insertOne`, evita `11000` y recalcular; no duplicar. Requisito "CRUD real" no exige usar `insertOne` en sync. Create app `insertOne`. 
6. **¿Por qué `Int32`,`Double`,`Date`, `Decimal128`, `Long`, `ObjectId`, `Binary`, `Timestamp`, `Regex`, `Code`, `MinKey`, `MaxKey`, `UUID`, `BSON`?** app usa `Int32`,`Double`,`Date`; validator `int`,`number`,`date`,`string`,`bool`,`array`,`object`,`enum`. 
7. **¿Qué agregación está verificada?** ver Bloque E. **¿`$elemMatch` verificado?** script P; ejemplo `detalle_alimentaciones` `alimento="Royal Canin"` + `cantidad` `$gte`; app no expone filtro `$elemMatch`, pero `GET /mongo` + script sí. **¿`$or`, `$and`, `$nor`, `$not`, `$in`, `$nin`, `$exists`, `$type`, `$size`, `$all`, `$elemMatch`, `$slice`, `$`, `$positional`, `$set`, `$unset`, `$inc`, `$mul`, `$rename`, `$min`, `$max`, `$currentDate`, `$push`, `$pop`, `$pull`, `$addToSet`, `$sort`, `$each`, `$position`, `$bit`, `$fields`, `$projection`, `$stage`, `$match`, `$group`, `$project`, `$sort`, `$limit`, `$skip`, `$unwind`, `$lookup`, `$graphLookup`, `$facet`, `$bucket`, `$sample`, `$count`, `$sum`, `$avg`, `$min`, `$max`, `$first`, `$last`, `$push`, `$addToSet`, `$stdDev`, `$cond`, `$ifNull`, `$switch`, `$let`, `$map`, `$filter`, `$reduce`, `$mergeObjects`, `$replaceRoot`, `$unionWith`, `$out`, `$merge`, `$changeStream`?** No inventar: responder solo los verificados; `$lookup` no se usa porque el documento embebe `gato`. 
8. **¿Qué es `validationLevel: strict`, `validationAction: error`, `bypassDocumentValidation`?** strict valida todos; error rechaza; no bypass. 
9. **¿Qué es `readConcern`, `writeConcern`, `journal`, `replicaSet`, `sharding`, `transactions`, `session`, `retryWrites`, `tls`, `srv`, `Atlas`, `mongod`, `mongos`, `mongosh`, `compass`, `VS Code Playground`?** MongoDB Atlas `mongodb+srv`, `MONGODB_URI`, cluster; no mostrar password. App usa driver; no `mongosh` instalado; Playground opcional. 
10. **¿Cómo no leak secrets?** `.env` no commit; `.env.example`; screenshots no conexión; logs no `MONGODB_URI`; error messages sanitizados; prints sin contraseña. 

### Individual / todo el proyecto

Cada integrante debe poder responder, sin apuntar al compañero:

- Requisitos Full Stack + MongoDB CRUD + objetos visibles + defensa individual + 10 min + grupo de 3 + rúbrica **a** portada, **b** problema, **c** objetivos, **d** alcance/arquitectura, **e** modelo relacional, **f** modelo documental, **g** tipos, **h** cursores, **i** excepciones, **j** standalone, **k** paquete, **l** triggers, **m** integración, **n** CRUD, **o** pruebas, **p** conclusiones; presentación **a–h**; informe **a–p**. 
- Cómo reinstalar (`NLS_LANG`, orden SQL, `.env`, `npm`, `npm start`); cómo depurar `GET /api/health`, `GET /api/bootstrap`, `dbError`, `mongoStatus`, logs `gatoteca_server.log`, `node --check`, `USER_ERRORS`, `USER_TAB_COLUMNS`, `USER_OBJECTS`, `V$SESSION`, `DBMS_OUTPUT`, `aud_*`. 
- Estado actual DB (12 `ACTIVO`, 12 reportes `_id`1–12, cola `ENVIADO`, periodo `2026-11-11..2026-12-11`, valores `Nana 4/4900/3/SANO`, `Ñaña`, `Mestizo→9`, `SIN_DATOS`, `CRONICO`, `EN_TRATAMIENTO`, `total_porciones`, `total_gastado`, `num_alimentaciones`, `promedio`, `detalle`, `generado_en`, `sincronizado`, `origen`). 
- Qué no se hizo y por qué: no Change Streams; no autenticación/web de producción; no despliegue; no histórico; no microservicios; no reescribir `pkg_gatoteca.fn_total_gatos_activos`; no tocar `main`; `.vscode` no commit. *Sí se hizo login Oracle + trigger `trg_ef_bloqueo_usuario` + desbloqueo + auditoría + demo app + pruebas + capturas.*

---

## 4. Frases cortas para responder rápido

- “La app no calcula el reporte en JavaScript; solo recoge parámetros y muestra lo que Oracle devuelve.”
- “`RECORD` = una fila; `VARRAY` = lista acotada; `c_gatos` recorre gatos; `c_consumo` recorre sus alimentaciones; totales se acumulan en PL/SQL.”
- “Una excepción de usuario se `RAISE_APPLICATION_ERROR(-200xx,mensaje)` y la app la recibe como `ORA-200xx`; `e_reporte_duplicado` convierte `DUP_VAL_ON_INDEX` en `UPDATE`.”
- “Sin consumo no borra el gato; no inserta reporte para ese gato; otros gatos siguen; si ninguno tiene consumo `ORA-20003`; sin salud `SIN_DATOS`.”
- “`trg_prestamo_bir` bloquea antes de insertar; `trg_prestamo_estado_ejemplar` actualiza después; el trigger corre en la base, no en la app.”
- “`trg_ef_reporte_fila` corre por `REPORTE_GATO`; `trg_ef_alimentacion_sentencia` corre por sentencia en `ALIMENTACION`.”
- “`payload_json` sale de `JSON_OBJECT` + `JSON_ARRAYAGG`; `_id` es `id_reporte`.”
- “`sp_encolar_reporte` escribe `PENDIENTE`; `POST /api/sync` `replaceOne` + `upsert`; `sp_marcar_sincronizado` `ENVIADO` o `ERROR`.”
- “MongoDB valida `$jsonSchema`; `uq_gato_periodo` valida duplicados; `_id` no se modifica; `observaciones` es extra permitido.”
- “CRUD real: `insertOne`, `find`, `updateOne`, `deleteOne`; `insertMany`, `updateMany`, `deleteMany`; agregaciones verificadas.”

---

## 5. Checklist previo a la defensa (por integrante)

**Técnico** `npm start`; `.env`; Oracle objetos `VALID`; `USER_ERRORS` proyecto limpio; `ORA-04091` no; NLS; Mongo `MONGODB_URI`; screenshots; periodo; gato; ejemplar disponible; ejemplar prestado para bloqueo; alimento; socio; empleado; estado restaurado `ACTIVO`; **`admin_gatoteca` + `bibliotecario` `ACTIVA`, `intentos=0`, `fecha_bloqueo=NULL`, clave `clave-mala` fallida + clave correcta lista; 1/3 2/3 3/3 capturas.** No hay datos temporales `#100`, `observaciones`, `origen=APP`, `usuario_prueba_ef`; no hay `PENDIENTE` inesperado; `git diff` revisado; `.vscode` no tocar; `.env` no commit. 

**Contenido** app + código alternado; saber `app/public`, `app/src`, `packages`, `database`, `triggers`, `scripts`, `anexos`, `docs`; qué dispara cada objeto; por qué; resultado; nombres exactos; errores `ORA-*`; validación Mongo; agregaciones; triggers bloquean; `SIN_DATOS`; `Ñaña`; `Mestizo`; `Nana`. **Seguridad:** `trg_ef_bloqueo_usuario`, `sp_ef_autenticar_usuario`, `sp_ef_desbloquear_usuario`, `PRAGMA AUTONOMOUS_TRANSACTION`, `RAISE_APPLICATION_ERROR`, `NO_DATA_FOUND`, `ORA-20040/41/42/43`, `CUENTA_BLOQUEADA`, `LOGIN_*`, `3/3`, demo creds. 

**Tiempo** 10:00 máximo; 0:00–1:00; 1:00–2:00 login + trigger; 2:00–3:00 VARRAY/RECORD/cursores/excepciones; 3:00–5:00 PL/SQL + triggers; 5:00–8:00 Mongo + sync + CRUD + agregaciones; 8:00–9:30 pruebas + conclusiones; 9:30–10:00 reserva; cortar pasos opcionales. 

**Errores a evitar** inventar `sp_pagar_multa`, `trg_multa_devolucion`, `trg_estado_ejemplar`, `trg_audita_*`, `CREATE`, `INSERT` en lugar de `replaceOne`, `insertOne` en lugar de CRUD completo; confundir `gatos` con `reportes_consumo`, `aud_gatoteca` con `aud_reporte`, `fn_total_alimentacion` con `fn_ef_ingreso_gato`, `fn_total_gatos_activos` con `gatos_activos`, `ORA-20030` con `ORA-20013`; mostrar `.env`, claves, `MONGODB_URI`, `GatoTeca2026`, conexión Atlas; leer código sin explicar; pasar de 10 minutos.
