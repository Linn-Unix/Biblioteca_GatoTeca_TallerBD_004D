import { Router } from 'express';
import oracledb from 'oracledb';
import {
  all,
  one,
  call,
  callReturning,
  callWithOutput,
  transaction,
  dbError
} from './oracle.js';
import {
  getDb,
  getReportes,
  mongoStatus,
  mongoError,
  Int32,
  Double
} from './mongo.js';

const router = Router();

const ESTADOS_SALUD = ['SIN_DATOS', 'SANO', 'EN_TRATAMIENTO', 'CRONICO'];
const ESTADOS_GATO = ['ACTIVO', 'ADOPTADO', 'FALLECIDO'];

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function fail(res, err) {
  if (err?.status) {
    return res.status(err.status).json({ error: { message: err.message } });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: { message: mongoError(err).message } });
  }
  if (err?.code === 121 || err?.codeName === 'DocumentValidationFailure') {
    // El documento no cumple el validador $jsonSchema de la coleccion.
    const detalle = err?.errInfo?.details || err?.details || null;
    return res.status(400).json({
      error: {
        message: `MongoDB rechazo el documento por validacion $jsonSchema${detalle ? `: ${JSON.stringify(detalle).slice(0, 400)}` : '.'}`,
        code: err.code,
        details: detalle
      }
    });
  }
  const e = dbError(err);
  res.status(e.status).json({ error: e });
}

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((err) => fail(res, err));

function numberParam(value, name) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw httpError(400, `Parametro ${name} invalido.`);
  }
  return n;
}

function isoDate(value, name) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) {
    throw httpError(400, `Fecha ${name} invalida. Use YYYY-MM-DD.`);
  }
  return value;
}

// ---------------------------------------------------------------------
// Salud del servicio
// ---------------------------------------------------------------------
router.get('/health', wrap(async (req, res) => {
  let oracle = true;
  try {
    await one('SELECT 1 AS ok FROM dual');
  } catch {
    oracle = false;
  }
  const mongo = await mongoStatus();
  res.json({ oracle, mongo, fecha: new Date().toISOString() });
}));

// ---------------------------------------------------------------------
// Catalogos para los formularios
// ---------------------------------------------------------------------
router.get('/bootstrap', wrap(async (req, res) => {
  const [razas, socios, empleados, alimentos, ejemplares, gatos] = await Promise.all([
    all('SELECT id_raza, nombre FROM raza ORDER BY nombre'),
    all('SELECT id_socio, rut, nombre, apellido FROM socio ORDER BY nombre'),
    all('SELECT id_empleado, nombre, apellido, cargo FROM empleado ORDER BY nombre'),
    all('SELECT id_alimento, nombre, tipo, precio FROM alimento ORDER BY tipo, nombre'),
    all(`SELECT e.id_ejemplar, e.id_libro, l.titulo, e.ubicacion
           FROM ejemplar e
           JOIN libro l ON l.id_libro = e.id_libro
          WHERE e.estado = 'DISPONIBLE'
          ORDER BY l.titulo, e.id_ejemplar`),
    all(`SELECT id_gato, nombre
           FROM gato
          WHERE estado_biblioteca = 'ACTIVO'
          ORDER BY nombre`)
  ]);
  res.json({ razas, socios, empleados, alimentos, ejemplares, gatos });
}));

// ---------------------------------------------------------------------
// Tablero
// ---------------------------------------------------------------------
router.get('/dashboard', wrap(async (req, res) => {
  const [kpis, auditoria, sync] = await Promise.all([
    one(`SELECT (SELECT COUNT(*) FROM gato WHERE estado_biblioteca = 'ACTIVO') AS gatos_activos,
                pkg_gatoteca.fn_total_gatos_activos AS gatos_registrados,
                (SELECT COUNT(*) FROM prestamo WHERE fecha_devolucion_real IS NULL) AS prestamos_activos,
                (SELECT COUNT(*) FROM prestamo
                  WHERE fecha_devolucion_real IS NULL
                    AND TRUNC(fecha_devolucion_estimada) < TRUNC(SYSDATE)) AS prestamos_atrasados,
                (SELECT NVL(SUM(monto), 0) FROM multa WHERE pagada = 'N') AS multas_pendientes,
                (SELECT COUNT(*) FROM reporte_gato) AS reportes,
                (SELECT COUNT(*) FROM sincronizacion_nosql WHERE estado = 'PENDIENTE') AS sync_pendientes,
                (SELECT COUNT(*) FROM alimentacion WHERE fecha >= SYSDATE - 30) AS alimentaciones_30d,
                (SELECT NVL(SUM(fn_ef_ingreso_gato(id_gato, 30)), 0) FROM gato) AS ingreso_30d
           FROM dual`),
    all(`SELECT * FROM (
           SELECT 'GATOTECA' AS origen, tabla, operacion, CAST(NULL AS VARCHAR2(10)) AS nivel, usuario,
                  TO_CHAR(fecha, 'YYYY-MM-DD HH24:MI') AS fecha
             FROM aud_gatoteca
            UNION ALL
           SELECT 'EF' AS origen, tabla, operacion, nivel, usuario,
                  TO_CHAR(fecha, 'YYYY-MM-DD HH24:MI') AS fecha
             FROM aud_reporte
            ORDER BY fecha DESC
         ) WHERE ROWNUM <= 8`),
    all(`SELECT id_sync, operacion, estado, TO_CHAR(fecha_creacion, 'YYYY-MM-DD HH24:MI') AS fecha
           FROM sincronizacion_nosql
          ORDER BY id_sync DESC
          FETCH FIRST 5 ROWS ONLY`)
  ]);

  let documentosMongo = null;
  try {
    documentosMongo = await (await getReportes()).countDocuments();
  } catch {
    documentosMongo = null;
  }

  res.json({ kpis, auditoria, sync, documentosMongo });
}));

