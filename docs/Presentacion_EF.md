# Presentación Evaluación Final Transversal — Biblioteca GatoTeca
## Láminas listas para PowerPoint / Canva

**Uso:** copiar cada bloque en una lámina. Mantener poco texto, usar los bloques de código como apoyo visual y reservar las capturas de `docs/capturas/` para la defensa.

**Tiempo objetivo:** **10 minutos máximo**, alternando uso de la aplicación y revisión de código; defensa individual.

---

## Lámina 1 — Portada

### Texto en pantalla

# Biblioteca GatoTeca
## Evaluación Final Transversal
### Aplicación Full Stack · Oracle PL/SQL + MongoDB

**BDY1103 — Taller de Base de Datos**  
Sección 004D  
Docente: Carlos Orellana

**Integrantes:**  
Aolani Caiguan · Felipe Barra · Renata Orellana · Isidora Díaz

### Visual sugerido

* Fondo oscuro con dos acentos: rojo Oracle y verde MongoDB.
* Icono de gato al centro, conectado por una flecha a un documento JSON.
* Título grande y subtítulo en una línea.

### Notas del expositor

> “Presentamos la Evaluación Final Transversal de GatoTeca: una aplicación Full Stack, monolito Node + Express + SPA, que reutiliza la EP2 y la EP3. Un proceso nace en Oracle PL/SQL, genera un reporte de consumo y salud por gato, y lo publica en MongoDB como documento validado. Todo se demuestra en la app con uso y código alternados.”

---

## Lámina 2 — El problema

### Texto en pantalla

# El problema

**El consumo está en Oracle. La ficha del gato está en MongoDB.**

* `ALIMENTACION` + `ALIMENTO`: cuánto come y cuánto cuesta.
* `SALUD_GATO` + `PATOLOGIA_GATO`: cómo está el gato.
* `GATO` + `RAZA`: identidad y contexto.

**Reto:** calcular el reporte en Oracle y dejarlo disponible en MongoDB sin duplicar la lógica ni perder trazabilidad.

### Visual sugerido

* Tres cajas de datos a la izquierda (Consumo · Salud · Identidad).
* Una flecha hacia una caja central “Reporte por gato y periodo”.
* A la derecha, un documento JSON.

### Notas del expositor

> “El problema no es solo consultar. Es calcular un agregado con reglas de negocio —porciones, gasto, promedio y estado de salud— y publicarlo en el modelo documental sin reimplementar esas reglas en otro motor.”

---

## Lámina 3 — Objetivos y alcance

### Texto en pantalla

# Objetivos

**General:** construir una aplicación **Full Stack** que integre Oracle PL/SQL y MongoDB en un flujo de reportes por gato, reutilizando la EP2 y la EP3.

**Específicos:**

1. Frontend SPA + backend Express 5 + API REST; `oracledb` + `mongodb`; `npm start`.
2. Extender el esquema relacional.
3. Aplicar `RECORD`, `VARRAY`, cursores y loops anidados.
4. Implementar excepciones, funciones, procedimientos, paquetes y triggers.
5. Generar JSON y encolarlo para MongoDB.
6. Crear `reportes_consumo` con validador y CRUD.
7. Reutilizar `PKG_GATOTECA` (préstamos, devolución, multa, alimentación) y `fn_total_*`, `fn_calcular_multa`, `fn_ef_ingreso_gato`, `sp_*`, `fn_gatos_por_raza`, `fn_gato_por_nombre`, `fn_json_perfil_gato`, `fn_promedio_seguro`.
8. Cada objeto Oracle tiene propósito visible; MongoDB CRUD real (no solo scripts).

**Incluido además:** login Oracle + `trg_ef_bloqueo_usuario` tras 3 intentos + desbloqueo + auditoría; no impide navegación en la defensa. **Fuera de alcance:** migración histórica completa; Change Streams en tiempo real (sync bajo demanda); autenticación/web de producción; despliegue en producción. *Sincronización en tiempo real no incluida; la app la dispara con* `POST /api/sync`.

