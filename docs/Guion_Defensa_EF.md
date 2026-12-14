# Guion de Defensa — Evaluación Final Transversal (máx. 10 minutos)
## GatoTeca Full Stack · Oracle PL/SQL + MongoDB · BDY1103

**Integrantes:** Aolani Caiguan · Felipe Barra · Renata Orellana · Isidora Díaz  
**Sección:** 004D · **Docente:** Carlos Orellana · **Rama:** `ef-transversal`

**Regla del instructor (transcripción):** *"Su evaluación final transversal será la integración de sus bases de datos, en una aplicación Full Stack, pueden usar cualquier tecnología que quieran, puede ser una aplicación monolitica o microservicios, se pueden usar herramientas de IA, el proyecto puede ser grupos de 4 personas; tienen que hacer un informe, una presentación y tienen 10 minutos por grupo en la sala; su exposición sera en mi sala en el notebook, pueden usar herramientas de inteligencia artificial, se evaluara la aplicación y código, uno al mismo tiempo, preguntando en donde esta esto, preguntando porqué lo hiciste así, preguntando qué trigger, etc. los objetos que crearon para cada base de datos, todos los objetos que tiene la base de datos tiene que ser utilizados por la aplicación tiene que tener un propósito: ejemplo cursor mostrar una tabla, una función que calcule, un proceso que procese, trigger que se dispare o que bloquee algo; MongoDB integrado con CRUD real; la defensa se revisa app y código; Oracle 19c/21c con SQL Developer o VS Code; cada persona defiende individualmente pero conoce todo el proyecto."*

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

## 1. Guion por bloques — **4 integrantes**, **10:00 máximo**, **app usage ↔ source code review**

**Formato obligatorio:** alternar **App `http://localhost:3000` ↔ VS Code**. No hay presentación app-only ni código-only. Cada bloque incluye qué mostrar, qué abrir, **qué dispara**, **por qué**, **resultado**, **objeto**, **archivo + línea**.  
**Reparto:** 4 integrantes; **máximo estricto 10:00 por grupo**; defensa individual; todos conocen todo. No pasar de los tiempos; el tiempo dentro de cada bloque se reparte por igual salvo ajuste interno.  
**Nomenclatura:** **[APP]** mostrar/usar; **[CÓDIGO]** VS Code; **[DB]** evidencia Oracle/MongoDB; **[DIJO]** respuesta.

---

### Integrante 1 — Contexto GatoTeca + arquitectura + Login + trigger bloqueo (0:00–2:15)

#### 0:00–0:45 [APP ↔ CÓDIGO] Contexto y arquitectura Full Stack
- **[APP 0:00–0:15]** `http://localhost:3000` *Tablero*; GatoTeca reutiliza **EP2 Oracle** + **EP3 MongoDB**; 12 `ACTIVO`; `fn_ef_ingreso_gato`, `reporte_gato`, `sincronizacion_nosql`, `reportes_consumo`, `gatos`; `DB_TRACE`. 
- **[APP + CÓDIGO 0:15–0:45]** `app/public/index.html`, `app/public/app.js`, `app/public/styles.css`, `app/server.js`, `app/src/api.js`, `app/src/oracle.js`, `app/src/mongo.js`, `app/package.json`. 
```text
SPA fetch /api → Express api.js → PKG_GATOTECA / PKG_REPORTES / PKG_EF_SEGURIDAD → Oracle
                         → MongoDB reportes_consumo + gatos
POST payload → Oracle→Mongo /api/sync → replaceOne + sp_marcar_sincronizado
```
- **[DIJO]** Monolito Node + Express; SPA sin build; no microservicios; Full Stack obligatorio; reutilización no reimplementación; `PENDIENTE→ENVIADO`, `_id`, `$jsonSchema`. 
- Contexto negocio biblioteca + café de gatos; Oracle transaccional; Mongo documental. **Registro apoyo** `docs/Informe_EF.md`, `docs/Presentacion_EF.md`. 