// ---------------------------------------------------------------------
// Biblioteca: prestamos y multas
// ---------------------------------------------------------------------
router.get('/prestamos', wrap(async (req, res) => {
  const estado = ['ACTIVO', 'ATRASADO', 'DEVUELTO'].includes(req.query.estado)
    ? req.query.estado
    : null;

  const rows = await all(
    `WITH datos AS (
       SELECT p.id_prestamo,
              p.id_socio,
              s.nombre || ' ' || s.apellido AS socio,
              p.id_ejemplar,
              l.titulo AS libro,
              p.id_empleado,
              e.nombre || ' ' || e.apellido AS empleado,
              TO_CHAR(p.fecha_prestamo, 'YYYY-MM-DD') AS fecha_prestamo,
              TO_CHAR(p.fecha_devolucion_estimada, 'YYYY-MM-DD') AS fecha_estimada,
              TO_CHAR(p.fecha_devolucion_real, 'YYYY-MM-DD') AS fecha_real,
              CASE
                WHEN p.fecha_devolucion_real IS NOT NULL THEN 'DEVUELTO'
                WHEN TRUNC(p.fecha_devolucion_estimada) < TRUNC(SYSDATE) THEN 'ATRASADO'
                ELSE 'ACTIVO'
              END AS estado,
              pkg_gatoteca.fn_calcular_multa(p.id_prestamo) AS multa_calculada,
              m.id_multa,
              NVL(m.monto, 0) AS multa_registrada,
              NVL(m.pagada, 'N') AS pagada
         FROM prestamo p
         JOIN socio s ON s.id_socio = p.id_socio
         JOIN empleado e ON e.id_empleado = p.id_empleado
         JOIN ejemplar ej ON ej.id_ejemplar = p.id_ejemplar
         JOIN libro l ON l.id_libro = ej.id_libro
         LEFT JOIN multa m ON m.id_prestamo = p.id_prestamo
     )
     SELECT * FROM datos
      WHERE (:estado IS NULL OR estado = :estado)
      ORDER BY id_prestamo DESC`,
    { estado }
  );
  res.json(rows);
}));

router.post('/prestamos', wrap(async (req, res) => {
  const idSocio = numberParam(req.body.id_socio, 'id_socio');
  const idEjemplar = numberParam(req.body.id_ejemplar, 'id_ejemplar');
  const idEmpleado = numberParam(req.body.id_empleado, 'id_empleado');

  const id = await callReturning(
    `BEGIN pkg_gatoteca.sp_registrar_prestamo(:socio, :ejemplar, :empleado); END;`,
    { socio: idSocio, ejemplar: idEjemplar, empleado: idEmpleado },
    'seq_prestamo'
  );

  const row = await one(
    `SELECT p.id_prestamo,
            s.nombre || ' ' || s.apellido AS socio,
            l.titulo AS libro,
            TO_CHAR(p.fecha_devolucion_estimada, 'YYYY-MM-DD') AS fecha_estimada
       FROM prestamo p
       JOIN socio s ON s.id_socio = p.id_socio
       JOIN ejemplar e ON e.id_ejemplar = p.id_ejemplar
       JOIN libro l ON l.id_libro = e.id_libro
      WHERE p.id_prestamo = :id`,
    { id }
  );

  res.status(201).json({
    mensaje: `Prestamo #${id} registrado. El trigger marco el ejemplar como PRESTADO.`,
    prestamo: row
  });
}));

router.post('/prestamos/:id/devolucion', wrap(async (req, res) => {
  const id = numberParam(req.params.id, 'id_prestamo');
  await call('BEGIN pkg_gatoteca.sp_devolucion_ejemplar(:id); END;', { id });

  const row = await one(
    `SELECT p.id_prestamo,
            TO_CHAR(p.fecha_devolucion_real, 'YYYY-MM-DD') AS fecha_real,
            NVL(m.monto, 0) AS multa,
            NVL(m.pagada, 'N') AS pagada,
            pkg_gatoteca.fn_calcular_multa(p.id_prestamo) AS multa_calculada
       FROM prestamo p
       LEFT JOIN multa m ON m.id_prestamo = p.id_prestamo
      WHERE p.id_prestamo = :id`,
    { id }
  );

  res.json({
    mensaje: row.multa > 0
      ? `Devolucion registrada. Multa generada: $${Number(row.multa).toLocaleString('es-CL')}.`
      : 'Devolucion registrada a tiempo, sin multa.',
    prestamo: row
  });
}));

router.post('/multas/masivo', wrap(async (req, res) => {
  await call('BEGIN pkg_gatoteca.sp_generar_multas_masivo; END;');
  const pendientes = await one(
    `SELECT NVL(SUM(monto), 0) AS monto_pendiente FROM multa WHERE pagada = 'N'`
  );
  res.json({
    mensaje: 'Multas masivas evaluadas. Se recalcularon préstamos vencidos sin devolver.',
    multas_pendientes: pendientes?.monto_pendiente || 0
  });
}));

router.post('/multas/:id/pagar', wrap(async (req, res) => {
  const id = numberParam(req.params.id, 'id_multa');
  const result = await call(
    `UPDATE multa SET pagada = 'S' WHERE id_multa = :id`,
    { id }
  );
  if (result.rowsAffected === 0) {
    throw httpError(404, `No existe la multa ${id}.`);
  }
  res.json({
    mensaje: 'Multa marcada como pagada. El trigger de sentencia registro la auditoria.'
  });
}));