### Visual sugerido

* Lista numerada con iconos.
* Una banda inferior con “Fuera de alcance” en gris.

### Notas del expositor

> “El foco está en las bases de datos y en la integración, materializadas en una aplicación Full Stack: demostramos el proceso con la app viva, scripts reproducibles y capturas.”

---

## Lámina 4 — Arquitectura de la solución

### Texto en pantalla

# Arquitectura

```text
FRONTEND (app/public · SPA vanilla JS · 8 vistas)
  Tablero · Préstamos · Alimentación · Gatos y salud ·
  Reportes · MongoDB · Auditoría · Acceso / Seguridad + formularios · trazas BD                  
        │  fetch /api
        ▼
BACKEND (Node + Express 5 · monolito · app/src/api.js)
  oracle.js (oracledb pool) · mongo.js (MongoClient + $jsonSchema)
        │                                      │
        ▼                                      ▼
ORACLE 21c                                MONGODB ATLAS
  GATO · RAZA · ALIMENTACION · ...        gatoteca_db.gatos (EP3)
  PRESTAMO · EJEMPLAR · MULTA (EP2)       gatoteca_db.reportes_consumo (EF)
  SALUD_GATO · PATOLOGIA_GATO             $jsonSchema · uq_gato_periodo
  PKG_GATOTECA (reutilizado)                    CRUD · agregaciones
  PKG_REPORTES_GATOTECA                   replaceOne upsert ← sync
  PKG_EF_SEGURIDAD + trg_ef_bloqueo_usuario
  EF_USUARIOS_SISTEMA + EF_USUARIOS_AUDITORIA
  RECORD · VARRAY · cursores · loops
  REPORTE_GATO ──► SINCRONIZACION_NOSQL ─► POST /api/sync ─► MongoDB
  triggers fila/sentencia · AUD_REPORTE + AUD_GATOTECA
```

**Un comando:** `cd app && npm install && npm start` → `http://localhost:3000`. `.env` raíz con `MONGODB_URI`. Oracle `GatoTecaDeveloper` / `XEPDB1`. **Ciclo:** *Reportes* generar + encolar → *MongoDB* sincronizar.

### Visual sugerido

* Diagrama en dos bloques verticales: Oracle arriba, MongoDB abajo.
* Flecha central rotulada “payload JSON”.
* Resaltar la cola `SINCRONIZACION_NOSQL` como punto de desacople.

### Notas del expositor

> “Oracle es la fuente de verdad transaccional. MongoDB es la capa de consulta documental. La cola desacopla ambos mundos y permite reintentar la carga sin volver a calcular.”

---

## Lámina 5 — Modelo relacional de la EF

### Texto en pantalla

# Cambios en Oracle

**Nueva columna**

```sql
ALTER TABLE gato ADD (
  estado_biblioteca VARCHAR2(10) DEFAULT 'ACTIVO' NOT NULL
  CHECK (estado_biblioteca IN ('ACTIVO','ADOPTADO','FALLECIDO'))
);
```

**Tablas nuevas**

| Tabla | Rol |
|---|---|
| `SALUD_GATO` | Esterilización y alergias |
| `PATOLOGIA_GATO` | Diagnóstico, tipo y estado |
| `REPORTE_GATO` | Totales por gato y periodo |
| `SINCRONIZACION_NOSQL` | Cola de payloads |
| `AUD_REPORTE` | Auditoría de triggers |

### Visual sugerido

* Mini-diagrama: `GATO` 1—1 `SALUD_GATO`, 1—N `PATOLOGIA_GATO`, 1—N `REPORTE_GATO`.
* Tabla de las cinco tablas nuevas a la derecha.

### Notas del expositor

> “No rehicimos el esquema de la EP2. Lo extendimos con cinco tablas y una columna, manteniendo las claves foráneas y las restricciones de integridad.”