#### 0:45–2:15 [APP + CÓDIGO] Login + `trg_ef_bloqueo_usuario`
- **[APP]** `http://localhost:3000/#seguridad`; username `admin_gatoteca`; `clave-mala` incorrecta; intentos `1/3`, `2/3`, `3/3`, `3/3→BLOQUEADA`; resultado `ORA-20042`, `ORA-20042`, `ORA-20041`, `ORA-20041`; `ORA-20040` inexistente; `ORA-20043` vacío; `CUENTA_BLOQUEADA`, `LOGIN_FALLIDO`, `fecha_bloqueo`; `ORA-04091` **no**; no contraseña en pantalla/logs/auditoría. 
- **Cuentas demo:** `admin_gatoteca / GatoTeca2026!`; `bibliotecario / Biblioteca2026!`; clave incorrecta `clave-mala`. `renderSeguridad`. 
- **Reset** **Desbloquear cuenta (Demo)**; `POST /api/auth/desbloquear {username}`; `sp_ef_desbloquear_usuario`; `intentos_fallidos=0`, `estado_cuenta='ACTIVA'`, `fecha_bloqueo=NULL`, evento `CUENTA_DESBLOQUEADA`; luego `POST /api/auth/login` correcto `GatoTeca2026!`. 
- **[CÓDIGO]** `database/04_ef_acceso.sql`; `packages/pkg_ef_seguridad.sql`; `triggers/trg_ef_acceso.sql`. 
```sql
CREATE OR REPLACE TRIGGER trg_ef_bloqueo_usuario
BEFORE UPDATE OF intentos_fallidos ON ef_usuarios_sistema
FOR EACH ROW
BEGIN
  IF :NEW.intentos_fallidos >= 3 THEN
    :NEW.estado_cuenta := 'BLOQUEADA';
    :NEW.fecha_bloqueo := SYSDATE;
    INSERT INTO ef_usuarios_auditoria(..., evento, ...)
    VALUES (..., 'CUENTA_BLOQUEADA', ...);
  END IF;
END;
```
- **Objeto:** `trg_ef_bloqueo_usuario`. **Disparo:** `UPDATE intentos_fallidos`; `INSERTING` no aplica; trigger de fila `FOR EACH ROW`. **Procedimiento:** `sp_ef_autenticar_usuario`. 
```sql
PROCEDURE sp_ef_autenticar_usuario(p_username,p_password,p_id_usuario OUT,...);
PROCEDURE sp_ef_desbloquear_usuario(p_username);
```
- **`PRAGMA AUTONOMOUS_TRANSACTION`** `pr_registrar_intento_fallido`: `UPDATE`, `INSERT`, `COMMIT`; `pr_auditar_autonomo`; se ejecuta aunque el caller lance `RAISE_APPLICATION_ERROR`; no `ORA-04091`; no se hace `COMMIT` dentro del trigger. 
- **Por qué:** proteger invariante `intentos_fallidos >=3 ⇒ BLOQUEADA`, auditar, no confiar frontend; preservar intentos; cuenta bloqueada no permite login; no bloquea toda la app; ejemplar. 
- **Tabla** `EF_USUARIOS_SISTEMA` `id_usuario`, `username`, `password_hash` SHA-256, `rol`, `intentos_fallidos`, `estado_cuenta`, `fecha_bloqueo`, `ultimo_acceso`, `fecha_creacion`. `EF_USUARIOS_AUDITORIA`. 
- **App** `POST /api/auth/login`, `POST /api/auth/desbloquear`, `GET /api/auth/usuarios`, `GET /api/auth/auditoria`. 
- **Capturas** `docs/capturas/08_acceso_seguridad.png`, `docs/capturas/09_bloqueo_3_intentos.png`. 

---

### Integrante 2 — Objetos PL/SQL operativos (2:15–4:45)