// ---------------------------------------------------------------------
// Alimentacion
// ---------------------------------------------------------------------
router.get('/alimentaciones', wrap(async (req, res) => {
  const rows = await all(
    `SELECT a.id_alimentacion,
            a.id_gato,
            g.nombre AS gato,
            a.id_alimento,
            al.nombre AS alimento,
            al.tipo,
            al.precio,
            a.cantidad,
            a.cantidad * al.precio AS subtotal,
            s.nombre || ' ' || s.apellido AS socio,
            TO_CHAR(a.fecha, 'YYYY-MM-DD HH24:MI') AS fecha
       FROM alimentacion a
       JOIN gato g ON g.id_gato = a.id_gato
       JOIN alimento al ON al.id_alimento = a.id_alimento
       JOIN socio s ON s.id_socio = a.id_socio
      ORDER BY a.id_alimentacion DESC
      FETCH FIRST 40 ROWS ONLY`
  );
  res.json(rows);
}));

router.post('/alimentaciones', wrap(async (req, res) => {
  const idSocio = numberParam(req.body.id_socio, 'id_socio');
  const idGato = numberParam(req.body.id_gato, 'id_gato');
  const idAlimento = numberParam(req.body.id_alimento, 'id_alimento');
  const idEmpleado = numberParam(req.body.id_empleado, 'id_empleado');
  const cantidad = numberParam(req.body.cantidad, 'cantidad');

  const id = await callReturning(
    `BEGIN pkg_gatoteca.sp_registrar_alimentacion(
       :socio, :gato, :alimento, :empleado, :cantidad
     ); END;`,
    {
      socio: idSocio,
      gato: idGato,
      alimento: idAlimento,
      empleado: idEmpleado,
      cantidad
    },
    'seq_alimentacion'
  );

  const row = await one(
    `SELECT a.id_alimentacion,
            g.nombre AS gato,
            al.nombre AS alimento,
            a.cantidad,
            a.cantidad * al.precio AS subtotal
       FROM alimentacion a
       JOIN gato g ON g.id_gato = a.id_gato
       JOIN alimento al ON al.id_alimento = a.id_alimento
      WHERE a.id_alimentacion = :id`,
    { id }
  );

  res.status(201).json({
    mensaje: `Alimentacion #${id} registrada por $${Number(row.subtotal).toLocaleString('es-CL')}. El trigger de sentencia agrego 1 fila de auditoria.`,
    alimentacion: row
  });
}));

// ---------------------------------------------------------------------
// Gatos, salud y funciones PL/SQL
// ---------------------------------------------------------------------
router.get('/gatos', wrap(async (req, res) => {
  const [gatos, patologias] = await Promise.all([
    all(`SELECT g.id_gato,
                g.nombre,
                g.sexo,
                g.color,
                g.estado_biblioteca,
                r.nombre AS raza,
                TO_CHAR(g.fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento,
                TO_CHAR(g.fecha_llegada, 'YYYY-MM-DD') AS fecha_llegada,
                NVL(s.esterilizado, 'N') AS esterilizado,
                s.alergias,
                CASE
                  WHEN s.id_gato IS NULL THEN 'SIN_DATOS'
                  WHEN EXISTS (SELECT 1 FROM patologia_gato p
                                WHERE p.id_gato = g.id_gato AND p.tipo = 'CRONICA') THEN 'CRONICO'
                  WHEN EXISTS (SELECT 1 FROM patologia_gato p
                                WHERE p.id_gato = g.id_gato AND p.estado = 'ACTIVA') THEN 'EN_TRATAMIENTO'
                  ELSE 'SANO'
                END AS estado_salud,
                fn_ef_ingreso_gato(g.id_gato, 30) AS ingreso_30d
           FROM gato g
           JOIN raza r ON r.id_raza = g.id_raza
           LEFT JOIN salud_gato s ON s.id_gato = g.id_gato
          ORDER BY g.id_gato`),
    all(`SELECT id_gato, tipo, nombre, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha, estado
           FROM patologia_gato
          ORDER BY id_gato, fecha DESC`)
  ]);

  const porGato = new Map();
  for (const p of patologias) {
    if (!porGato.has(p.id_gato)) porGato.set(p.id_gato, []);
    porGato.get(p.id_gato).push(p);
  }

  res.json(gatos.map((g) => ({ ...g, patologias: porGato.get(g.id_gato) || [] })));
}));

// Promedio protegido contra ZERO_DIVIDE.
router.get('/promedio-seguro', wrap(async (req, res) => {
  const total = Number(req.query.total ?? 0);
  const cantidad = Number(req.query.cantidad ?? 0);
  if (!Number.isFinite(total) || !Number.isFinite(cantidad)) {
    throw httpError(400, 'total y cantidad deben ser numeros.');
  }
  const row = await one(
    'SELECT pkg_reportes_gatoteca.fn_promedio_seguro(:total, :cantidad) AS promedio FROM dual',
    { total, cantidad }
  );
  res.json({
    fuente: 'pkg_reportes_gatoteca.fn_promedio_seguro',
    total,
    cantidad,
    promedio: Number(row?.promedio) || 0,
    nota: cantidad === 0 ? 'ZERO_DIVIDE controlado; devuelve 0' : 'total / cantidad'
  });
}));