---

## Lámina 6 — Modelo documental y validación

### Texto en pantalla

# MongoDB: `reportes_consumo`

```javascript
{
  _id: 97,
  gato: { id_gato: 1, nombre: "Nana", raza: "Mestizo",
          sexo: "H", estado_biblioteca: "ACTIVO" },
  periodo: { inicio: ISODate("2026-11-11"),
             fin:    ISODate("2026-12-11") },
  consumo: { total_porciones: 4, total_gastado: 4900,
             num_alimentaciones: 3, promedio_por_visita: 1633.33 },
  estado_salud: "SANO",
  detalle_alimentaciones: [ ... ],
  generado_en: ISODate("2026-12-11T18:18:00Z"),
  sincronizado: true
}
```

**Validación:** `$jsonSchema` estricto + índice único `gato + periodo`.

### Visual sugerido

* Documento JSON a la izquierda, resaltando subdocumentos y arreglo.
* A la derecha, tres sellos: “Validado”, “Único”, “Consultable”.

### Notas del expositor

> “El detalle de alimentaciones se embebe porque siempre se lee junto con el reporte. El `_id` es el mismo `id_reporte` de Oracle, lo que hace la carga idempotente.”

---

## Lámina 7 — `RECORD`, `VARRAY` y cursores

### Texto en pantalla

# PL/SQL: datos y recorrido

```sql
TYPE t_gato_rec IS RECORD (
  id_gato gato.id_gato%TYPE,
  nombre  gato.nombre%TYPE,
  nombre_raza raza.nombre%TYPE,
  sexo gato.sexo%TYPE,
  estado gato.estado_biblioteca%TYPE
);

TYPE t_gatos_varray IS VARRAY(50) OF t_gato_rec;
```

```sql
CURSOR c_gatos (p_id_raza NUMBER, p_estado VARCHAR2) IS ...
CURSOR c_consumo (p_id_gato NUMBER, p_inicio DATE, p_fin DATE) IS ...

FOR r_gato IN c_gatos(p_id_raza, 'ACTIVO') LOOP
  FOR r_consumo IN c_consumo(r_gato.id_gato, v_inicio, v_fin) LOOP
    ...
  END LOOP;
END LOOP;
```

### Visual sugerido

* Bloque de tipos arriba.
* Dos cursores y dos loops anidados abajo, con llaves de colores.

### Notas del expositor

> “El RECORD representa una fila de gato. El VARRAY acumula los gatos procesados. El cursor externo recorre gatos y el interno, sus alimentaciones. Es un recorrido jerárquico natural.”

---

## Lámina 8 — Excepciones y errores de negocio

### Texto en pantalla

# Excepciones

**Definidas por el usuario**

| Excepción | Cuándo | Salida |
|---|---|---|
| `e_periodo_invalido` | Fin menor que inicio | `ORA-20004` |
| `e_sin_gatos` | Ningún gato cumple el filtro | `ORA-20003` |
| `e_sin_consumo` | Gato sin alimentaciones | Mensaje y continúa |
| `e_reporte_duplicado` | Gato + periodo repetido | Actualiza |

**Predefinidas**

`NO_DATA_FOUND` → `ORA-20013` · `TOO_MANY_ROWS` → `ORA-20014` · `DUP_VAL_ON_INDEX` → `e_reporte_duplicado` · `ZERO_DIVIDE` → `0`

### Visual sugerido

* Tabla de excepciones de usuario.
* Línea inferior con las predefinidas y su código.

### Notas del expositor

> “Separamos errores de negocio de errores técnicos. Un periodo inválido no es lo mismo que un duplicado, y el duplicado no es un fallo: es una señal para actualizar.”

---

## Lámina 9 — Paquete, funciones y procedimientos

### Texto en pantalla

# API de la solución

**Paquete `PKG_REPORTES_GATOTECA`** — invocado por la app