**2:15–2:45 [APP + CÓDIGO] `PKG_GATOTECA`** `packages/pkg_gatoteca.sql`; app *Préstamos*, *Alimentación*, *Tablero*; `DB_TRACE`. 
**2:45–3:30 Procedimientos** 
- `sp_registrar_prestamo(p_id_socio,p_id_ejemplar,p_id_empleado)`; `seq_prestamo`; `TRUNC(SYSDATE)`; `+7`; `fecha_devolucion_real NULL`; `PRESTAMO`; `EJEMPLAR=PRESTADO`; `trg_prestamo_bir` `ORA-20030`, `ORA-20032`, app `ORA-20013`; `ORA-20010`, `ORA-20011`, `ORA-20012`, `ORA-20013`. 
- `sp_devolucion_ejemplar(p_id_prestamo)`; `FOR UPDATE`; `fecha_devolucion_real`; `fn_dias_atraso`; `registrar_multa`; `multa`; `EJEMPLAR=DISPONIBLE`; `ORA-20020`,`ORA-20021`; `FOR UPDATE`. 
- `sp_registrar_alimentacion(...)`; `1..5`; `ORA-20001`,`ORA-20002`,`ORA-20003`,`ORA-20004`,`ORA-20005`,`ORA-20006`; `seq_alimentacion`; `fn_total_alimentacion`; `trg_ef_alimentacion_sentencia`. 
- `sp_generar_multas_masivo`, procedimiento **sin parámetros**; `registrar_multa`, `fn_calcular_multa`. 
- `sp_ef_actualizar_estado_gato` *(standalone)* `ACTIVO`,`ADOPTADO`,`FALLECIDO`; `ORA-20011`,`ORA-20012`. 
- **Pago multa** `POST /api/multas/:id/pagar`; `UPDATE multa SET pagada='S'`; `trg_multa_aud_stmt`. 

**3:30–4:05 Funciones** 
- `fn_total_gatos_activos RETURN NUMBER`, sin parámetros. 
- `fn_calcular_multa(p_id_prestamo)`; `GREATEST(0,fn_dias_atraso(...)) * 500`. 
- `fn_dias_atraso`, `fn_total_alimentacion` privadas; `c_multa_por_dia=500`. 
- `fn_ef_ingreso_gato(p_id_gato,p_dias)` *(standalone)*; `cantidad*precio`; `SYSDATE-p_dias`; `0`. 
- `fn_gatos_por_raza`, `fn_gato_por_nombre`, `fn_promedio_seguro`, `fn_json_perfil_gato` vistas en Integrante 3. 
- **Con parámetros** `IN`, `OUT`, `IN OUT`, `DEFAULT`, `RETURN`; **sin parámetros**; reutilizables; públicos/privados. 

**4:05–4:45 Triggers + excepciones + `RECORD` + `VARRAY`**
- `trg_prestamo_bir` `BEFORE INSERT FOR EACH ROW`; bloquea. 
- `trg_prestamo_estado_ejemplar` `AFTER INSERT OR UPDATE OF fecha_devolucion_real FOR EACH ROW`. 
- `trg_multa_aud_stmt` `AFTER INSERT OR UPDATE OR DELETE ON multa` **sentencia**. 
- `trg_ef_reporte_fila` `REPORTE_GATO FOR EACH ROW`; `trg_ef_alimentacion_sentencia` `ALIMENTACION` sentencia; ver Integrante 3. 
- `aud_gatoteca`, `aud_reporte`, `INSERT/UPDATE/DELETE`. 
- **`RECORD` `t_gato_rec`, `t_usuario_rec`**; **`VARRAY(50) t_gatos_varray`**; `EXTEND`, `COUNT`, `FIRST..LAST`, `v(i)`. 
- **Excepciones predefinidas** `NO_DATA_FOUND`, `TOO_MANY_ROWS`, `ZERO_DIVIDE`, `DUP_VAL_ON_INDEX`, `OTHERS`. 
- **Usuario** `e_sin_gatos`, `e_sin_consumo`, `e_periodo_invalido`, `e_reporte_duplicado`, `e_usuario_inexistente`, `e_cuenta_bloqueada`, `e_password_invalido`, `e_credenciales_vacias`, `e_estado_invalido`. 
- `RAISE`, `RAISE_APPLICATION_ERROR`, `SQLCODE`, `SQLERRM`, `SQL%ROWCOUNT`, `PRAGMA EXCEPTION_INIT`. 
- **`ZERO_DIVIDE`** `fn_promedio`, `fn_promedio_seguro`, `GET /api/promedio-seguro`, devuelve `0`. 
- App verifica `ORA-200xx`; no silenciar errores. 