// Funcion que devuelve un RECORD completo por nombre (ORA-20013 / ORA-20014).
router.get('/gatos/buscar/:nombre', wrap(async (req, res) => {
  const nombre = String(req.params.nombre || '').trim();
  if (!nombre) throw httpError(400, 'Debe indicar un nombre.');

  const lineas = await callWithOutput(
    `DECLARE
       r pkg_reportes_gatoteca.t_gato_rec := pkg_reportes_gatoteca.fn_gato_por_nombre(:nombre);
     BEGIN
       DBMS_OUTPUT.PUT_LINE(
         r.id_gato || '|' || r.nombre || '|' || r.nombre_raza || '|' ||
         r.sexo || '|' || TO_CHAR(r.fecha_llegada, 'YYYY-MM-DD') || '|' || r.estado
       );
     END;`,
    { nombre }
  );

  const linea = lineas.find((l) => l.includes('|'));
  if (!linea) throw httpError(500, 'No se pudo leer el RECORD devuelto.');
  const [id_gato, nombreGato, razaGato, sexo, fecha_llegada, estado] = linea.split('|');
  res.json({
    fuente: 'pkg_reportes_gatoteca.fn_gato_por_nombre (RECORD)',
    registro: {
      id_gato: Number(id_gato),
      nombre: nombreGato,
      raza: razaGato,
      sexo,
      fecha_llegada,
      estado
    }
  });
}));

// Demostracion del VARRAY del package: se ejecuta PL/SQL y se leen
// las lineas de DBMS_OUTPUT.
router.get('/gatos/varray/:raza', wrap(async (req, res) => {
  const raza = String(req.params.raza || '').trim();
  if (!raza) throw httpError(400, 'Debe indicar una raza.');

  const lineas = await callWithOutput(
    `DECLARE
       v pkg_reportes_gatoteca.t_gatos_varray := pkg_reportes_gatoteca.fn_gatos_por_raza(:raza);
     BEGIN
       FOR i IN 1 .. v.COUNT LOOP
         DBMS_OUTPUT.PUT_LINE(
           v(i).id_gato || '|' || v(i).nombre || '|' || v(i).nombre_raza || '|' ||
           v(i).sexo || '|' || TO_CHAR(v(i).fecha_llegada, 'YYYY-MM-DD') || '|' || v(i).estado
         );
       END LOOP;
     END;`,
    { raza }
  );

  const gatos = lineas
    .filter((linea) => linea.includes('|'))
    .map((linea) => {
      const [id_gato, nombre, razaGato, sexo, fecha_llegada, estado] = linea.split('|');
      return { id_gato: Number(id_gato), nombre, raza: razaGato, sexo, fecha_llegada, estado };
    });

  res.json({
    fuente: 'pkg_reportes_gatoteca.fn_gatos_por_raza (VARRAY de RECORD)',
    raza,
    total: gatos.length,
    gatos
  });
}));

router.get('/gatos/:id/perfil', wrap(async (req, res) => {
  const id = numberParam(req.params.id, 'id_gato');
  const row = await one(
    'SELECT pkg_reportes_gatoteca.fn_json_perfil_gato(:id) AS perfil FROM dual',
    { id }
  );
  res.json(JSON.parse(row.perfil));
}));

router.post('/gatos/:id/estado', wrap(async (req, res) => {
  const id = numberParam(req.params.id, 'id_gato');
  const estado = String(req.body.estado || '').toUpperCase();
  if (!ESTADOS_GATO.includes(estado)) {
    throw httpError(400, `Estado invalido. Use ${ESTADOS_GATO.join(', ')}.`);
  }
  await call('BEGIN sp_ef_actualizar_estado_gato(:id, :estado); END;', { id, estado });
  res.json({ mensaje: `Gato #${id} actualizado a ${estado}.` });
}));

// ---------------------------------------------------------------------
// Reportes de consumo (Oracle)
// ---------------------------------------------------------------------
router.get('/reportes', wrap(async (req, res) => {
  const rows = await all(
    `SELECT r.id_reporte,
            r.id_gato,
            g.nombre AS gato,
            TO_CHAR(r.periodo_inicio, 'YYYY-MM-DD') AS periodo_inicio,
            TO_CHAR(r.periodo_fin, 'YYYY-MM-DD') AS periodo_fin,
            r.total_porciones,
            r.total_gastado,
            r.num_alimentaciones,
            r.promedio_por_visita,
            r.estado_salud,
            TO_CHAR(r.fecha_generacion, 'YYYY-MM-DD HH24:MI') AS fecha_generacion,
            DBMS_LOB.GETLENGTH(r.payload_json) AS bytes_payload
       FROM reporte_gato r
       JOIN gato g ON g.id_gato = r.id_gato
      ORDER BY r.id_reporte`
  );
  res.json(rows);
}));

router.post('/reportes/generar', wrap(async (req, res) => {
  const inicio = isoDate(req.body.inicio, 'inicio');
  const fin = isoDate(req.body.fin, 'fin');
  const raza = req.body.id_raza ? numberParam(req.body.id_raza, 'id_raza') : null;
  const encolar = Boolean(req.body.encolar);

  await call(
    `BEGIN pkg_reportes_gatoteca.sp_generar_reporte_consumo(
       TO_DATE(:inicio, 'YYYY-MM-DD'),
       TO_DATE(:fin, 'YYYY-MM-DD'),
       :raza
     ); END;`,
    { inicio, fin, raza }
  );

  const generados = await all(
    `SELECT r.id_reporte, r.id_gato, r.total_porciones, r.total_gastado, r.estado_salud
       FROM reporte_gato r
      WHERE r.periodo_inicio = TO_DATE(:inicio, 'YYYY-MM-DD')
        AND r.periodo_fin = TO_DATE(:fin, 'YYYY-MM-DD')
        AND (:raza IS NULL OR EXISTS (
              SELECT 1 FROM gato g
               WHERE g.id_gato = r.id_gato AND g.id_raza = :raza
            ))
      ORDER BY r.id_reporte`,
    { inicio, fin, raza }
  );

  let encolados = 0;
  if (encolar) {
    for (const r of generados) {
      await call('BEGIN pkg_reportes_gatoteca.sp_encolar_reporte(:id); END;', {
        id: r.id_reporte
      });
      encolados += 1;
    }
  }

  res.json({
    mensaje: `Se procesaron ${generados.length} reportes para el periodo ${inicio} a ${fin}.` +
      (encolar ? ` ${encolados} quedaron en cola para MongoDB.` : ''),
    generados,
    encolados
  });
}));