```text
fn_gatos_por_raza        → VARRAY · Gatos→Ejecutar VARRAY (tabla + total)
fn_gato_por_nombre       → RECORD · Gatos→Buscar gato · ORA-20013/20014
fn_promedio_seguro       → promedio con ZERO_DIVIDE controlado
fn_json_perfil_gato      → JSON · Gatos→Perfil JSON
sp_generar_reporte_consumo → Reportes→Generar (periodo + raza) 
sp_encolar_reporte       → Reportes→Encolar · sync
sp_marcar_sincronizado   → POST /api/sync · ENVIADO / ERROR
```

**Paquete reutilizado `PKG_GATOTECA`**

```text
sp_registrar_prestamo · sp_devolucion_ejemplar
sp_registrar_alimentacion · fn_calcular_multa
fn_total_gatos_activos (EP2 intacta)
fn_total_alimentacion (privada interna) · registrar_multa (privada interna)
Pago de multa (app): UPDATE multa SET pagada='S' · trg_multa_aud_stmt
```

**Standalone**

```text
fn_ef_ingreso_gato(id, dias)        → Gatos ingreso 30d · Tablero
sp_ef_actualizar_estado_gato(id, estado) → Gatos→Estado · ACTIVO/ADOPTADO/FALLECIDO
```

### Visual sugerido

* Dos columnas: “Paquete” y “Standalone”.
* Cada objeto con un icono de función o procedimiento.

### Notas del expositor

> “El paquete encapsula la lógica del reporte. Los objetos standalone cubren operaciones simples y se usan directamente en SQL o en llamadas puntuales.”

---

## Lámina 10 — Triggers de fila y de sentencia

### Texto en pantalla

# Triggers

**Fila — `trg_ef_reporte_fila` en `REPORTE_GATO`**

```sql
AFTER INSERT OR UPDATE OR DELETE ON reporte_gato
FOR EACH ROW
```

* 1 ejecución por fila.
* 12 reportes → 12 registros de auditoría.
* En app: *Reportes* generar + *Auditoría* + *Tablero*.

**Sentencia — `trg_ef_alimentacion_sentencia` en `ALIMENTACION`**

```sql
AFTER INSERT OR UPDATE OR DELETE ON alimentacion
```

* 1 ejecución por sentencia.
* 3 filas actualizadas → 1 registro de auditoría.
* En app: *Alimentación* registrar + *Auditoría*.

**Resultado (pruebas P12/P13):** 24 → 25 (fila) y 25 → 26 (sentencia).

**Triggers reutilizados EP2:** `trg_prestamo_bir` bloquea ejemplar no disponible (`ORA-20030`) y ejemplar inexistente (`ORA-20032`); `trg_prestamo_estado_ejemplar` marca `PRESTADO` / `DISPONIBLE`; `trg_multa_aud_stmt` audita `MULTA` por sentencia. **En la app, `sp_registrar_prestamo` bloquea antes con `ORA-20013` / `ORA-20012`.** La multa `$500/día` la calcula `fn_calcular_multa` y la inserta/actualiza `registrar_multa`, procedimiento **privado** llamado por `pkg_gatoteca.sp_devolucion_ejemplar` (o `sp_generar_multas_masivo`). En app *Préstamos* muestra el trigger disparándose y bloqueando; *Auditoría* lista `aud_gatoteca`.

### Visual sugerido

* Dos tarjetas lado a lado con el código y el conteo.
* Flechas mostrando “N filas → N eventos” vs “N filas → 1 evento”.

### Notas del expositor

> “La diferencia no es sintáctica: es de granularidad. El trigger de fila audita cada reporte; el de sentencia audita la operación masiva sobre alimentación.”

---

## Lámina 10b — Login + bloqueo tras 3 intentos fallidos

### Texto en pantalla

# Acceso / Seguridad