---

### Integrante 3 — `PKG_REPORTES_GATOTECA` + `PKG_EF_SEGURIDAD` + cursores + encolado + sync (4:45–7:15)

**4:45–5:15 [APP + CÓDIGO] `PKG_REPORTES_GATOTECA`** `packages/pkg_reportes_gatoteca.sql`; app *Reportes*, *Gatos*, *MongoDB*. 

**Tipos + constructores públicos/privados** 
- `t_gato_rec`, `t_gatos_varray`, `t_usuario_rec`. 
- `PKG_REPORTES` `fn_gatos_por_raza`, `fn_gato_por_nombre` públicos; helpers privados `fn_promedio`, `fn_estado_salud`, `validar_periodo`. 
- `PKG_EF_SEGURIDAD` **público `SPEC`** `fn_usuario_rec_vacio` sin parámetros; `fn_crear_usuario_rec` con parámetros; **privado `BODY`** `fn_construir_usuario_rec`; `fn_usuario_rec_vacio` + `fn_crear_usuario_rec` lo llaman; `sp_ef_autenticar_usuario` usa constructor privado. 
- `fn_hash_sha256`, `pr_registrar_intento_fallido`, `pr_auditar_autonomo`, `c_*`. 
- `GET /api/auth/usuario-rec-vacio`. 

**Cursores + loops + excepciones**
```sql
CURSOR c_gatos(p_id_raza NUMBER,p_estado VARCHAR2) IS ...
CURSOR c_consumo(p_id_gato NUMBER,p_fecha_inicio DATE,p_fecha_fin DATE) IS ...
FOR r_gato IN c_gatos(p_id_raza,'ACTIVO') LOOP
  FOR r_consumo IN c_consumo(r_gato.id_gato,v_inicio,v_fin) LOOP
     ...
  END LOOP;
END LOOP;
```
- parámetros; loops anidados simultáneos; `r_consumo` por `r_gato.id_gato`. 
- `c_gatos`, `c_consumo`. 
- `sp_generar_reporte_consumo(p_fecha_inicio,p_fecha_fin,p_id_raza DEFAULT NULL)`. 
- Valida periodo; `v_inicio`,`v_fin`; `v_total_porciones`, `v_total_gastado`, `v_num_alimentaciones`, `v_promedio`, `v_estado_salud`. 
- `v_promedio` `fn_promedio`; `v_estado_salud` `fn_estado_salud`; `SANO`, `EN_TRATAMIENTO`, `CRONICO`, `SIN_DATOS`. 
- `e_sin_consumo`, `e_sin_gatos`, `e_periodo_invalido`, `e_reporte_duplicado`. 
- `DUP_VAL_ON_INDEX` → `e_reporte_duplicado` → `UPDATE`. 
- `NO_DATA_FOUND`, `TOO_MANY_ROWS`, `ZERO_DIVIDE`, `ORA-200xx`. 

**Reporte + JSON** `REPORTE_GATO`, `id_reporte`, `payload_json`, `fecha_generacion`, `uq_reporte_periodo`. 
```sql
JSON_OBJECT(... 'consumo'... 'detalle_alimentaciones' VALUE JSON_QUERY(...JSON_ARRAYAGG...))
```
`periodo`, `gato`, `estado_salud`, `detalle_alimentaciones`, `generado_en`, `total_*`. 