router.get('/reportes/:id/payload', wrap(async (req, res) => {
  const id = numberParam(req.params.id, 'id_reporte');
  const row = await one('SELECT payload_json FROM reporte_gato WHERE id_reporte = :id', { id });
  if (!row) throw httpError(404, `No existe el reporte ${id}.`);
  res.json(JSON.parse(row.payload_json));
}));

router.post('/reportes/:id/encolar', wrap(async (req, res) => {
  const id = numberParam(req.params.id, 'id_reporte');
  await call('BEGIN pkg_reportes_gatoteca.sp_encolar_reporte(:id); END;', { id });
  res.json({ mensaje: `Reporte ${id} encolado en sincronizacion_nosql.` });
}));

// ---------------------------------------------------------------------
// Sincronizacion Oracle -> MongoDB
// ---------------------------------------------------------------------
router.get('/sync', wrap(async (req, res) => {
  const rows = await all(
    `SELECT s.id_sync,
            s.entidad,
            s.id_origen,
            s.operacion,
            s.estado,
            TO_CHAR(s.fecha_creacion, 'YYYY-MM-DD HH24:MI') AS fecha_creacion,
            TO_CHAR(s.fecha_envio, 'YYYY-MM-DD HH24:MI') AS fecha_envio,
            s.mensaje_error,
            DBMS_LOB.GETLENGTH(s.payload_json) AS bytes
       FROM sincronizacion_nosql s
      ORDER BY s.id_sync DESC
      FETCH FIRST 50 ROWS ONLY`
  );
  res.json(rows);
}));

function payloadToDocument(payload, idOrigen) {
  const day = (value) => new Date(`${value}T00:00:00`);
  const id = Number(payload?._id ?? idOrigen);
  return {
    _id: new Int32(id),
    gato: {
      id_gato: new Int32(Number(payload.gato.id_gato)),
      nombre: String(payload.gato.nombre),
      raza: String(payload.gato.raza),
      sexo: String(payload.gato.sexo),
      estado_biblioteca: String(payload.gato.estado_biblioteca)
    },
    periodo: {
      inicio: day(payload.periodo.inicio),
      fin: day(payload.periodo.fin)
    },
    consumo: {
      total_porciones: new Int32(Number(payload.consumo.total_porciones)),
      total_gastado: new Double(Number(payload.consumo.total_gastado)),
      num_alimentaciones: new Int32(Number(payload.consumo.num_alimentaciones)),
      promedio_por_visita: new Double(Number(payload.consumo.promedio_por_visita))
    },
    estado_salud: String(payload.estado_salud),
    detalle_alimentaciones: (payload.detalle_alimentaciones || []).map((d) => ({
      fecha: day(d.fecha),
      alimento: String(d.alimento),
      cantidad: new Int32(Number(d.cantidad)),
      precio: new Double(Number(d.precio)),
      subtotal: new Double(Number(d.subtotal))
    })),
    generado_en: new Date(payload.generado_en),
    sincronizado: true
  };
}

router.post('/sync', wrap(async (req, res) => {
  if (!(await mongoStatus())) {
    throw httpError(503, 'MongoDB no esta disponible. La cola quedo intacta.');
  }

  const pendientes = await all(
    `SELECT id_sync, id_origen, operacion, payload_json
       FROM sincronizacion_nosql
      WHERE estado = 'PENDIENTE'
      ORDER BY id_sync`
  );

  if (pendientes.length === 0) {
    return res.json({ mensaje: 'No hay filas pendientes en la cola.', enviados: 0, errores: 0 });
  }

  const col = await getReportes();
  const resultados = [];

  for (const fila of pendientes) {
    try {
      const payload = JSON.parse(fila.payload_json);

      if (fila.operacion === 'DELETE') {
        await col.deleteOne({ _id: new Int32(Number(fila.id_origen)) });
      } else {
        const doc = payloadToDocument(payload, fila.id_origen);
        await col.replaceOne({ _id: doc._id }, doc, { upsert: true });
      }

      await call(
        `BEGIN pkg_reportes_gatoteca.sp_marcar_sincronizado(:id, 'ENVIADO', NULL); END;`,
        { id: fila.id_sync }
      );
      resultados.push({ id_sync: fila.id_sync, id_origen: fila.id_origen, ok: true });
    } catch (err) {
      const mensaje = String(err?.message || err).slice(0, 400);
      await call(
        `BEGIN pkg_reportes_gatoteca.sp_marcar_sincronizado(:id, 'ERROR', :mensaje); END;`,
        { id: fila.id_sync, mensaje }
      ).catch(() => {});
      resultados.push({
        id_sync: fila.id_sync,
        id_origen: fila.id_origen,
        ok: false,
        error: mensaje
      });
    }
  }

  const enviados = resultados.filter((r) => r.ok).length;
  res.json({
    mensaje: `Sincronizacion ejecutada: ${enviados} enviados, ${resultados.length - enviados} con error.`,
    enviados,
    errores: resultados.length - enviados,
    resultados
  });
}));