**Objeto disparado:** `trg_ef_bloqueo_usuario` (`FOR EACH ROW`, `BEFORE UPDATE OF intentos_fallidos`)  
**Procedimiento:** `pkg_ef_seguridad.sp_ef_autenticar_usuario`  
**Desbloqueo:** `pkg_ef_seguridad.sp_ef_desbloquear_usuario`

```text
clave incorrecta 1 → intentos=1 ACTIVA      ORA-20042
clave incorrecta 2 → intentos=2 ACTIVA      ORA-20042
clave incorrecta 3 → intentos=3 BLOQUEADA   ORA-20041
                     fecha_bloqueo=SYSDATE
                     auditoría CUENTA_BLOQUEADA
intento 4           → sigue BLOQUEADA       ORA-20041
desbloquear         → intentos=0 ACTIVA fecha_bloqueo=NULL
login correcto      → intentos=0 + ultimo_acceso + LOGIN_EXITOSO
```

**Tabla:** `EF_USUARIOS_SISTEMA` (`username`, `password_hash` SHA-256, `rol`, `intentos_fallidos`, `estado_cuenta`, `fecha_bloqueo`, `ultimo_acceso`).  
**Auditoría:** `EF_USUARIOS_AUDITORIA`. **Por qué:** proteger en la base, no solo en la interfaz; transacción autónoma conserva intentos aunque `RAISE_APPLICATION_ERROR`; no `ORA-04091`; no guardar contraseñas.  
**Demo app:** `http://localhost:3000/#seguridad`; ver `app/src/api.js`, `app/public/app.js renderSeguridad`, `triggers/trg_ef_acceso.sql`, `packages/pkg_ef_seguridad.sql`.

### Visual sugerido

* Captura `docs/capturas/08_acceso_seguridad.png` + `docs/capturas/09_bloqueo_3_intentos.png`.
* Tres casillas `1/3`, `2/3`, `3/3`; flecha a `BLOQUEADA`; botón **Desbloquear cuenta (Demo)**.

### Notas del expositor

> “En la app, con una clave incorrecta, el procedimiento hace `UPDATE intentos_fallidos = intentos_fallidos + 1` en una transacción autónoma. En el tercer error el trigger, que está sobre `UPDATE OF intentos_fallidos`, evalúa `:NEW.intentos_fallidos`, pone `estado_cuenta='BLOQUEADA'`, `fecha_bloqueo=SYSDATE`, y registra el evento. El procedimiento lanza `ORA-20041`. Esto bloquea la cuenta, no toda la aplicación. `sp_ef_desbloquear_usuario` reinicia. El usuario inexistente `ORA-20040` no incrementa ninguna cuenta; `ORA-20042` es contraseña incorrecta; `ORA-20043` credenciales vacías.”

---

## Lámina 11 — Integración y CRUD NoSQL

### Texto en pantalla

# De Oracle a MongoDB

```text
1. POST /api/reportes/generar
   sp_generar_reporte_consumo(...)  [loops anidados · JSON · trigger fila]
2. REPORTE_GATO.payload_json
3. sp_encolar_reporte(id_reporte)
4. SINCRONIZACION_NOSQL (PENDIENTE)
5. POST /api/sync
   payloadToDocument(...)  →
   db.reportes_consumo.replaceOne({_id}, doc, { upsert: true })
   _id = id_reporte · periodo/generado_en Date · int32/double
   (operacion=DELETE → deleteOne)
6. sp_marcar_sincronizado(id_sync, 'ENVIADO' | 'ERROR', mensaje)
```

**CRUD MongoDB en la app** *(vista MongoDB · no solo Playground)*