**Encolado `PENDIENTE`** 
- `sp_encolar_reporte(p_id_reporte,p_operacion DEFAULT 'INSERT')`; `entidad`,`id_origen`,`operacion`,`payload_json`,`PENDIENTE`; `seq_sincronizacion`. 
- `POST /api/reportes/generar {inicio,fin,id_raza,encolar}`. 
- `POST /api/reportes/:id/encolar`. 
- `GET /api/reportes/:id/payload`. 
- `sp_encolar_reporte`, no `sp_pagar_multa`. 

**Sincronización Oracle→MongoDB**
- `POST /api/sync`; `SELECT PENDIENTE ORDER BY id_sync`. 
- `payloadToDocument`; `_id`; `Int32`, `Double`, `Date`. 
- `replaceOne({_id},doc,{upsert:true})`. 
- `DELETE` `deleteOne`. 
- `sp_marcar_sincronizado(p_id_sync,'ENVIADO',NULL)`; `ERROR` + `mensaje_error`. 
- `sincronizado`, `_id=id_reporte`. 
- `trg_ef_reporte_fila`, `trg_ef_alimentacion_sentencia`. 
- **Resultado final** 12 + 12 + 12; periodo `2026-11-11→2026-12-11`. 

---

### Integrante 4 — MongoDB Atlas + CRUD + agregaciones + SQL vs NoSQL + conclusiones (7:15–9:30)

**[APP + CÓDIGO]** `http://localhost:3000/#mongo`; `renderMongo`; `app/src/mongo.js`; `app/src/api.js`. 

**MongoDB Atlas `gatoteca_db`.** NoSQL documental. 
- `gatos` **EP3**; `reportes_consumo` **EF**. 
- `gatos`: `_id`, `nombre`, `raza`, `sexo`, `fecha_llegada`, `estado_biblioteca`, `alimentacion_config`, `salud`, `patologias`, `personalidad`, etc. 
- `reportes_consumo`. 
- `scripts/01_primer_insert.mongodb.js`, `scripts/02_gatoteca_crud_completo.mongodb.js`, `scripts/03_ef_reportes_crud.mongodb.js`. 

**`$jsonSchema` strict `validationLevel='strict'` + `validationAction='error'`.** 
- `reporteSchema`. 
- `required`, `properties`, `bsonType`, `enum`, `minimum`, `maximum`, `items`, `array`, `object`, `string`, `int`, `number`, `bool`, `date`. 
- `_id int`; `gato`; `id_gato`; `nombre`; `raza`; `sexo`; `periodo.inicio`, `periodo.fin`; `consumo.total_porciones`, `total_gastado`, `num_alimentaciones`, `promedio_por_visita`; `estado_salud SIN_DATOS/SANO/EN_TRATAMIENTO/CRONICO`; `detalle_alimentaciones` `fecha`,`alimento`,`cantidad`,`precio`,`subtotal`; `generado_en`. 
- `uq_gato_periodo` `gato.id_gato + periodo.inicio + periodo.fin`; `ix_estado_salud`; `ix_raza`. 
- invalid `estado_salud='DESCONOCIDO'`, `_id`, type, required rejected. `11000`; app `121` + `11000`. 

**CRUD real** 
- Create `POST /api/mongo/reportes`; `insertOne`, `_id` máx+1, `origen=APP`, `sincronizado=false`, `observaciones`. 
- Read `GET`, `find`, `findOne`, `q`, `estado`, `gato.nombre`, `estado_salud`, sort/limit. 
- Update `PATCH`, `updateOne`, `$set`, `estado_salud`, `observaciones`, `sincronizado`; `_id` no se modifica. 
- Delete `DELETE`, `deleteOne`. 
- `insertMany`, `updateMany`, `deleteMany`. 
- Sync `replaceOne`, `upsert`, `_id`. 