// ---------------------------------------------------------------------
// MongoDB: CRUD y agregaciones sobre reportes_consumo
// ---------------------------------------------------------------------
router.get('/mongo/reportes', wrap(async (req, res) => {
  const col = await getReportes();
  const filtro = {};
  if (req.query.estado && ESTADOS_SALUD.includes(req.query.estado)) {
    filtro.estado_salud = req.query.estado;
  }
  if (req.query.q) {
    filtro['gato.nombre'] = { $regex: String(req.query.q), $options: 'i' };
  }
  const docs = await col.find(filtro).sort({ _id: 1 }).limit(200).toArray();
  res.json(docs);
}));

// Coleccion documental EP3, conviviendo con reportes_consumo de la EF.
router.get('/mongo/gatos', wrap(async (req, res) => {
  const db = await getDb();
  const col = db.collection('gatos');
  const [documentos, total, collectionInfo] = await Promise.all([
    col.find({}).sort({ _id: 1 }).limit(200).toArray(),
    col.countDocuments(),
    db.listCollections({ name: 'gatos' }).toArray()
  ]);

  res.json({
    coleccion: 'gatos',
    total,
    documentos,
    validacion: {
      jsonSchema: Boolean(collectionInfo[0]?.options?.validator?.$jsonSchema),
      validationLevel: collectionInfo[0]?.options?.validationLevel || null,
      validationAction: collectionInfo[0]?.options?.validationAction || null
    }
  });
}));

router.post('/mongo/reportes', wrap(async (req, res) => {
  const idGato = numberParam(req.body.id_gato, 'id_gato');
  const inicio = isoDate(req.body.inicio, 'inicio');
  const fin = isoDate(req.body.fin, 'fin');
  const estado = String(req.body.estado_salud || 'SANO').toUpperCase();
  if (!ESTADOS_SALUD.includes(estado)) {
    throw httpError(400, 'Estado de salud invalido.');
  }

  const gato = await one(
    `SELECT g.id_gato, g.nombre, g.sexo, g.estado_biblioteca, r.nombre AS raza
       FROM gato g
       JOIN raza r ON r.id_raza = g.id_raza
      WHERE g.id_gato = :id`,
    { id: idGato }
  );
  if (!gato) throw httpError(404, `No existe el gato ${idGato}.`);

  const col = await getReportes();
  const ultimo = await col.find({}, { projection: { _id: 1 } }).sort({ _id: -1 }).limit(1).toArray();
  const nextId = (ultimo.length ? Number(ultimo[0]._id) : 0) + 1;

  const doc = {
    _id: new Int32(nextId),
    gato: {
      id_gato: new Int32(gato.id_gato),
      nombre: gato.nombre,
      raza: gato.raza,
      sexo: gato.sexo,
      estado_biblioteca: gato.estado_biblioteca
    },
    periodo: {
      inicio: new Date(`${inicio}T00:00:00`),
      fin: new Date(`${fin}T00:00:00`)
    },
    consumo: {
      total_porciones: new Int32(0),
      total_gastado: new Double(0),
      num_alimentaciones: new Int32(0),
      promedio_por_visita: new Double(0)
    },
    estado_salud: estado,
    detalle_alimentaciones: [],
    generado_en: new Date(),
    sincronizado: false,
    origen: 'APP'
  };

  await col.insertOne(doc);
  res.status(201).json({ mensaje: `Documento ${nextId} creado en reportes_consumo.`, documento: doc });
}));

router.patch('/mongo/reportes/:id', wrap(async (req, res) => {
  const id = numberParam(req.params.id, 'id');
  const col = await getReportes();
  const set = {};

  if (req.body.estado_salud !== undefined) {
    const estado = String(req.body.estado_salud).toUpperCase();
    if (!ESTADOS_SALUD.includes(estado)) {
      throw httpError(400, 'Estado de salud invalido.');
    }
    set.estado_salud = estado;
  }
  if (req.body.observaciones !== undefined) {
    set.observaciones = String(req.body.observaciones).slice(0, 500);
  }
  if (req.body.sincronizado !== undefined) {
    set.sincronizado = Boolean(req.body.sincronizado);
  }
  if (Object.keys(set).length === 0) {
    throw httpError(400, 'No hay campos para actualizar.');
  }

  const result = await col.updateOne({ _id: new Int32(id) }, { $set: set });
  if (result.matchedCount === 0) throw httpError(404, `No existe el documento ${id}.`);
  res.json({ mensaje: `Documento ${id} actualizado.`, modificados: result.modifiedCount });
}));

router.delete('/mongo/reportes/:id', wrap(async (req, res) => {
  const id = numberParam(req.params.id, 'id');
  const col = await getReportes();
  const result = await col.deleteOne({ _id: new Int32(id) });
  if (result.deletedCount === 0) throw httpError(404, `No existe el documento ${id}.`);
  res.json({ mensaje: `Documento ${id} eliminado de reportes_consumo.` });
}));