| Operación | Endpoint / ejemplo |
|---|---|
| Create | `POST /mongo/reportes` → `insertOne`, `_id` máx+1, `origen="APP"`; *(script:* `insertMany` *12)* |
| Read | `GET /mongo/reportes?q&estado` → `find` + `$regex`; *(script:* `$elemMatch`, `$or` *); `GET /mongo/agregaciones` |
| Update | `PATCH /mongo/reportes/:id` → `$set` `estado_salud`,`observaciones`,`sincronizado`; *(script:* `$inc`, `updateMany` *)* |
| Delete | `DELETE /mongo/reportes/:id` → `deleteOne`; *(script:* `deleteMany` *)* |
| Validación | `$jsonSchema`; `uq_gato_periodo`; doc inválido rechazado; clave duplicada rechazada |

**Agregaciones app:** por estado `$group`; top `$sort`+`$limit`; por alimento `$unwind`; resumen `$sum`/`$avg`. *(script además `$round`, `$project`, `$match`, `$group` por raza.)*

### Visual sugerido

* Flujo numerado vertical.
* Tabla CRUD a la derecha.
* Captura del Playground como fondo tenue.

### Notas del expositor

> “La carga es idempotente: el `_id` es el id del reporte y el índice único evita duplicados. La cola permite reintentar sin recalcular.”

---

## Lámina 12 — Pruebas y resultados

### Texto en pantalla

# Pruebas

| Caso | Resultado |
|---|---|
| VARRAY Mestizo | 9 gatos |
| RECORD Nana | `1 - Nana - Mestizo - H - ACTIVO` |
| `ZERO_DIVIDE` | `0` |
| Reporte del periodo | 12 reportes |
| Repetir reporte | 12 actualizados, sin duplicar |
| Periodo inválido | `ORA-20004` |
| Sin consumo | `ORA-20003` |
| `NO_DATA_FOUND` | `ORA-20013` |
| `TOO_MANY_ROWS` | `ORA-20014` |
| Trigger fila | +1 |
| Trigger sentencia | +1 con 3 filas |
| Documento inválido | Rechazado por `$jsonSchema` |
| **Full Stack en vivo** | 8 vistas sin errores JS; Préstamo `#100` + devolución + `ORA-20013`; alimentación + trigger; `Mestizo→9`; `Ñaña`; perfil JSON; `ORA-20013/20014`; estado restaurado; 12 sync `_id`1–12; Mongo `reportes_consumo` + `gatos`; CREATE/READ/UPDATE/DELETE; `origen=APP`; `observaciones`; `uq_gato_periodo`; `ORA-20004/20003/20012`; `node --check`; **12** gatos `ACTIVO`. **Seguridad:** 1/3→2/3→3/3 `BLOQUEADA`, `ORA-20041`, `trg_ef_bloqueo_usuario`, desbloqueo, `LOGIN_*`, `CUENTA_BLOQUEADA`; **P19-P24**. |

### Visual sugerido

* Tabla compacta en dos columnas.
* Semáforos verdes por cada caso.
* Captura `docs/capturas/01_tablero.png` + `docs/capturas/06_mongodb.png` al costado; output de `pruebas_ef.sql`.

### Notas del expositor

> “Probamos tanto el camino feliz como los errores esperados. Los triggers se validan con conteos antes y después. El validador de MongoDB rechaza un estado de salud inexistente.”

---

## Lámina 13 — Conclusiones

### Texto en pantalla

# Conclusiones

1. Oracle calcula y valida; MongoDB publica y consulta.
2. **Full Stack:** SPA + Express; PL/SQL + MongoDB con propósito visible en cada pantalla; reutiliza EP2 + EP3; `npm start`.
3. `RECORD` y `VARRAY` simplifican el transporte de filas.
4. Los cursores anidados expresan el recorrido gato → alimentaciones.
5. Las excepciones de usuario distinguen errores de negocio; `ORA-20013/20014`, `ORA-20003`, `ORA-20004`, `ORA-20012`, `ORA-20013` prestamo, etc. se muestran en la app; `ORA-20030` protege inserción directa en `trg_prestamo_bir`.
6. La restricción única y el índice único garantizan idempotencia; `replaceOne` + `_id`.
7. Los triggers cubren dos granularidades de auditoría; bloquean operaciones inválidas.
8. `$jsonSchema` complementa la integridad del modelo documental.