**Agregaciones** 
- `GET /api/mongo/agregaciones`. 
- App por estado, top gatos, por alimento, resumen. 
- `$match`, `$group`, `$project`, `$sort`, `$limit`, `$skip`, `$unwind`. 
- `$sum`, `$avg`, `$min`, `$max`, `$count`, `$first`, `$last`, `$push`, `$addToSet`. 
- `$round`, `$cond`, `$ifNull`. 
- `$elemMatch`, `$or`, `$and`, `$in`, `$nin`, `$gte`, `$gt`, `$lte`, `$lt`, `$regex`. 
- **Por alimento** `$unwind`; **por raza** `gato.raza`; **top** `consumo.total_gastado`. 

**SQL/Oracle vs MongoDB según negocio** 
- Oracle ventajas: transacciones `COMMIT/ROLLBACK`, `SAVEPOINT`, `FOR UPDATE`, `UNIQUE`, `FK`, `CHECK`, `PK`, integridad referencial, PL/SQL `FN/SP/PKG`, triggers, auditoría, `RECORD`, `VARRAY`, cursores, excepciones, joins, `SYSDATE`, idempotencia; reutilizar reglas EP2. 
- Oracle desventajas: esquema más rígido, objetos complejos, requiere instalación/configuración, modelado normalizado, escalamiento más costoso para documentos simples. 
- MongoDB ventajas: documentos embebidos `detalle`, flexibilidad, `$jsonSchema`, escalabilidad, agregación, consultas documentales, desarrollo rápido; `gatos` + `reportes_consumo`. 
- MongoDB desventajas: no recalcular Oracle; no joins transaccionales automáticos; integridad referencial manual; atomicidad por documento no multi-tabla Oracle; uniques no equivalentes; `$jsonSchema` valida forma no semántica. 
- Conviven, no compiten; sincronización bajo demanda, no Change Streams. 

**Conclusiones + mejoras + pruebas** 
- Conclusión: Oracle calcula/valida; Mongo publica/consulta; app orquesta; `RECORD/VARRAY/cursores/loops/excepciones/FN/SP/PKG/triggers`, login + bloqueo, CRUD, agregación, `$jsonSchema`. 
- Mejoras futuras: `sp_generar_multas_masivo`, `sp_generar_reporte` periodo programado, sync `Change Streams`, retries `ERROR`, `insertMany`, auth web, RBAC/JWT/MFA, hashing `DBMS_CRYPTO`, tests `utPLSQL`, `APEX`. 
- P1–P24 + P19b; P20–P22 login; `node --check`; `USER_OBJECTS INVALID=0`; `ORA-04091=0`; screenshots. 

---

### Colchón de reserva (9:30–10:00)
- **No iniciar nada que no pueda terminar.** 
- Si sobra tiempo: `GET /api/reportes/1/payload`, `GET /api/gatos/1/perfil`, `GET /api/auth/auditoria`, `GET /api/mongo/agregaciones`, `ORA-20013`, `ORA-20041`, `uq_gato_periodo`, `Ñaña`, `Mestizo→9`. 
- Si no sobra: conclusiones. 
- Preguntas. 

---

### Cuadro resumen por integrante — qué archivo abrir y qué decir

**4 integrantes; grupo total 10:00; defensa individual.** Cada integrante puede responder cualquier parte. **[APP] ↔ [CÓDIGO].** Referencia complementaria al reparto temporal. 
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