router.get('/mongo/agregaciones', wrap(async (req, res) => {
  const col = await getReportes();
  const [porEstado, topGatos, porAlimento, resumen] = await Promise.all([
    col.aggregate([
      {
        $group: {
          _id: '$estado_salud',
          documentos: { $sum: 1 },
          gasto: { $sum: '$consumo.total_gastado' },
          porciones: { $sum: '$consumo.total_porciones' }
        }
      },
      { $sort: { gasto: -1 } }
    ]).toArray(),
    col.aggregate([
      { $sort: { 'consumo.total_gastado': -1 } },
      { $limit: 5 },
      {
        $project: {
          _id: 0,
          nombre: '$gato.nombre',
          raza: '$gato.raza',
          gasto: '$consumo.total_gastado',
          porciones: '$consumo.total_porciones'
        }
      }
    ]).toArray(),
    col.aggregate([
      { $unwind: '$detalle_alimentaciones' },
      {
        $group: {
          _id: '$detalle_alimentaciones.alimento',
          porciones: { $sum: '$detalle_alimentaciones.cantidad' },
          gasto: { $sum: '$detalle_alimentaciones.subtotal' }
        }
      },
      { $sort: { gasto: -1 } }
    ]).toArray(),
    col.aggregate([
      {
        $group: {
          _id: null,
          documentos: { $sum: 1 },
          gastoTotal: { $sum: '$consumo.total_gastado' },
          porciones: { $sum: '$consumo.total_porciones' },
          promedio: { $avg: '$consumo.promedio_por_visita' }
        }
      },
      { $project: { _id: 0 } }
    ]).toArray()
  ]);

  res.json({
    resumen: resumen[0] || { documentos: 0, gastoTotal: 0, porciones: 0, promedio: 0 },
    porEstado,
    topGatos,
    porAlimento
  });
}));

// ---------------------------------------------------------------------
// Acceso / Seguridad: Oracle + trg_ef_bloqueo_usuario
// ---------------------------------------------------------------------
const AUTH_OBJETOS = [
  'pkg_ef_seguridad.sp_ef_autenticar_usuario',
  'pkg_ef_seguridad.fn_hash_sha256 (privada)',
  'ef_usuarios_sistema',
  'trg_ef_bloqueo_usuario',
  'ef_usuarios_auditoria'
];

async function getAuthUser(username) {
  const limpio = String(username || '').trim();
  if (!limpio) return null;
  const row = await one(
    `SELECT id_usuario, username, rol, intentos_fallidos, estado_cuenta,
            TO_CHAR(fecha_bloqueo, 'YYYY-MM-DD HH24:MI:SS') AS fecha_bloqueo,
            TO_CHAR(ultimo_acceso, 'YYYY-MM-DD HH24:MI:SS') AS ultimo_acceso
       FROM ef_usuarios_sistema
      WHERE UPPER(username) = UPPER(:username)`,
    { username: limpio }
  );
  return row;
}

async function getAuthAudit() {
  return all(
    `SELECT * FROM (
       SELECT id_aud, id_usuario, username, evento, detalle,
              TO_CHAR(fecha, 'YYYY-MM-DD HH24:MI:SS') AS fecha,
              usuario_bd
         FROM ef_usuarios_auditoria
        ORDER BY id_aud DESC
     ) WHERE ROWNUM <= 60`
  );
}

function oracleNum(err) {
  if (Number.isInteger(err?.errorNum)) return err.errorNum;
  const match = String(err?.message || '').match(/ORA-(\d+)/i);
  return match ? Number(match[1]) : null;
}

function loginFail(res, err, username) {
  const num = oracleNum(err);
  const rawMessage = String(err?.message || err?.msg || 'Error Oracle desconocido.');
  const oraCode = num ? `ORA-${num}` : 'SIN_CODIGO_ORA';

  const status =
    num === 20040 ? 404 :
    num === 20041 ? 423 :
    num === 20042 ? 401 :
    num === 20043 ? 400 :
    400;

  const tipo =
    num === 20040 ? 'USUARIO_INEXISTENTE' :
    num === 20041 ? 'CUENTA_BLOQUEADA' :
    num === 20042 ? 'CONTRASENA_INCORRECTA' :
    num === 20043 ? 'CREDENCIALES_VACIAS' :
    'ERROR_AUTENTICACION';

  // Responder con el error exacto de Oracle sin imprimir la contraseña.
  return getAuthUser(username).then((usuario) => {
    const intentos = Number(usuario?.intentos_fallidos || 0);
    const estado = usuario?.estado_cuenta || 'DESCONOCIDA';
    const objetosDisparados = [...AUTH_OBJETOS];
    if (num === 20041 || intentos >= 3 || estado === 'BLOQUEADA') {
      objetosDisparados.push('trg_ef_bloqueo_usuario -> CUENTA_BLOQUEADA');
    }
    if (num === 20042 || num === 20041) {
      objetosDisparados.push('pkg_ef_seguridad.pr_registrar_intento_fallido (privada)');
    }

    res.status(status).json({
      error: {
        code: num,
        oraCode,
        message: rawMessage,
        original_message: rawMessage,
        mensaje: rawMessage,
        tipo,
        intentos_fallidos: intentos,
        intentos_mostrar: `${intentos}/3`,
        estado_cuenta: estado,
        bloqueada: estado === 'BLOQUEADA' || num === 20041,
        fecha_bloqueo: usuario?.fecha_bloqueo || null,
        objeto_disparado: 'pkg_ef_seguridad.sp_ef_autenticar_usuario',
        objetos_disparados: objetosDisparados
      }
    });
  }).catch(() => {
    res.status(status).json({
      error: {
        code: num,
        oraCode,
        message: rawMessage,
        original_message: rawMessage,
        mensaje: rawMessage,
        tipo,
        intentos_fallidos: 0,
        intentos_mostrar: '0/3',
        estado_cuenta: 'DESCONOCIDA',
        objeto_disparado: 'pkg_ef_seguridad.sp_ef_autenticar_usuario',
        objetos_disparados: AUTH_OBJETOS
      }
    });
  });
}