**Cierre:** un flujo completo, reproducible y demostrable.

### Visual sugerido

* Lista de ocho conclusiones con iconos.
* Frase de cierre en una banda inferior.

### Notas del expositor

> “La integración no compite con el modelo relacional: lo complementa. Cada motor hace lo que mejor sabe hacer.”

---

## Lámina 14 — Cierre y preguntas

### Texto en pantalla

# Gracias

**Biblioteca GatoTeca**  
Taller de Base de Datos · BDY1103 · Sección 004D

**Repositorio:** rama `ef-transversal`  
**Evidencias:** `docs/capturas/`

### Visual sugerido

* Fondo limpio, logo de GatoTeca y datos del curso.
* Código QR opcional al repositorio.

### Notas del expositor

> “Quedamos atentos a preguntas sobre el modelo, los objetos PL/SQL, la integración o las pruebas.”

---

## Checklist de rúbrica

| Ítem | Contenido | Lámina |
|---|---|---|
| a | Portada e identificación | 1 |
| b | Problema y contexto | 2 |
| c | Objetivos y alcance | 3 |
| d | Arquitectura y modelo relacional | 4–5 |
| e | Modelo documental y validación | 6 |
| f | `RECORD`, `VARRAY`, cursores, loops y excepciones | 7–8 |
| g | Paquete, funciones, procedimientos y triggers | 9–10 |
| **Login + trigger bloqueo tras 3 intentos + auditoría + desbloqueo** | **Acceso / Seguridad** + código + prueba | **10b** |
| h | Integración, CRUD, pruebas y conclusiones | 11–14 |

---

## Distribución sugerida de la exposición (10 minutos MÁXIMO)

**Formato obligatorio:** *app usage ↔ source code review* alternados. No leer la lámina; apuntar a lo que se ve en pantalla y a la línea del código. Cada integrante puede defender solo cualquier parte. Prioridad: app viva + código que la implementa + qué dispara + por qué se implementó así + cómo aparece en el sistema.

**Reparto exacto para 4 integrantes; máximo estricto 10:00 por grupo.** Formato interno **App (`http://localhost:3000`) ↔ VS Code**. **Cuadro detallado "qué archivo abrir y qué decir": `docs/Guion_Defensa_EF.md`.**