1. **¿Dónde está el frontend?** `app/public/index.html`, `app/public/app.js`, `app/public/styles.css`; vanilla JS; SPA; `fetch('/api')`; modales/toasts; **8 vistas** incluida **Acceso / Seguridad**; no framework. **¿Qué vista muestra qué?** ver **Integrante 1** + `DB_TRACE` + **Cuadro resumen**.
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
7. **¿Qué agregación está verificada?** ver **Integrante 4**. **¿`$elemMatch` verificado?** script P; ejemplo `detalle_alimentaciones` `alimento="Royal Canin"` + `cantidad` `$gte`; app no expone filtro `$elemMatch`, pero `GET /mongo` + script sí. **¿`$or`, `$and`, `$nor`, `$not`, `$in`, `$nin`, `$exists`, `$type`, `$size`, `$all`, `$elemMatch`, `$slice`, `$`, `$positional`, `$set`, `$unset`, `$inc`, `$mul`, `$rename`, `$min`, `$max`, `$currentDate`, `$push`, `$pop`, `$pull`, `$addToSet`, `$sort`, `$each`, `$position`, `$bit`, `$fields`, `$projection`, `$stage`, `$match`, `$group`, `$project`, `$sort`, `$limit`, `$skip`, `$unwind`, `$lookup`, `$graphLookup`, `$facet`, `$bucket`, `$sample`, `$count`, `$sum`, `$avg`, `$min`, `$max`, `$first`, `$last`, `$push`, `$addToSet`, `$stdDev`, `$cond`, `$ifNull`, `$switch`, `$let`, `$map`, `$filter`, `$reduce`, `$mergeObjects`, `$replaceRoot`, `$unionWith`, `$out`, `$merge`, `$changeStream`?** No inventar: responder solo los verificados; `$lookup` no se usa porque el documento embebe `gato`. 
8. **¿Qué es `validationLevel: strict`, `validationAction: error`, `bypassDocumentValidation`?** strict valida todos; error rechaza; no bypass. 
9. **¿Qué es `readConcern`, `writeConcern`, `journal`, `replicaSet`, `sharding`, `transactions`, `session`, `retryWrites`, `tls`, `srv`, `Atlas`, `mongod`, `mongos`, `mongosh`, `compass`, `VS Code Playground`?** MongoDB Atlas `mongodb+srv`, `MONGODB_URI`, cluster; no mostrar password. App usa driver; no `mongosh` instalado; Playground opcional. 
10. **¿Cómo no leak secrets?** `.env` no commit; `.env.example`; screenshots no conexión; logs no `MONGODB_URI`; error messages sanitizados; prints sin contraseña. 

### Individual / todo el proyecto

Cada integrante debe poder responder, sin apuntar al compañero:

- Requisitos Full Stack + MongoDB CRUD + objetos visibles + defensa individual + 10 min + grupo de 4 + rúbrica **a** portada, **b** problema, **c** objetivos, **d** alcance/arquitectura, **e** modelo relacional, **f** modelo documental, **g** tipos, **h** cursores, **i** excepciones, **j** standalone, **k** paquete, **l** triggers, **m** integración, **n** CRUD, **o** pruebas, **p** conclusiones; presentación **a–h**; informe **a–p**. 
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

**Tiempo** máximo estricto **10:00**; **4 integrantes**. Integrante 1 `0:00–2:15`; Integrante 2 `2:15–4:45`; Integrante 3 `4:45–7:15`; Integrante 4 `7:15–9:30`; reserva `9:30–10:00`. **App ↔ VS Code**; cortar pasos opcionales. 

**Errores a evitar** inventar `sp_pagar_multa`, `trg_multa_devolucion`, `trg_estado_ejemplar`, `trg_audita_*`, `CREATE`, `INSERT` en lugar de `replaceOne`, `insertOne` en lugar de CRUD completo; confundir `gatos` con `reportes_consumo`, `aud_gatoteca` con `aud_reporte`, `fn_total_alimentacion` con `fn_ef_ingreso_gato`, `fn_total_gatos_activos` con `gatos_activos`, `ORA-20030` con `ORA-20013`; mostrar `.env`, claves, `MONGODB_URI`, `GatoTeca2026`, conexión Atlas; leer código sin explicar; pasar de 10 minutos.