router.post('/auth/login', async (req, res) => {
  const username = String(req.body?.username || req.body?.usuario || '').trim();
  const password = String(req.body?.password || req.body?.clave || req.body?.contrasena || '');

  try {
    const output = await transaction(async (conn) => {
      const binds = {
        username,
        password,
        id_usuario: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        rol: { dir: oracledb.BIND_OUT, type: oracledb.STRING, maxSize: 30 },
        ultimo_acceso: { dir: oracledb.BIND_OUT, type: oracledb.DATE },
        mensaje: { dir: oracledb.BIND_OUT, type: oracledb.STRING, maxSize: 400 }
      };

      const result = await conn.execute(
        `BEGIN pkg_ef_seguridad.sp_ef_autenticar_usuario(
             :username, :password, :id_usuario, :rol, :ultimo_acceso, :mensaje
           ); END;`,
        binds
      );

      const out = result.outBinds || {};
      return {
        id_usuario: out.id_usuario ?? null,
        rol: out.rol ?? null,
        ultimo_acceso: out.ultimo_acceso ?? null,
        mensaje: out.mensaje ?? null
      };
    });

    const usuario = await getAuthUser(username);
    res.json({
      ok: true,
      mensaje: output.mensaje || 'Acceso concedido.',
      usuario: usuario || output,
      objetos_disparados: [
        'pkg_ef_seguridad.sp_ef_autenticar_usuario',
        'pkg_ef_seguridad.fn_hash_sha256 (privada)',
        'pkg_ef_seguridad.fn_construir_usuario_rec (privada)',
        'trg_ef_bloqueo_usuario (UPDATE intentos; no bloquea en login exitoso)',
        'ef_usuarios_sistema',
        'ef_usuarios_auditoria LOGIN_EXITOSO'
      ]
    });
  } catch (err) {
    return loginFail(res, err, username);
  }
});

router.post('/auth/desbloquear', wrap(async (req, res) => {
  const username = String(req.body?.username || req.body?.usuario || '').trim();
  if (!username) throw httpError(400, 'Debe indicar username.');

  await call(
    `BEGIN pkg_ef_seguridad.sp_ef_desbloquear_usuario(:username); END;`,
    { username }
  );

  res.json({
    ok: true,
    mensaje: `Cuenta ${username} desbloqueada. intentos_fallidos=0; estado_cuenta=ACTIVA.`,
    usuario: await getAuthUser(username),
    objetos_disparados: [
      'pkg_ef_seguridad.sp_ef_desbloquear_usuario',
      'trg_ef_bloqueo_usuario (UPDATE intentos; condicion no bloquea)',
      'ef_usuarios_sistema',
      'ef_usuarios_auditoria CUENTA_DESBLOQUEADA'
    ]
  });
}));

router.get('/auth/usuarios', wrap(async (req, res) => {
  const usuarios = await all(
    `SELECT id_usuario, username, rol, intentos_fallidos, estado_cuenta,
            TO_CHAR(fecha_bloqueo, 'YYYY-MM-DD HH24:MI:SS') AS fecha_bloqueo,
            TO_CHAR(ultimo_acceso, 'YYYY-MM-DD HH24:MI:SS') AS ultimo_acceso,
            TO_CHAR(fecha_creacion, 'YYYY-MM-DD HH24:MI') AS fecha_creacion
       FROM ef_usuarios_sistema
      ORDER BY id_usuario`
  );
  res.json(usuarios);
}));

router.get('/auth/auditoria', wrap(async (req, res) => {
  res.json(await getAuthAudit());
}));

router.get('/auth/usuario-rec-vacio', wrap(async (req, res) => {
  const lines = await callWithOutput(
    `DECLARE
       r pkg_ef_seguridad.t_usuario_rec := pkg_ef_seguridad.fn_usuario_rec_vacio();
     BEGIN
       DBMS_OUTPUT.PUT_LINE(
         NVL(r.id_usuario, 0) || '|' || NVL(r.username, '') || '|' ||
         NVL(r.rol, '') || '|' || NVL(r.intentos_fallidos, 0) || '|' ||
         NVL(r.estado_cuenta, '') || '|' || NVL(r.fecha_bloqueo, DATE '1900-01-01') ||
         '|' || NVL(r.ultimo_acceso, DATE '1900-01-01')
       );
     END;`
  );
  const linea = lines.find((l) => l.includes('|'));
  res.json({
    fuente: 'pkg_ef_seguridad.fn_usuario_rec_vacio (sin parámetros)',
    salida_cruda: linea || null,
    registro: linea ? linea.split('|') : null
  });
}));

// ---------------------------------------------------------------------
// Auditoria de triggers
// ---------------------------------------------------------------------
router.get('/auditoria', wrap(async (req, res) => {
  const [gatoteca, ef] = await Promise.all([
    all(`SELECT * FROM (
           SELECT id_aud, tabla, operacion, usuario,
                  TO_CHAR(fecha, 'YYYY-MM-DD HH24:MI:SS') AS fecha
             FROM aud_gatoteca
            ORDER BY id_aud DESC
         ) WHERE ROWNUM <= 40`),
    all(`SELECT * FROM (
           SELECT id_aud, id_reporte, tabla, operacion, nivel, usuario, detalle,
                  TO_CHAR(fecha, 'YYYY-MM-DD HH24:MI:SS') AS fecha
             FROM aud_reporte
            ORDER BY id_aud DESC
         ) WHERE ROWNUM <= 40`)
  ]);
  res.json({ gatoteca, ef });
}));

export default router;