| Integrante | Tiempo | Contenido | App + código |
|---|---:|---|---|
| **Integrante 1** | **0:00–2:15** | Contexto GatoTeca; arquitectura dual + Full Stack; **Login + `trg_ef_bloqueo_usuario`**; intentos `1→2→3→4`, `1/3→2/3→3/3`, `ORA-20041`, `ORA-20042`, `ORA-20040`, `ORA-20043`, `BLOQUEADA`, `CUENTA_BLOQUEADA`. `sp_ef_autenticar_usuario`, `sp_ef_desbloquear_usuario`, `PRAGMA AUTONOMOUS_TRANSACTION`, no `ORA-04091`, reset. | `#tablero`, `#seguridad`, `app/public`, `app/src`, `app/server.js`; `database/04_ef_acceso.sql`, `packages/pkg_ef_seguridad.sql`, `triggers/trg_ef_acceso.sql`, `app/src/api.js`; `trg_ef_bloqueo_usuario` + auditoría. |
| **Integrante 2** | **2:15–4:45** | **Objetos PL/SQL operativos:** `PKG_GATOTECA`; procedimientos/funciones con/sin parámetros; `sp_registrar_prestamo`, `sp_devolucion_ejemplar`, `registrar_multa`, `sp_registrar_alimentacion`, `sp_generar_multas_masivo`, `fn_total_gatos_activos`, `fn_calcular_multa`, `fn_dias_atraso`, `fn_total_alimentacion`; `sp_ef_actualizar_estado_gato`, `fn_ef_ingreso_gato`. **Triggers fila/sentencia** `trg_prestamo_bir`, `trg_prestamo_estado_ejemplar`, `trg_multa_aud_stmt`, `trg_ef_reporte_fila`, `trg_ef_alimentacion_sentencia`. **`RECORD`, `VARRAY`.** **Excepciones** `NO_DATA_FOUND`, `TOO_MANY_ROWS`, `ZERO_DIVIDE`, `DUP_VAL_ON_INDEX`, `OTHERS`, `e_*`, `RAISE`, `RAISE_APPLICATION_ERROR`; `ORA-200xx`. | `packages/pkg_gatoteca.sql`, `triggers/tgr_gatoteca.sql`, `triggers/trg_ef_gatoteca.sql`, `functions/fn_ef_ingreso_gato.sql`, `procedures/sp_ef_actualizar_estado_gato.sql`; `renderPrestamos`, `renderAlimentacion`, `renderGatos`, `renderAuditoria`. |
| **Integrante 3** | **4:45–7:15** | **`PKG_REPORTES_GATOTECA` + `PKG_EF_SEGURIDAD`.** Constructores públicos `fn_usuario_rec_vacio`, `fn_crear_usuario_rec`; privado `fn_construir_usuario_rec`; `SPEC`/`BODY`. `t_gato_rec`, `t_gatos_varray`, `t_usuario_rec`. **Cursores explícitos con parámetros + loops anidados** `c_gatos`, `c_consumo`, `r_gato`, `r_consumo`. `sp_generar_reporte_consumo`, `fn_gatos_por_raza`, `fn_gato_por_nombre`, `fn_promedio_seguro`, `fn_json_perfil_gato`, `fn_estado_salud`, `fn_promedio`. **Encolado `PENDIENTE`** `sp_encolar_reporte`; `payload_json`. **Sincronización** `sp_marcar_sincronizado`, `replaceOne`, `_id`, `ENVIADO`/`ERROR`. | `packages/pkg_reportes_gatoteca.sql`, `packages/pkg_ef_seguridad.sql`, `app/src/api.js`, `app/src/oracle.js`; `POST /api/reportes/generar`, `POST /api/reportes/:id/encolar`, `GET /api/reportes/:id/payload`, `POST /api/sync`. |
| **Integrante 4** | **7:15–9:30** | **MongoDB Atlas `gatos` + `reportes_consumo`.** `$jsonSchema`, `validationLevel:'strict'`, `validationAction:'error'`. **CRUD** `insertOne`, `find`, `updateOne`, `deleteOne`, `insertMany`, `updateMany`, `deleteMany`, `Create Read Update Delete`. **Agregaciones** `$match`, `$group`, `$project`, `$sort`, `$limit`, `$unwind`, `$sum`, `$avg`, `$round`, `$elemMatch`. **SQL Oracle vs MongoDB** ventajas/desventajas según negocio; integración no reemplazo. Conclusiones + mejoras; `aud_reporte`, `aud_gatoteca`, `P1–P24`, `node --check`, 12 + 12 + 12. | `app/src/mongo.js`, `renderMongo`, `scripts/01_primer_insert.mongodb.js`, `scripts/02_gatoteca_crud_completo.mongodb.js`, `scripts/03_ef_reportes_crud.mongodb.js`, `GET /api/mongo/gatos`, `GET/POST/PATCH/DELETE /api/mongo/reportes`, `GET /api/mongo/agregaciones`. |
| **Colchón** | **9:30–10:00** | Reserva; respuestas; no iniciar nada que no pueda terminar. | Reabrir solo objeto/app + código ya mostrado. |

**Corta en vivo si no alcanza:** Playground opcional; detalle secundario; no sacrificar app↔código, trigger login, VARRAY, sync, CRUD, agregación, `$jsonSchema`.
