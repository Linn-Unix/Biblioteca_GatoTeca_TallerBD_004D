/* =====================================================================
   GatoTeca · Frontend SPA (vanilla JS, sin build step)
   Consume la API REST de Express, que ejecuta PL/SQL y MongoDB.
   ===================================================================== */

const API = '/api';

const state = {
  view: 'dashboard',
  bootstrap: null,
  health: null,
  prestamosFiltro: 'TODOS',
  varray: null,
  mongoFiltro: { q: '', estado: '' }
};

const moneyFmt = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0
});
const numFmt = new Intl.NumberFormat('es-CL');

const money = (n) => moneyFmt.format(Number(n) || 0);
const num = (n) => numFmt.format(Number(n) || 0);
const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);

const viewEl = document.getElementById('view');

/* ------------------------------------------------------------------ utils */
const TITLES = {
  dashboard: ['Tablero', 'Resumen del sistema y del flujo Oracle → MongoDB.'],
  prestamos: ['Préstamos', 'Circuito de préstamo, devolución y multas.'],
  alimentacion: ['Alimentación', 'Registro de consumo por gato y control de triggers.'],
  gatos: ['Gatos y salud', 'Ficha de cada gato, estado de salud y funciones PL/SQL.'],
  reportes: ['Reportes de consumo', 'Generación del reporte agregado y payload JSON.'],
  mongo: ['MongoDB', 'reportes_consumo + gatos: CRUD, agregaciones y sincronización.'],
  auditoria: ['Auditoría', 'Evidencia de los triggers de fila y de sentencia.'],
  seguridad: ['Acceso / Seguridad', 'Login Oracle; trg_ef_bloqueo_usuario tras 3 intentos fallidos.']
};

const DB_TRACE = {
  dashboard: [
    'pkg_gatoteca.fn_total_gatos_activos',
    'fn_ef_ingreso_gato',
    'prestamo', 'multa', 'reporte_gato', 'sincronizacion_nosql',
    'aud_gatoteca', 'aud_reporte', 'reportes_consumo.countDocuments',
    'condición gato.estado_biblioteca=ACTIVO'
  ],
  prestamos: [
    'pkg_gatoteca.sp_registrar_prestamo',
    'pkg_gatoteca.sp_devolucion_ejemplar',
    'pkg_gatoteca.fn_calcular_multa',
    'pkg_gatoteca.registrar_multa (privada)',
    'pkg_gatoteca.sp_generar_multas_masivo',
    'trg_prestamo_bir', 'trg_prestamo_estado_ejemplar', 'trg_multa_aud_stmt',
    'prestamo', 'ejemplar', 'multa', 'aud_gatoteca',
    'POST /api/prestamos', 'POST /api/prestamos/:id/devolucion', 'POST /api/multas/:id/pagar'
  ],
  alimentacion: [
    'pkg_gatoteca.sp_registrar_alimentacion',
    'pkg_gatoteca.fn_total_alimentacion (privada)',
    'trg_ef_alimentacion_sentencia',
    'aud_reporte', 'alimentacion', 'alimento',
    'POST /api/alimentaciones'
  ],
  gatos: [
    'pkg_reportes_gatoteca.fn_gatos_por_raza',
    'pkg_reportes_gatoteca.fn_gato_por_nombre',
    'pkg_reportes_gatoteca.fn_promedio_seguro',
    'pkg_reportes_gatoteca.fn_json_perfil_gato',
    'sp_ef_actualizar_estado_gato',
    'fn_ef_ingreso_gato',
    't_gato_rec', 't_gatos_varray', 'c_gatos',
    'salud_gato', 'patologia_gato', 'gato.estado_biblioteca'
  ],
  reportes: [
    'pkg_reportes_gatoteca.sp_generar_reporte_consumo',
    'pkg_reportes_gatoteca.c_gatos', 'pkg_reportes_gatoteca.c_consumo',
    'pkg_reportes_gatoteca.t_gato_rec', 'pkg_reportes_gatoteca.t_gatos_varray',
    'pkg_reportes_gatoteca.fn_promedio (privada)',
    'pkg_reportes_gatoteca.fn_estado_salud (privada)',
    'pkg_reportes_gatoteca.sp_encolar_reporte',
    'trg_ef_reporte_fila', 'reporte_gato', 'sincronizacion_nosql',
    'POST /api/reportes/generar', 'GET /api/reportes/:id/payload'
  ],
  mongo: [
    'MongoDB.reportes_consumo', 'MongoDB.gatos',
    '$jsonSchema validationLevel=strict validationAction=error',
    'uq_gato_periodo', 'ix_estado_salud', 'ix_raza',
    'insertOne', 'find', 'updateOne', 'deleteOne', 'aggregate',
    'replaceOne upsert', 'deleteOne sync',
    'sp_marcar_sincronizado', 'sincronizacion_nosql ENVIADO/ERROR',
    'scripts/01_primer_insert.mongodb.js',
    'scripts/02_gatoteca_crud_completo.mongodb.js',
    'scripts/03_ef_reportes_crud.mongodb.js'
  ],
  auditoria: [
    'aud_gatoteca', 'aud_reporte',
    'trg_prestamo_bir', 'trg_prestamo_estado_ejemplar', 'trg_multa_aud_stmt',
    'trg_ef_reporte_fila FILA', 'trg_ef_alimentacion_sentencia SENTENCIA',
    'INSERT', 'UPDATE', 'DELETE'
  ],
  seguridad: [
    'pkg_ef_seguridad.sp_ef_autenticar_usuario',
    'pkg_ef_seguridad.sp_ef_desbloquear_usuario',
    'pkg_ef_seguridad.fn_usuario_rec_vacio',
    'pkg_ef_seguridad.fn_crear_usuario_rec',
    'pkg_ef_seguridad.fn_construir_usuario_rec (privada)',
    'pkg_ef_seguridad.pr_registrar_intento_fallido (privada)',
    'pkg_ef_seguridad.pr_auditar_autonomo (privada)',
    'trg_ef_bloqueo_usuario FOR EACH ROW',
    'ef_usuarios_sistema', 'ef_usuarios_auditoria',
    'ORA-20040', 'ORA-20041', 'ORA-20042'
  ]
};

function setDbTrace(objects) {
  const el = document.getElementById('db-trace');
  if (!el) return;
  el.open = false;
  const list = objects?.length ? objects : ['Consulta sin objeto identificado'];
  el.querySelector('.trace-content').innerHTML = `
    <span class="trace-items">${list.map((obj) => `<code>${esc(obj)}</code>`).join('')}</span>
  `;
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function soloFecha(value) {
  if (!value) return '—';
  if (typeof value === 'string') return value.slice(0, 10);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().slice(0, 10);
}

function fechaHora(value) {
  if (!value) return '—';
  const raw = String(value);
  const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return raw;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date).map(({ type, value: part }) => [type, part]));
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Error ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function toast(message, type = 'ok', title) {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<div><b>${esc(title || (type === 'error' ? 'Error' : 'Listo'))}</b>${esc(message)}</div>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all .25s ease';
    setTimeout(() => el.remove(), 260);
  }, type === 'error' ? 6500 : 4200);
}

function badge(text, kind = 'neutral', extraClass = '') {
  return `<span class="badge ${kind} ${extraClass}">${esc(text)}</span>`;
}

function saludBadge(estado) {
  const map = {
    SANO: ['ok', 'Sano'],
    EN_TRATAMIENTO: ['warn', 'En tratamiento'],
    CRONICO: ['danger', 'Crónico'],
    SIN_DATOS: ['neutral', 'Sin datos']
  };
  const [kind, label] = map[estado] || ['neutral', estado || 'Sin datos'];
  return badge(label, kind);
}

function gatoBadge(estado) {
  const map = { ACTIVO: 'ok', ADOPTADO: 'info', FALLECIDO: 'neutral' };
  return badge(estado || '—', map[estado] || 'neutral');
}

function gatoAvatarTone(color) {
  const normalized = String(color || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/(carey|tortie|tortuga)/.test(normalized)) return 'tortie';
  if (/(naran|anaran|orange|ginger|roj)/.test(normalized)) return 'orange';
  if (/(blanc|white|crema)/.test(normalized)) return 'white';
  if (/(negr|black|oscuro)/.test(normalized)) return 'black';
  if (/(gris|gray|grey|plom)/.test(normalized)) return 'gray';
  return 'neutral';
}

// Fotos opcionales: app/public/img/gatos/<nombre-del-gato>.jpg|.jpeg|.png|.webp
// Si no hay archivo, se mantiene la inicial del gato.
const FOTO_EXTS = ['jpg', 'jpeg', 'png', 'webp'];

function gatoFotoSlug(nombre) {
  // La ñ se conserva (Ñaña ≠ Nana); el resto de tildes se quitan.
  return String(nombre || '').toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'ñ').trim()
    .replace(/[^a-z0-9ñ]+/g, '-').replace(/^-|-$/g, '');
}

function gatoFotoError(img) {
  const next = Number(img.dataset.ext || 0) + 1;
  if (next < FOTO_EXTS.length) {
    img.dataset.ext = next;
    img.src = `/img/gatos/${encodeURIComponent(img.dataset.slug)}.${FOTO_EXTS[next]}`;
  } else {
    img.remove();
  }
}
window.gatoFotoError = gatoFotoError;

function gatoAvatar(nombre, color, extraClass = '') {
  const slug = gatoFotoSlug(nombre);
  const img = slug
    ? `<img class="cat-photo" alt="${esc(nombre)}" src="/img/gatos/${encodeURIComponent(slug)}.jpg" data-slug="${slug}" data-ext="0" onerror="gatoFotoError(this)" />`
    : '';
  return `<div class="cat-avatar cat-avatar-${gatoAvatarTone(color)} ${extraClass}">${esc((nombre || '?').charAt(0))}${img}</div>`;
}

function operacionBadge(op) {
  const map = { INSERT: 'ok', UPDATE: 'warn', DELETE: 'danger' };
  return badge(op, map[op] || 'neutral');
}

function estadoPrestamoBadge(estado) {
  const map = { ACTIVO: 'info', ATRASADO: 'danger', DEVUELTO: 'ok' };
  return badge(estado, map[estado] || 'neutral');
}

function emptyRow(cols, text = 'Sin registros para mostrar.') {
  return `<tr><td colspan="${cols}"><div class="table-empty">${esc(text)}</div></td></tr>`;
}

function errorView(err) {
  return `<div class="error-card"><strong>No se pudo cargar la información.</strong><br />${esc(err.message)}</div>`;
}

function loading() {
  viewEl.innerHTML = '<div class="loading-card">Cargando información…</div>';
}

/* ------------------------------------------------------------------ modal */
function closeModal() {
  const root = document.getElementById('modal-root');
  root.innerHTML = '';
  document.body.style.overflow = '';
}

function openModal({ title, subtitle, body, submitText = 'Guardar', danger = false, wide = false, onSubmit }) {
  const root = document.getElementById('modal-root');
  document.body.style.overflow = 'hidden';
  root.innerHTML = `
    <div class="modal-overlay" data-modal-overlay>
      <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <form id="modal-form">
          <div class="modal-head">
            <div>
              <h3>${esc(title)}</h3>
              ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
            </div>
            <button type="button" class="modal-close" data-modal-close aria-label="Cerrar">×</button>
          </div>
          <div class="modal-body">${body}</div>
          <div class="modal-foot">
            <button type="button" class="btn btn-ghost" data-modal-close>Cancelar</button>
            <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${esc(submitText)}</button>
          </div>
        </form>
      </div>
    </div>`;

  const overlay = root.querySelector('[data-modal-overlay]');
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay) closeModal();
  });
  root.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', closeModal));

  root.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submit = e.target.querySelector('button[type="submit"]');
    const original = submit.textContent;
    submit.disabled = true;
    submit.textContent = 'Procesando…';
    try {
      await onSubmit(new FormData(e.target));
      closeModal();
    } catch (err) {
      toast(err.message, 'error');
      submit.disabled = false;
      submit.textContent = original;
    }
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

/* ------------------------------------------------------------------ router */
const navItems = [...document.querySelectorAll('.nav-item')];

function markNav(view) {
  navItems.forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  const [title, subtitle] = TITLES[view] || TITLES.dashboard;
  document.getElementById('page-title').textContent = title;
  document.getElementById('page-subtitle').textContent = subtitle;
  setDbTrace(DB_TRACE[view] || DB_TRACE.dashboard);
}

const RENDERERS = {
  dashboard: renderDashboard,
  prestamos: renderPrestamos,
  alimentacion: renderAlimentacion,
  gatos: renderGatos,
  reportes: renderReportes,
  mongo: renderMongo,
  auditoria: renderAuditoria,
  seguridad: renderSeguridad
};

async function showView(view) {
  if (!RENDERERS[view]) view = 'dashboard';
  state.view = view;
  markNav(view);
  if (view === 'gatos' && !state.varray) state.varray = null;
  loading();
  await RENDERERS[view]();
}

function navigate(view) {
  if (state.view === view) {
    showView(view);
    return;
  }
  location.hash = `#${view}`;
}

window.addEventListener('hashchange', () => {
  showView(location.hash.replace('#', '') || 'dashboard');
});

/* ------------------------------------------------------------------ health */
async function loadHealth() {
  try {
    const h = await api('/health');
    state.health = h;
    document.querySelector('[data-db="oracle"]').className = `dot ${h.oracle ? 'ok' : 'bad'}`;
    document.querySelector('[data-db="mongo"]').className = `dot ${h.mongo ? 'ok' : 'bad'}`;
  } catch {
    document.querySelectorAll('.db-status .dot').forEach((d) => (d.className = 'dot bad'));
  }
}

async function loadBootstrap(force = false) {
  if (state.bootstrap && !force) return state.bootstrap;
  state.bootstrap = await api('/bootstrap');
  return state.bootstrap;
}

/* ------------------------------------------------------------------ dashboard */
async function renderDashboard() {
  try {
    const [data, bootstrap] = await Promise.all([api('/dashboard'), loadBootstrap()]);
    if (state.view !== 'dashboard') return;
    const k = data.kpis || {};
    const pendientes = Number(k.sync_pendientes) || 0;

    viewEl.innerHTML = `
      <div class="stat-grid dashboard-kpis">
        ${stat('Gatos activos', num(k.gatos_activos), 'estado_biblioteca = ACTIVO', 'ok')}
        ${stat('Gatos registrados', num(k.gatos_registrados), 'pkg_gatoteca.fn_total_gatos_activos', 'ok')}
        ${stat('Préstamos activos', num(k.prestamos_activos), `${num(k.prestamos_atrasados)} atrasados`, 'info')}
        ${stat('Multas pendientes', money(k.multas_pendientes), 'por cobrar', 'accent')}
        ${stat('Ingreso 30 días', money(k.ingreso_30d), 'fn_ef_ingreso_gato', 'purple')}
        ${stat('Reportes Oracle', num(k.reportes), `${num(k.alimentaciones_30d)} alimentaciones (30 d)`, '')}
        ${stat('Documentos MongoDB', data.documentosMongo === null ? '—' : num(data.documentosMongo), 'colección reportes_consumo', 'ok')}
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Flujo Oracle → MongoDB</div>
              <div class="card-sub">El reporte se calcula con PL/SQL, se encola y luego se carga en Atlas.</div>
            </div>
            ${pendientes > 0 ? badge(`${pendientes} pendientes`, 'warn') : badge('Cola al día', 'ok')}
          </div>
          <div class="card-body">
            <div class="flow">
              <div class="flow-node"><b>Oracle XE</b><span>${num(k.reportes)} reportes</span></div>
              <div class="flow-arrow">→</div>
              <div class="flow-node ${pendientes > 0 ? 'hot' : ''}"><b>sincronizacion_nosql</b><span>${num(pendientes)} pendientes</span></div>
              <div class="flow-arrow">→</div>
              <div class="flow-node"><b>MongoDB Atlas</b><span>${data.documentosMongo === null ? 'sin conexión' : `${num(data.documentosMongo)} documentos`}</span></div>
            </div>
            <div class="divider"></div>
            <div class="toolbar">
              <div class="legend">
                <span><i style="background:var(--ok)"></i> Flujo operativo</span>
                <span><i style="background:var(--accent)"></i> Cola pendiente</span>
              </div>
              <div class="card-actions">
                <button class="btn btn-ghost btn-sm" data-action="go" data-view="reportes">Generar reportes</button>
                <button class="btn btn-primary btn-sm" data-action="sync" ${pendientes === 0 ? 'disabled' : ''}>Sincronizar ahora</button>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Accesos rápidos</div>
              <div class="card-sub">Cada acción ejecuta un objeto de base de datos real.</div>
            </div>
          </div>
          <div class="card-body">
            <div class="cat-grid" style="grid-template-columns:1fr 1fr">
              <button class="btn btn-ghost" data-action="go" data-view="prestamos">+ Préstamo</button>
              <button class="btn btn-ghost" data-action="go" data-view="alimentacion">+ Alimentación</button>
              <button class="btn btn-ghost" data-action="go" data-view="gatos">Ver gatos</button>
              <button class="btn btn-ghost" data-action="go" data-view="mongo">Abrir MongoDB</button>
            </div>
            <div class="divider"></div>
            <div class="info-strip">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
              <span>Usuario Oracle: <strong>${esc('GatoTecaDeveloper')}</strong> · ${esc(bootstrap.ejemplares.length)} ejemplares disponibles · ${esc(bootstrap.razas.length)} razas.</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Últimos eventos de auditoría</div>
            <div class="card-sub">Registrados automáticamente por los triggers de fila y de sentencia.</div>
          </div>
          <button class="btn btn-ghost btn-sm" data-action="go" data-view="auditoria">Ver todo</button>
        </div>
        <div class="card-body tight">
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>Origen</th><th>Tabla</th><th>Operación</th><th>Nivel</th><th>Usuario</th><th>Fecha</th></tr></thead>
              <tbody>
                ${(data.auditoria || []).length
                  ? data.auditoria.map((a) => `
                    <tr>
                      <td>${badge(a.origen === 'EF' ? 'EF' : 'EP2', a.origen === 'EF' ? 'purple' : 'info')}</td>
                      <td class="cell-main">${esc(a.tabla)}</td>
                      <td>${operacionBadge(a.operacion)}</td>
                      <td>${a.nivel ? badge(a.nivel, a.nivel === 'FILA' ? 'info' : 'purple') : badge('FILA', 'info')}</td>
                      <td class="mono">${esc(a.usuario)}</td>
                      <td class="muted nowrap">${esc(a.fecha)}</td>
                    </tr>`).join('')
                  : emptyRow(6, 'Aún no hay eventos. Registra un préstamo o una alimentación.')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    viewEl.innerHTML = errorView(err);
  }
}

function stat(label, value, hint, tone = '', small = false) {
  return `<div class="stat ${tone}">
    <div class="stat-label">${esc(label)}</div>
    <div class="stat-value ${small ? 'small' : ''}">${value}</div>
    <div class="stat-hint">${esc(hint || '')}</div>
  </div>`;
}

/* ------------------------------------------------------------------ prestamos */
async function renderPrestamos() {
  try {
    const [prestamos, bootstrap] = await Promise.all([
      api(`/prestamos${state.prestamosFiltro !== 'TODOS' ? `?estado=${state.prestamosFiltro}` : ''}`),
      loadBootstrap()
    ]);
    if (state.view !== 'prestamos') return;

    viewEl.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Circuito de préstamos</div>
            <div class="card-sub">Registrar y devolver ejecuta <span class="mono">pkg_gatoteca</span>; el trigger mantiene el estado del ejemplar.</div>
          </div>
          <div class="card-actions">
            <button class="btn btn-ghost" data-action="multas-masivo">Generar multas vencidas</button>
            <button class="btn btn-primary" data-action="nuevo-prestamo">+ Nuevo préstamo</button>
          </div>
        </div>
        <div class="card-body">
          <div class="toolbar">
            <div class="chips">
              ${['TODOS', 'ACTIVO', 'ATRASADO', 'DEVUELTO'].map((e) => `
                <button class="chip ${state.prestamosFiltro === e ? 'active' : ''}" data-action="filtrar-prestamos" data-estado="${e}">
                  ${e === 'TODOS' ? 'Todos' : e.charAt(0) + e.slice(1).toLowerCase()}
                </button>`).join('')}
            </div>
            <div class="legend">
              <span><i style="background:var(--info)"></i> Activo</span>
              <span><i style="background:var(--danger)"></i> Atrasado</span>
              <span><i style="background:var(--ok)"></i> Devuelto</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-body tight">
          <div class="table-wrap">
            <table class="data">
              <thead>
                <tr><th>#</th><th>Libro</th><th>Socio</th><th>Entrega</th><th>Devolución</th><th>Estado</th><th class="num">Multa</th><th></th></tr>
              </thead>
              <tbody>
                ${prestamos.length ? prestamos.map((p) => `
                  <tr>
                    <td class="mono">${p.id_prestamo}</td>
                    <td><div class="cell-main">${esc(p.libro)}</div><div class="cell-sub">Ejemplar ${esc(p.id_ejemplar)} · ${esc(p.empleado)}</div></td>
                    <td>${esc(p.socio)}</td>
                    <td class="nowrap">${esc(p.fecha_prestamo)}</td>
                    <td class="nowrap">${esc(p.fecha_estimada)}${p.fecha_real ? `<div class="cell-sub">real: ${esc(p.fecha_real)}</div>` : ''}</td>
                    <td>${estadoPrestamoBadge(p.estado)}</td>
                    <td class="num">
                      ${Number(p.multa_calculada) > 0
                        ? `<strong>${money(p.multa_calculada)}</strong>${p.id_multa ? `<div class="cell-sub">${p.pagada === 'S' ? 'pagada' : 'pendiente'}</div>` : ''}`
                        : '<span class="muted">—</span>'}
                    </td>
                    <td class="right nowrap">
                      ${p.estado !== 'DEVUELTO'
                        ? `<button class="btn btn-primary btn-sm" data-action="devolver" data-id="${p.id_prestamo}">Devolver</button>`
                        : (p.id_multa && p.pagada === 'N'
                          ? `<button class="btn btn-ghost btn-sm" data-action="pagar-multa" data-id="${p.id_multa}">Pagar multa</button>`
                          : '<span class="muted">—</span>')}
                    </td>
                  </tr>`).join('') : emptyRow(8, 'No hay préstamos con este filtro.')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="info-strip">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2v4"/><path d="m16.2 7.8 2.9-2.9"/><path d="M18 12h4"/><path d="m16.2 16.2 2.9 2.9"/><path d="M12 18v4"/><path d="m4.9 19.1 2.9-2.9"/><path d="M2 12h4"/><path d="m4.9 4.9 2.9 2.9"/></svg>
        <span><strong>Trigger de fila:</strong> al insertar un préstamo el ejemplar pasa a PRESTADO; al devolverlo vuelve a DISPONIBLE. La multa se calcula con <strong>fn_calcular_multa</strong> a $500 por día de atraso.</span>
      </div>
    `;
  } catch (err) {
    viewEl.innerHTML = errorView(err);
  }
}

function modalNuevoPrestamo() {
  const b = state.bootstrap;
  if (!b) return toast('Catálogos no disponibles.', 'error');
  openModal({
    title: 'Registrar préstamo',
    subtitle: 'Ejecuta pkg_gatoteca.sp_registrar_prestamo y el trigger trg_prestamo_estado_ejemplar.',
    submitText: 'Registrar préstamo',
    body: `
      <div class="form-grid">
        <div class="field span-2">
          <label>Socio</label>
          <select name="id_socio" required>
            ${b.socios.map((s) => `<option value="${s.id_socio}">${esc(s.nombre)} ${esc(s.apellido)} · ${esc(s.rut)}</option>`).join('')}
          </select>
        </div>
        <div class="field span-2">
          <label>Ejemplar disponible</label>
          <select name="id_ejemplar" required>
            ${b.ejemplares.length
              ? b.ejemplares.map((e) => `<option value="${e.id_ejemplar}">#${e.id_ejemplar} · ${esc(e.titulo)} (${esc(e.ubicacion || 'sin ubicación')})</option>`).join('')
              : '<option value="">No hay ejemplares disponibles</option>'}
          </select>
        </div>
        <div class="field span-2">
          <label>Empleado responsable</label>
          <select name="id_empleado" required>
            ${b.empleados.map((e) => `<option value="${e.id_empleado}">${esc(e.nombre)} ${esc(e.apellido)} · ${esc(e.cargo)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="info-strip mt-16">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
        <span>Plazo automático: 7 días. Si el ejemplar no está disponible, la app responde <span class="mono">ORA-20013</span>; el trigger <span class="mono">trg_prestamo_bir</span> protege la inserción en la base.</span>
      </div>`,
    onSubmit: async (fd) => {
      const r = await api('/prestamos', {
        method: 'POST',
        body: JSON.stringify({
          id_socio: Number(fd.get('id_socio')),
          id_ejemplar: Number(fd.get('id_ejemplar')),
          id_empleado: Number(fd.get('id_empleado'))
        })
      });
      toast(r.mensaje, 'ok', 'Préstamo registrado');
      await renderPrestamos();
    }
  });
}

function modalDevolver(id) {
  openModal({
    title: `Devolver préstamo #${id}`,
    subtitle: 'Ejecuta pkg_gatoteca.sp_devolucion_ejemplar y calcula la multa si corresponde.',
    submitText: 'Confirmar devolución',
    body: `
      <div class="info-strip">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 1 0 9-9"/><path d="M3 3v6h6"/></svg>
        <span>La devolución se registra con la fecha de hoy. Si hay atraso se inserta o actualiza la multa (<strong>$500 por día</strong>).</span>
      </div>`,
    onSubmit: async () => {
      const r = await api(`/prestamos/${id}/devolucion`, { method: 'POST', body: '{}' });
      toast(r.mensaje, 'ok', 'Devolución registrada');
      await renderPrestamos();
    }
  });
}

/* ------------------------------------------------------------------ alimentacion */
async function renderAlimentacion() {
  try {
    const [alimentaciones, bootstrap] = await Promise.all([api('/alimentaciones'), loadBootstrap()]);
    if (state.view !== 'alimentacion') return;

    const precios = Object.fromEntries(bootstrap.alimentos.map((a) => [a.id_alimento, Number(a.precio)]));

    viewEl.innerHTML = `
      <div class="grid-2 feeding-grid">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Registrar alimentación</div>
              <div class="card-sub"><span class="mono">pkg_gatoteca.sp_registrar_alimentacion</span> · valida socio, gato, alimento y porciones (1–5).</div>
            </div>
          </div>
          <div class="card-body">
            <form data-form="alimentacion">
              <div class="form-grid">
                <div class="field">
                  <label>Gato</label>
                  <select name="id_gato" required>
                    ${bootstrap.gatos.map((g) => `<option value="${g.id_gato}">${esc(g.nombre)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label>Alimento</label>
                  <select name="id_alimento" data-live="alim" required>
                    ${bootstrap.alimentos.map((a) => `<option value="${a.id_alimento}" data-precio="${a.precio}">${esc(a.nombre)} · ${money(a.precio)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label>Cantidad de porciones</label>
                  <input type="number" name="cantidad" min="1" max="5" value="1" data-live="alim" required />
                  <span class="hint">Máximo 5 por visita.</span>
                </div>
                <div class="field">
                  <label>Socio</label>
                  <select name="id_socio" required>
                    ${bootstrap.socios.map((s) => `<option value="${s.id_socio}">${esc(s.nombre)} ${esc(s.apellido)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label>Empleado</label>
                  <select name="id_empleado" required>
                    ${bootstrap.empleados.map((e) => `<option value="${e.id_empleado}">${esc(e.nombre)} ${esc(e.apellido)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label>Total estimado</label>
                  <div class="flow-node" id="alim-preview" style="min-width:0"><b>—</b><span>precio × porciones</span></div>
                </div>
              </div>
              <div class="form-actions">
                <button class="btn btn-primary" type="submit">Registrar alimentación</button>
                <span class="muted" style="font-size:12px">El trigger de sentencia agrega 1 fila de auditoría.</span>
              </div>
            </form>
          </div>
        </div>

        <details class="card feeding-help">
          <summary class="feeding-help-summary">
            <span>
              <span class="card-title">¿Qué ocurre al registrar?</span>
              <span class="card-sub">Trazabilidad del proceso.</span>
            </span>
            <span class="trace-chevron" aria-hidden="true">⌄</span>
          </summary>
          <div class="card-body">
            <div class="flow" style="flex-direction:column;align-items:stretch">
              <div class="flow-node"><b>1 · Validaciones</b><span>Existencias y rango 1–5 con excepciones ORA-20001 a ORA-20006.</span></div>
              <div class="flow-node"><b>2 · INSERT en alimentacion</b><span>Secuencia seq_alimentacion y cálculo con fn_total_alimentacion.</span></div>
              <div class="flow-node hot"><b>3 · Trigger de sentencia</b><span>trg_ef_alimentacion_sentencia registra 1 evento en aud_reporte.</span></div>
            </div>
            <div class="divider"></div>
            <div class="stat-inline">
              <div><b>${num(alimentaciones.length)}</b> registros recientes</div>
              <div><b>${money(alimentaciones.reduce((s, a) => s + Number(a.subtotal || 0), 0))}</b> consumo listado</div>
            </div>
          </div>
        </details>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Últimas alimentaciones</div>
            <div class="card-sub">Detalle de consumo con subtotal calculado en Oracle.</div>
          </div>
        </div>
        <div class="card-body tight">
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>#</th><th>Gato</th><th>Alimento</th><th>Socio</th><th class="num">Porciones</th><th class="num">Precio</th><th class="num">Subtotal</th><th>Fecha</th></tr></thead>
              <tbody>
                ${alimentaciones.length ? alimentaciones.map((a) => `
                  <tr>
                    <td class="mono">${a.id_alimentacion}</td>
                    <td class="cell-main">${esc(a.gato)}</td>
                    <td>${esc(a.alimento)} <span class="badge no-dot neutral">${esc(a.tipo)}</span></td>
                    <td>${esc(a.socio)}</td>
                    <td class="num">${num(a.cantidad)}</td>
                    <td class="num">${money(a.precio)}</td>
                    <td class="num"><strong>${money(a.subtotal)}</strong></td>
                    <td class="muted nowrap">${esc(a.fecha)}</td>
                  </tr>`).join('') : emptyRow(8)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    updateAlimPreview(precios);
  } catch (err) {
    viewEl.innerHTML = errorView(err);
  }
}

function updateAlimPreview(precios) {
  const form = document.querySelector('form[data-form="alimentacion"]');
  if (!form) return;
  const idAlimento = Number(form.querySelector('[name="id_alimento"]')?.value);
  const cantidad = Number(form.querySelector('[name="cantidad"]')?.value) || 0;
  const precio = precios?.[idAlimento] ?? 0;
  const box = document.getElementById('alim-preview');
  if (box) {
    box.innerHTML = `<b>${money(precio * cantidad)}</b><span>${money(precio)} × ${cantidad} porción(es)</span>`;
  }
}

/* ------------------------------------------------------------------ gatos */
async function renderGatos() {
  try {
    const [gatos, bootstrap] = await Promise.all([api('/gatos'), loadBootstrap()]);
    if (state.view !== 'gatos') return;

    viewEl.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Funciones PL/SQL sobre gatos</div>
              <div class="card-sub">El VARRAY de RECORD se ejecuta en Oracle y se lee por DBMS_OUTPUT.</div>
            </div>
            ${badge('t_gatos_varray', 'purple')}
          </div>
          <div class="card-body">
            <form data-form="varray" class="toolbar">
              <div class="flex gap-8 items-center wrap">
                <div class="field">
                  <label>Raza</label>
                  <select name="raza">
                    ${bootstrap.razas.map((r) => `<option value="${esc(r.nombre)}" ${r.nombre === 'Mestizo' ? 'selected' : ''}>${esc(r.nombre)}</option>`).join('')}
                  </select>
                </div>
                <button class="btn btn-primary" type="submit" style="margin-top:18px">Ejecutar VARRAY</button>
              </div>
            </form>
            <div id="varray-result" class="mt-16">${renderVarrayResult()}</div>
            <div class="divider"></div>
            <form data-form="buscar-gato" class="toolbar">
              <div class="flex gap-8 items-center wrap">
                <div class="field">
                  <label>Buscar por nombre (RECORD)</label>
                  <input type="text" name="nombre" placeholder="Ej. Nana" required style="min-width:200px" />
                </div>
                <button class="btn btn-ghost" type="submit" style="margin-top:18px">Buscar gato</button>
              </div>
            </form>
            <div id="buscar-result" class="mt-16"></div>
            <div class="divider"></div>
            <form data-form="promedio-seguro" class="toolbar">
              <div class="flex gap-8 items-center wrap">
                <div class="field">
                  <label>Total</label>
                  <input type="number" name="total" value="100" required style="min-width:110px" />
                </div>
                <div class="field">
                  <label>Cantidad</label>
                  <input type="number" name="cantidad" value="0" required style="min-width:110px" />
                </div>
                <button class="btn btn-ghost" type="submit" style="margin-top:18px">Promedio seguro</button>
              </div>
            </form>
            <div id="promedio-result" class="mt-12 muted" style="font-size:12px"><code>fn_promedio_seguro</code> captura <code>ZERO_DIVIDE</code>.</div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Estado del plantel</div>
              <div class="card-sub">Resumen calculado con funciones y tablas de salud.</div>
            </div>
          </div>
          <div class="card-body">
            <div class="stat-grid" style="grid-template-columns:1fr 1fr">
              ${stat('Activos', num(gatos.filter((g) => g.estado_biblioteca === 'ACTIVO').length), 'estado_biblioteca', 'ok')}
              ${stat('Con patologías', num(gatos.filter((g) => g.patologias.length > 0).length), 'tabla patologia_gato', 'accent')}
              ${stat('Crónicos', num(gatos.filter((g) => g.estado_salud === 'CRONICO').length), 'tipo CRONICA', 'purple')}
              ${stat('Ingreso 30 d', money(gatos.reduce((s, g) => s + Number(g.ingreso_30d || 0), 0)), 'fn_ef_ingreso_gato', 'info')}
            </div>
            <div class="legend mt-16">
              <span><i style="background:var(--ok)"></i> Sano</span>
              <span><i style="background:var(--accent)"></i> En tratamiento</span>
              <span><i style="background:var(--danger)"></i> Crónico</span>
              <span><i style="background:#b9b4a8"></i> Sin datos</span>
            </div>
          </div>
        </div>
      </div>

      <div class="cat-grid">
        ${gatos.map((g) => `
          <div class="cat-card">
            <div class="cat-top">
              ${gatoAvatar(g.nombre, g.color)}
              <div>
                <div class="cat-name">${esc(g.nombre)}</div>
                <div class="cat-meta">${esc(g.raza)} · ${g.sexo === 'M' ? 'Macho' : 'Hembra'} · ${esc(g.color || 'sin color')}</div>
              </div>
            </div>
            <div class="cat-tags">
              ${gatoBadge(g.estado_biblioteca)}
              ${saludBadge(g.estado_salud)}
              ${g.esterilizado === 'S' ? badge('Esterilizado', 'neutral') : ''}
              ${g.alergias ? badge(`Alergia: ${g.alergias}`, 'warn') : ''}
            </div>
            <div class="cat-stats">
              <div>Ingreso 30 d<b>${money(g.ingreso_30d)}</b></div>
              <div>Patologías<b>${num(g.patologias.length)}</b></div>
            </div>
            <div class="cat-meta">Llegó el ${esc(g.fecha_llegada)} · ${num(g.patologias.length)} registro(s) clínico(s)</div>
            <div class="cat-actions">
              <button class="btn btn-ghost btn-sm" data-action="perfil" data-id="${g.id_gato}">Detalle</button>
              <button class="btn btn-ghost btn-sm" data-action="estado" data-id="${g.id_gato}" data-nombre="${esc(g.nombre)}" data-estado="${esc(g.estado_biblioteca)}">Estado</button>
            </div>
          </div>`).join('')}
      </div>
    `;

    const gatosLayout = viewEl.querySelector('.grid-2');
    const [testsCard, metricsCard] = gatosLayout.children;
    const catGrid = viewEl.querySelector('.cat-grid');
    const testsDetails = document.createElement('details');
    testsDetails.className = 'card gatos-tests';
    testsDetails.innerHTML = `
      <summary class="gatos-tests-summary">
        <span>
          <span class="card-title">Pruebas de funciones PL/SQL y búsqueda RECORD</span>
          <span class="card-sub">VARRAY, búsqueda de gato y promedio seguro.</span>
        </span>
        <span class="trace-chevron" aria-hidden="true">⌄</span>
      </summary>`;
    testsDetails.append(testsCard.querySelector('.card-body'));
    testsCard.replaceWith(testsDetails);
    gatosLayout.replaceWith(metricsCard);

    const catalog = document.createElement('section');
    catalog.className = 'cat-catalog';
    catalog.innerHTML = `
      <div class="cat-catalog-head">
        <div>
          <div class="card-title">Catálogo de gatos</div>
          <div class="card-sub">Busca por nombre o estado del plantel.</div>
        </div>
        <div class="cat-search-row">
          <label class="sr-only" for="cat-search">Buscar por nombre o estado</label>
          <input id="cat-search" type="search" placeholder="Buscar nombre o estado…" autocomplete="off" />
          <label class="sr-only" for="cat-state-filter">Filtrar por estado del plantel</label>
          <select id="cat-state-filter" aria-label="Filtrar por estado del plantel">
            <option value="">Todos los estados</option>
            ${[...new Set(gatos.map((g) => g.estado_biblioteca).filter(Boolean))].map((estado) => `<option value="${esc(estado)}">${esc(estado)}</option>`).join('')}
          </select>
        </div>
      </div>`;
    catalog.append(catGrid);
    const catEmpty = document.createElement('div');
    catEmpty.id = 'cat-empty';
    catEmpty.className = 'empty';
    catEmpty.hidden = true;
    catEmpty.textContent = 'No hay gatos que coincidan con la búsqueda.';
    catalog.append(catEmpty);
    viewEl.append(testsDetails);
    viewEl.insertBefore(catalog, testsDetails);

    const catSearch = catalog.querySelector('#cat-search');
    const catStateFilter = catalog.querySelector('#cat-state-filter');
    const catCards = [...catGrid.querySelectorAll('.cat-card')];
    catCards.forEach((card, index) => {
      card.dataset.state = gatos[index].estado_biblioteca || '';
    });
    const filterCats = () => {
      const query = catSearch.value.trim().toLocaleLowerCase();
      const estado = catStateFilter.value;
      let visible = 0;
      catCards.forEach((card) => {
        const searchText = `${card.querySelector('.cat-name').textContent} ${card.querySelector('.cat-tags').textContent}`.toLocaleLowerCase();
        const matches = searchText.includes(query) && (!estado || card.dataset.state === estado);
        card.hidden = !matches;
        if (matches) visible += 1;
      });
      catEmpty.hidden = visible > 0;
    };
    catSearch.addEventListener('input', filterCats);
    catStateFilter.addEventListener('change', filterCats);
  } catch (err) {
    viewEl.innerHTML = errorView(err);
  }
}

function renderVarrayResult() {
  const v = state.varray;
  if (!v) return '<div class="empty">Selecciona una raza y ejecuta la función para ver el VARRAY.</div>';
  return `
    <div class="code-label">${esc(v.fuente)}</div>
    <div class="table-wrap" style="border:1px solid var(--line);border-radius:12px">
      <table class="data">
        <thead><tr><th>ID</th><th>Nombre</th><th>Raza</th><th>Sexo</th><th>Llegada</th><th>Estado</th></tr></thead>
        <tbody>
          ${v.gatos.length ? v.gatos.map((g) => `
            <tr><td class="mono">${g.id_gato}</td><td class="cell-main">${esc(g.nombre)}</td><td>${esc(g.raza)}</td><td>${g.sexo}</td><td>${esc(g.fecha_llegada)}</td><td>${gatoBadge(g.estado)}</td></tr>
          `).join('') : emptyRow(6, `No hay gatos de la raza ${v.raza}.`)}
        </tbody>
      </table>
    </div>
    <div class="muted mt-12" style="font-size:12px">Total devuelto por el VARRAY: <strong>${num(v.total)}</strong> gatos.</div>`;
}

async function modalPerfil(id) {
  try {
    const perfil = await api(`/gatos/${id}/perfil`);
    openModal({
      title: `Perfil JSON · ${perfil.nombre}`,
      subtitle: 'Generado por pkg_reportes_gatoteca.fn_json_perfil_gato con JSON_OBJECT y JSON_ARRAYAGG.',
      submitText: 'Cerrar',
      wide: true,
      body: `
        <div class="cat-top" style="margin-bottom:12px">
          ${gatoAvatar(perfil.nombre, perfil.color, 'cat-avatar-lg')}
          <div class="cat-name">${esc(perfil.nombre)}</div>
        </div>
        <pre class="code">${esc(JSON.stringify(perfil, null, 2))}</pre>`,
      onSubmit: async () => {}
    });
  } catch (err) {
    toast(err.message, 'error');
  }
}

function modalEstado(id, nombre, actual) {
  openModal({
    title: `Cambiar estado de ${nombre}`,
    subtitle: 'Ejecuta el procedimiento standalone sp_ef_actualizar_estado_gato.',
    submitText: 'Actualizar estado',
    body: `
      <div class="field">
        <label>Estado en la biblioteca</label>
        <select name="estado">
          ${['ACTIVO', 'ADOPTADO', 'FALLECIDO'].map((e) => `
            <option value="${e}" ${actual === e ? 'selected' : ''}>${e}</option>`).join('')}
        </select>
      </div>
      <div class="info-strip mt-16">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
        <span>Un estado inválido dispara <span class="mono">ORA-20012</span>; un ID inexistente, <span class="mono">ORA-20011</span>.</span>
      </div>`,
    onSubmit: async (fd) => {
      const r = await api(`/gatos/${id}/estado`, {
        method: 'POST',
        body: JSON.stringify({ estado: fd.get('estado') })
      });
      toast(r.mensaje, 'ok', 'Estado actualizado');
      await renderGatos();
    }
  });
}

/* ------------------------------------------------------------------ reportes */
async function renderReportes() {
  try {
    const [reportes, bootstrap] = await Promise.all([api('/reportes'), loadBootstrap()]);
    if (state.view !== 'reportes') return;

    const gasto = reportes.reduce((s, r) => s + Number(r.total_gastado || 0), 0);
    const porciones = reportes.reduce((s, r) => s + Number(r.total_porciones || 0), 0);

    viewEl.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Generar reporte de consumo</div>
            <div class="card-sub">RECORD, VARRAY, cursores con parámetros y loops anidados en <span class="mono">pkg_reportes_gatoteca</span>.</div>
          </div>
        </div>
        <div class="card-body">
          <form data-form="reportes">
            <div class="form-grid cols-3">
              <div class="field">
                <label>Periodo desde</label>
                <input type="date" name="inicio" value="${addDaysISO(-30)}" required />
              </div>
              <div class="field">
                <label>Periodo hasta</label>
                <input type="date" name="fin" value="${todayISO()}" required />
              </div>
              <div class="field">
                <label>Raza (opcional)</label>
                <select name="id_raza">
                  <option value="">Todas las razas</option>
                  ${bootstrap.razas.map((r) => `<option value="${r.id_raza}">${esc(r.nombre)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-actions">
              <button class="btn btn-primary" type="submit">Generar reportes</button>
              <label class="checkbox"><input type="checkbox" name="encolar" checked /> Encolar para MongoDB</label>
              <span class="muted" style="font-size:12px">Si repites el periodo, actualiza los reportes existentes sin duplicar.</span>
            </div>
          </form>
        </div>
      </div>

      <div class="stat-grid">
        ${stat('Reportes', num(reportes.length), 'tabla reporte_gato', 'info')}
        ${stat('Gasto total', money(gasto), 'consumo agregado', 'accent')}
        ${stat('Porciones', num(porciones), 'suma de cantidades', 'ok')}
        ${stat('Última generación', reportes.length ? fechaHora(reportes[reportes.length - 1].fecha_generacion) : '—', 'fecha_generacion', 'purple', true)}
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Reportes generados</div>
            <div class="card-sub">Payload JSON listo para la colección reportes_consumo.</div>
          </div>
        </div>
        <div class="card-body tight">
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>#</th><th>Gato</th><th>Periodo</th><th class="num">Porciones</th><th class="num">Gasto</th><th class="num">Visitas</th><th class="num">Promedio</th><th>Salud</th><th></th></tr></thead>
              <tbody>
                ${reportes.length ? reportes.map((r) => `
                  <tr>
                    <td class="mono">${r.id_reporte}</td>
                    <td class="cell-main">${esc(r.gato)}</td>
                    <td class="nowrap muted">${fechaHora(r.periodo_inicio)} → ${fechaHora(r.periodo_fin)}</td>
                    <td class="num">${num(r.total_porciones)}</td>
                    <td class="num"><strong>${money(r.total_gastado)}</strong></td>
                    <td class="num">${num(r.num_alimentaciones)}</td>
                    <td class="num">${money(r.promedio_por_visita)}</td>
                    <td>${saludBadge(r.estado_salud)}</td>
                    <td class="right nowrap">
                      <button class="btn btn-ghost btn-sm" data-action="json-reporte" data-id="${r.id_reporte}">JSON</button>
                      <button class="btn btn-ghost btn-sm" data-action="encolar" data-id="${r.id_reporte}">Encolar</button>
                    </td>
                  </tr>`).join('') : emptyRow(9, 'Genera el primer reporte con el formulario superior.')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    viewEl.innerHTML = errorView(err);
  }
}

async function modalJsonReporte(id) {
  try {
    const payload = await api(`/reportes/${id}/payload`);
    openModal({
      title: `Payload JSON · reporte ${id}`,
      subtitle: 'Salida de JSON_OBJECT / JSON_ARRAYAGG que se envía a MongoDB.',
      submitText: 'Cerrar',
      wide: true,
      body: `<pre class="code">${esc(JSON.stringify(payload, null, 2))}</pre>`,
      onSubmit: async () => {}
    });
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ------------------------------------------------------------------ mongo */
async function renderMongo() {
  try {
    const { q, estado } = state.mongoFiltro;
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (estado) params.set('estado', estado);
    const sufijo = params.toString() ? `?${params}` : '';

    const [docs, agg, sync, gatosDoc] = await Promise.all([
      api(`/mongo/reportes${sufijo}`),
      api('/mongo/agregaciones'),
      api('/sync'),
      api('/mongo/gatos')
    ]);
    if (state.view !== 'mongo') return;

    const pendientes = sync.filter((s) => s.estado === 'PENDIENTE').length;
    const r = agg.resumen || {};

    viewEl.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Sincronización Oracle → MongoDB</div>
            <div class="card-sub">Cada fila de <span class="mono">sincronizacion_nosql</span> se aplica con upsert usando <span class="mono">_id = id_reporte</span>.</div>
          </div>
          ${pendientes > 0 ? badge(`${pendientes} pendientes`, 'warn') : badge('Cola al día', 'ok')}
        </div>
        <div class="card-body">
          <div class="toolbar">
            <div class="flow">
              <div class="flow-node"><b>${num(sync.length)}</b><span>filas en cola (últimas 50)</span></div>
              <div class="flow-arrow">→</div>
              <div class="flow-node ${pendientes > 0 ? 'hot' : ''}"><b>${num(pendientes)}</b><span>PENDIENTE</span></div>
              <div class="flow-arrow">→</div>
              <div class="flow-node"><b>${num(docs.length)}</b><span>documentos listados</span></div>
            </div>
            <button class="btn btn-primary" data-action="sync" ${pendientes === 0 ? 'disabled' : ''}>Sincronizar cola</button>
          </div>
          <div class="info-strip mt-16">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4z"/><path d="m9 12 2 2 4-4"/></svg>
            <span>Colección con validador <strong>$jsonSchema</strong> y índice único <strong>uq_gato_periodo</strong>. Un documento fuera de esquema es rechazado por MongoDB.</span>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Documentos · reportes_consumo</div>
            <div class="card-sub">CRUD completo desde la aplicación.</div>
          </div>
          <button class="btn btn-primary" data-action="nuevo-doc">+ Nuevo documento</button>
        </div>
        <div class="card-body">
          <form data-form="mongo-filtro" class="toolbar">
            <div class="flex gap-8 items-center wrap">
              <input type="search" name="q" placeholder="Buscar por nombre de gato…" value="${esc(q)}" style="width:260px" />
              <select name="estado" style="width:200px">
                <option value="">Todos los estados</option>
                ${['SANO', 'EN_TRATAMIENTO', 'CRONICO', 'SIN_DATOS'].map((e) => `<option value="${e}" ${estado === e ? 'selected' : ''}>${e}</option>`).join('')}
              </select>
              <button class="btn btn-ghost" type="submit">Filtrar</button>
              ${q || estado ? '<button class="btn btn-ghost" type="button" data-action="limpiar-filtro">Limpiar</button>' : ''}
            </div>
            <span class="muted" style="font-size:12px">${num(docs.length)} documento(s)</span>
          </form>
        </div>
        <div class="card-body tight" style="padding-top:0">
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>_id</th><th>Gato</th><th>Periodo</th><th class="num">Porciones</th><th class="num">Gasto</th><th>Salud</th><th>Sincronizado</th><th></th></tr></thead>
              <tbody>
                ${docs.length ? docs.map((d) => `
                  <tr>
                    <td class="mono">${esc(d._id)}</td>
                    <td><div class="cell-main">${esc(d.gato?.nombre)}</div><div class="cell-sub">${esc(d.gato?.raza)} · ${esc(d.gato?.estado_biblioteca)}</div></td>
                    <td class="nowrap muted">${fechaHora(d.periodo?.inicio)} → ${fechaHora(d.periodo?.fin)}</td>
                    <td class="num">${num(d.consumo?.total_porciones)}</td>
                    <td class="num"><strong>${money(d.consumo?.total_gastado)}</strong></td>
                    <td>${saludBadge(d.estado_salud)}</td>
                    <td>${d.sincronizado ? badge('Sí', 'ok') : badge('No', 'neutral')}${d.origen === 'APP' ? ` <span class="badge no-dot info">manual</span>` : ''}</td>
                    <td class="right nowrap">
                      <button class="btn btn-ghost btn-sm" data-action="editar-doc" data-id="${d._id}">Editar</button>
                      <button class="btn btn-danger btn-sm" data-action="eliminar-doc" data-id="${d._id}" data-nombre="${esc(d.gato?.nombre)}">Eliminar</button>
                    </td>
                  </tr>`).join('') : emptyRow(8, 'No hay documentos. Sincroniza la cola o crea uno manualmente.')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="stat-grid">
        ${stat('Documentos', num(r.documentos), 'aggregate $group', 'info')}
        ${stat('Gasto total', money(r.gastoTotal), 'consumo.total_gastado', 'accent')}
        ${stat('Porciones', num(r.porciones), 'consumo.total_porciones', 'ok')}
        ${stat('Promedio por visita', money(r.promedio), 'consumo.promedio_por_visita', 'purple')}
      </div>

      <div class="grid-3">
        <div class="card">
          <div class="card-head"><div><div class="card-title">Por estado de salud</div><div class="card-sub">$group + $sum</div></div></div>
          <div class="card-body tight">
            <table class="data">
              <thead><tr><th>Estado</th><th class="num">Docs</th><th class="num">Gasto</th></tr></thead>
              <tbody>
                ${agg.porEstado.length ? agg.porEstado.map((e) => `
                  <tr><td>${saludBadge(e._id)}</td><td class="num">${num(e.documentos)}</td><td class="num">${money(e.gasto)}</td></tr>
                `).join('') : emptyRow(3)}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><div><div class="card-title">Top gatos por gasto</div><div class="card-sub">$sort + $limit</div></div></div>
          <div class="card-body tight">
            <table class="data">
              <thead><tr><th>Gato</th><th>Raza</th><th class="num">Gasto</th></tr></thead>
              <tbody>
                ${agg.topGatos.length ? agg.topGatos.map((g) => `
                  <tr><td class="cell-main">${esc(g.nombre)}</td><td class="muted">${esc(g.raza)}</td><td class="num">${money(g.gasto)}</td></tr>
                `).join('') : emptyRow(3)}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><div><div class="card-title">Por alimento</div><div class="card-sub">$unwind + $group</div></div></div>
          <div class="card-body tight">
            <table class="data">
              <thead><tr><th>Alimento</th><th class="num">Porciones</th><th class="num">Gasto</th></tr></thead>
              <tbody>
                ${agg.porAlimento.length ? agg.porAlimento.map((a) => `
                  <tr><td>${esc(a._id)}</td><td class="num">${num(a.porciones)}</td><td class="num">${money(a.gasto)}</td></tr>
                `).join('') : emptyRow(3)}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">MongoDB · colecciones conviviendo</div>
            <div class="card-sub"><span class="mono">reportes_consumo</span> (EF, sync Oracle + agregaciones) + <span class="mono">gatos</span> (EP3 catálogo documental). No se reemplaza ninguna.</div>
          </div>
          ${gatosDoc.validacion?.jsonSchema ? badge('gatos · $jsonSchema strict', 'ok') : badge('gatos sin validador', 'danger')}
        </div>
        <div class="card-body">
          <div class="stat-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px">
            ${stat('reportes_consumo', num(docs.length), 'documentos listados', 'accent')}
            ${stat('gatos', num(gatosDoc.total), 'catálogo EP3', 'ok')}
            ${stat('Validación', gatosDoc.validacion?.jsonSchema ? 'estricta' : '—', `${gatosDoc.validacion?.validationLevel || ''}`, 'purple', true)}
          </div>
          <div class="info-strip">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
            <span>Scripts intactos: <span class="mono">scripts/01_primer_insert.mongodb.js</span>, <span class="mono">scripts/02_gatoteca_crud_completo.mongodb.js</span>, <span class="mono">scripts/03_ef_reportes_crud.mongodb.js</span>. <span class="mono">gatos</span> no se modifica por la app.</span>
          </div>
        </div>
        <div class="card-body tight" style="padding-top:0">
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>_id</th><th>Gato</th><th>Raza</th><th>Estado</th><th>Alimento máx.</th><th>Salud</th></tr></thead>
              <tbody>
                ${gatosDoc.documentos.length ? gatosDoc.documentos.slice(0, 12).map((g) => `
                  <tr>
                    <td class="mono">${esc(g._id)}</td>
                    <td class="cell-main">${esc(g.nombre)}</td>
                    <td>${esc(g.raza)}</td>
                    <td>${gatoBadge(g.estado_biblioteca)}</td>
                    <td class="num">${num(g.alimentacion_config?.porciones_diarias_max)}</td>
                    <td>${g.salud?.esterilizado ? badge('Esterilizado', 'ok') : badge('No', 'neutral')}${(g.salud?.patologias?.length || 0) > 0 ? ` ${num(g.salud.patologias.length)} patología(s)` : ''}</td>
                  </tr>`).join('') : emptyRow(6, 'Colección gatos vacía. Scripts EP3 pueden poblarla.')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    viewEl.innerHTML = errorView(err);
  }
}

function modalNuevoDoc() {
  const b = state.bootstrap;
  if (!b) return toast('Catálogos no disponibles.', 'error');
  openModal({
    title: 'Nuevo documento en MongoDB',
    subtitle: 'Inserta directamente en reportes_consumo (CREATE del CRUD).',
    submitText: 'Crear documento',
    body: `
      <div class="form-grid">
        <div class="field span-2">
          <label>Gato</label>
          <select name="id_gato" required>
            ${b.gatos.map((g) => `<option value="${g.id_gato}">${esc(g.nombre)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Periodo desde</label>
          <input type="date" name="inicio" value="${addDaysISO(-60)}" required />
        </div>
        <div class="field">
          <label>Periodo hasta</label>
          <input type="date" name="fin" value="${addDaysISO(-31)}" required />
        </div>
        <div class="field span-2">
          <label>Estado de salud</label>
          <select name="estado_salud">
            ${['SANO', 'EN_TRATAMIENTO', 'CRONICO', 'SIN_DATOS'].map((e) => `<option value="${e}">${e}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="info-strip mt-16">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
        <span>El índice único <span class="mono">uq_gato_periodo</span> rechaza duplicados para el mismo gato y periodo.</span>
      </div>`,
    onSubmit: async (fd) => {
      const r = await api('/mongo/reportes', {
        method: 'POST',
        body: JSON.stringify({
          id_gato: Number(fd.get('id_gato')),
          inicio: fd.get('inicio'),
          fin: fd.get('fin'),
          estado_salud: fd.get('estado_salud')
        })
      });
      toast(r.mensaje, 'ok', 'Documento creado');
      await renderMongo();
    }
  });
}

function modalEditarDoc(doc) {
  openModal({
    title: doc.gato?.nombre ? `Editar reporte: ${doc.gato.nombre}` : `Editar documento ${doc._id}`,
    subtitle: 'UPDATE con $set sobre reportes_consumo.',
    submitText: 'Guardar cambios',
    body: `
      <div class="form-grid">
        <div class="field span-2">
          <label>Estado de salud</label>
          <select name="estado_salud">
            ${['SANO', 'EN_TRATAMIENTO', 'CRONICO', 'SIN_DATOS'].map((e) => `<option value="${e}" ${doc.estado_salud === e ? 'selected' : ''}>${e}</option>`).join('')}
          </select>
        </div>
        <div class="field span-2">
          <label>Observaciones</label>
          <textarea name="observaciones" maxlength="500" placeholder="Nota clínica o de seguimiento…">${esc(doc.observaciones || '')}</textarea>
        </div>
      </div>
      <div class="info-strip mt-16">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
        <span>Los campos extra como <span class="mono">observaciones</span> se conservan porque el validador no usa <span class="mono">additionalProperties: false</span>.</span>
      </div>`,
    onSubmit: async (fd) => {
      const r = await api(`/mongo/reportes/${doc._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          estado_salud: fd.get('estado_salud'),
          observaciones: fd.get('observaciones')
        })
      });
      toast(r.mensaje, 'ok', 'Documento actualizado');
      await renderMongo();
    }
  });
}

function modalEliminarDoc(id, nombre) {
  openModal({
    title: `Eliminar documento ${id}`,
    subtitle: `Gato: ${nombre}`,
    submitText: 'Eliminar definitivamente',
    danger: true,
    body: `
      <div class="info-strip" style="border-color:var(--danger-border);background:var(--danger-soft);color:var(--danger)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
        <span>Esta acción ejecuta <span class="mono">deleteOne(&#123;_id: ${id}&#125;)</span>. No se puede deshacer.</span>
      </div>`,
    onSubmit: async () => {
      const r = await api(`/mongo/reportes/${id}`, { method: 'DELETE' });
      toast(r.mensaje, 'ok', 'Documento eliminado');
      await renderMongo();
    }
  });
}

/* ------------------------------------------------------------------ auditoria */
async function renderAuditoria() {
  try {
    const data = await api('/auditoria');
    if (state.view !== 'auditoria') return;

    viewEl.innerHTML = `
      <div class="info-strip">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12h4l2.5-7 5 14 2.5-7H21"/></svg>
        <span><strong>FILA:</strong> se ejecuta una vez por cada fila afectada. <strong>SENTENCIA:</strong> se ejecuta una vez por sentencia DML, sin importar cuántas filas toque.</span>
      </div>

      <div class="grid-2-even">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">aud_gatoteca · triggers EP2</div>
              <div class="card-sub">Préstamos y multas.</div>
            </div>
            ${badge(`${data.gatoteca.length} eventos`, 'info')}
          </div>
          <div class="card-body tight">
            <div class="table-wrap" style="max-height:520px">
              <table class="data">
                <thead><tr><th>#</th><th>Tabla</th><th>Operación</th><th>Usuario</th><th>Fecha</th></tr></thead>
                <tbody>
                  ${data.gatoteca.length ? data.gatoteca.map((a) => `
                    <tr>
                      <td class="mono">${a.id_aud}</td>
                      <td class="cell-main">${esc(a.tabla)}</td>
                      <td>${operacionBadge(a.operacion)}</td>
                      <td class="mono">${esc(a.usuario)}</td>
                      <td class="muted nowrap">${fechaHora(a.fecha)}</td>
                    </tr>`).join('') : emptyRow(5, 'Sin eventos de EP2.')}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">aud_reporte · triggers EF</div>
              <div class="card-sub">Reportes y alimentación.</div>
            </div>
            ${badge(`${data.ef.length} eventos`, 'purple')}
          </div>
          <div class="card-body tight">
            <div class="table-wrap" style="max-height:520px">
              <table class="data">
                <thead><tr><th>#</th><th>Tabla</th><th>Operación</th><th>Nivel</th><th>Fecha</th></tr></thead>
                <tbody>
                  ${data.ef.length ? data.ef.map((a) => `
                    <tr>
                      <td class="mono">${a.id_aud}</td>
                      <td class="cell-main">${esc(a.tabla)}${a.id_reporte ? `<div class="cell-sub">reporte ${a.id_reporte}</div>` : ''}</td>
                      <td>${operacionBadge(a.operacion)}</td>
                      <td>${badge(a.nivel, a.nivel === 'FILA' ? 'info' : 'purple')}</td>
                      <td class="muted nowrap">${fechaHora(a.fecha)}</td>
                    </tr>`).join('') : emptyRow(5, 'Sin eventos de la EF.')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    viewEl.innerHTML = errorView(err);
  }
}

/* ------------------------------------------------------------------ seguridad */
const securityState = {
  resultado: null,
  ultimoTipo: '',
  intentoVisual: null
};

async function renderSeguridad() {
  try {
    const [usuarios, auditoria] = await Promise.all([
      api('/auth/usuarios'),
      api('/auth/auditoria').catch(() => [])
    ]);
    if (state.view !== 'seguridad') return;

    const admin = usuarios.find((u) => u.username === 'admin_gatoteca');
    const mostrarUsuario = securityState.resultado?.usuario || admin || usuarios[0];
    const intentosActivos = mostrarUsuario ? Number(mostrarUsuario.intentos_fallidos || 0) : 0;
    const bloqueada = mostrarUsuario?.estado_cuenta === 'BLOQUEADA';

    viewEl.innerHTML = `
      <div class="info-strip">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4z"/><path d="m9 12 2 2 4-4"/></svg>
        <span><strong>Login + trigger Oracle:</strong> 3 intentos fallidos cambian automáticamente <span class="mono">intentos_fallidos >= 3</span>, <span class="mono">estado_cuenta='BLOQUEADA'</span>, <span class="mono">fecha_bloqueo=SYSDATE</span>; <span class="mono">trg_ef_bloqueo_usuario</span> inserta en <span class="mono">ef_usuarios_auditoria</span>. El bloqueo no impide navegar el resto de la app.</span>
      </div>

      <div class="grid-2-even">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Probar acceso Oracle</div>
              <div class="card-sub"><span class="mono">pkg_ef_seguridad.sp_ef_autenticar_usuario</span>; clave incorrecta incrementa intentos con transacción autónoma.</div>
            </div>
            ${bloqueada ? badge('BLOQUEADA', 'danger') : badge('ACTIVA', 'ok')}
          </div>
          <div class="card-body">
            <form data-form="seguridad-login">
              <div class="form-grid">
                <div class="field">
                  <label>Username</label>
                  <input type="text" name="username" value="admin_gatoteca" required autocomplete="username" />
                </div>
                <div class="field">
                  <label>Contraseña</label>
                  <input type="password" name="password" value="GatoTeca2026!" required autocomplete="current-password" />
                </div>
              </div>
              <div class="info-strip mt-16">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                <span>Demo: <span class="mono">admin_gatoteca / GatoTeca2026!</span>; <span class="mono">bibliotecario / Biblioteca2026!</span>. Usa contraseña incorrecta para ver <strong>1/3 → 2/3 → 3/3 → BLOQUEADA</strong>. En la demo puedes poner <span class="mono">clave-mala</span>.</span>
              </div>
              <div class="form-actions">
                <button class="btn btn-primary" type="submit">Probar login</button>
                <span class="muted" style="font-size:12px">No se registra ni muestra la contraseña; la app permite seguir navegando.</span>
              </div>
            </form>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Estado en vivo / resultado Oracle</div>
              <div class="card-sub">Recarga <span class="mono">ef_usuarios_sistema</span>; el mensaje conserva código/mensaje exacto <span class="mono">ORA-200xx</span>.</div>
            </div>
          </div>
          <div class="card-body">
            <div class="stat-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px">
              ${stat('Intentos', `${intentosActivos}/3`, mostrarUsuario?.username || 'usuario', intentosActivos >= 3 ? 'accent' : 'info')}
              ${stat('Estado', mostrarUsuario?.estado_cuenta || '—', mostrarUsuario?.rol || '', bloqueada ? 'accent' : 'ok', true)}
              ${stat('Fecha bloqueo', mostrarUsuario?.fecha_bloqueo || '—', 'fecha_bloqueo', bloqueada ? 'accent' : '', true)}
            </div>
            ${renderSecurityResult()}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Cuentas del sistema</div>
            <div class="card-sub">Sin <span class="mono">password_hash</span>; <span class="mono">intentos_fallidos</span>, <span class="mono">estado_cuenta</span>, <span class="mono">fecha_bloqueo</span>, <span class="mono">ultimo_acceso</span>.</div>
          </div>
          <div class="card-actions">
            <button class="btn btn-ghost btn-sm" data-action="recargar-seguridad">Actualizar</button>
            <button class="btn btn-danger btn-sm" data-action="desbloquear-usuario" data-username="${esc(mostrarUsuario?.username || 'admin_gatoteca')}" ${!bloqueada && intentosActivos === 0 ? 'disabled' : ''}>
              Desbloquear cuenta (Demo)
            </button>
          </div>
        </div>
        <div class="card-body tight">
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>ID</th><th>Username</th><th>Rol</th><th class="num">Intentos</th><th>Estado</th><th>Fecha bloqueo</th><th>Último acceso</th><th></th></tr></thead>
              <tbody>
                ${usuarios.length ? usuarios.map((u) => `
                  <tr>
                    <td class="mono">${u.id_usuario}</td>
                    <td class="cell-main">${esc(u.username)}</td>
                    <td>${esc(u.rol)}</td>
                    <td class="num"><strong>${num(u.intentos_fallidos)}/3</strong></td>
                    <td>${u.estado_cuenta === 'BLOQUEADA' ? badge('BLOQUEADA', 'danger') : badge(u.estado_cuenta, 'ok')}</td>
                    <td class="muted nowrap">${esc(u.fecha_bloqueo || '—')}</td>
                    <td class="muted nowrap">${esc(u.ultimo_acceso || '—')}</td>
                    <td class="right nowrap"><button class="btn btn-ghost btn-sm" data-action="desbloquear-usuario" data-username="${esc(u.username)}" ${u.intentos_fallidos === 0 && u.estado_cuenta === 'ACTIVA' ? 'disabled' : ''}>Desbloquear</button></td>
                  </tr>`).join('') : emptyRow(8, 'Sin usuarios.')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Auditoría de acceso</div>
            <div class="card-sub">Eventos reales insertados por <span class="mono">sp_ef_autenticar_usuario</span>, <span class="mono">sp_ef_desbloquear_usuario</span> y <span class="mono">trg_ef_bloqueo_usuario</span>.</div>
          </div>
        </div>
        <div class="card-body tight">
          <div class="table-wrap" style="max-height:430px">
            <table class="data">
              <thead><tr><th>#</th><th>Fecha</th><th>Username</th><th>Evento</th><th>Detalle</th><th>Usuario BD</th></tr></thead>
              <tbody>
                ${auditoria.length ? auditoria.map((a) => `
                  <tr>
                    <td class="mono">${a.id_aud}</td>
                    <td class="muted nowrap">${esc(a.fecha)}</td>
                    <td>${esc(a.username || '—')}</td>
                    <td>${a.evento === 'CUENTA_BLOQUEADA' ? badge(a.evento, 'danger') : a.evento === 'LOGIN_FALLIDO' ? badge(a.evento, 'accent') : badge(a.evento, 'info')}</td>
                    <td>${esc((a.detalle || '').slice(0, 180))}</td>
                    <td class="mono">${esc(a.usuario_bd)}</td>
                  </tr>`).join('') : emptyRow(6, 'Sin eventos de acceso.')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    viewEl.innerHTML = errorView(err);
  }
}

function renderSecurityResult() {
  const r = securityState.resultado;
  if (!r) return '<div class="empty">Aún no hay resultado en esta sesión. Prueba un login correcto o incorrecto.</div>';
  const e = r.error || {};
  const oraCode = e.oraCode || r.oraCode || (r.ok ? 'SIN_ERROR' : 'ORA-SIN-CODIGO');
  const message = e.message || r.mensaje || 'Acceso concedido.';
  const username = r.username || r.usuario?.username || e.username || '';
  const intentos = r.ok ? 0 : Number(e.intentos_fallidos || 0);
  const estado = r.ok ? (r.usuario?.estado_cuenta || 'ACTIVA') : (e.estado_cuenta || 'ACTIVA');
  const tipo = r.ok ? 'LOGIN_EXITOSO' : (e.tipo || 'ERROR_AUTENTICACION');

  return `
    <div class="${r.ok ? 'info-strip' : 'error-card'}">
      <strong>${r.ok ? 'Acceso concedido' : 'Operación rechazada'} · ${esc(oraCode)}</strong><br />
      <span class="mono">${esc(message)}</span><br />
      <span class="muted">Objeto: <span class="mono">pkg_ef_seguridad.sp_ef_autenticar_usuario</span>${r.ok || e.intentos_fallidos >= 3 ? ' + <span class="mono">trg_ef_bloqueo_usuario</span>' : ''}</span><br />
      <span>Username: <strong>${esc(username || '—')}</strong> · Tipo: ${esc(tipo)} · Intentos: <strong>${intentos}/3</strong> · Estado: ${esc(estado)}</span>
    </div>`;
}

/* ------------------------------------------------------------------ events */
viewEl.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = Number(btn.dataset.id);

  try {
    switch (action) {
      case 'go':
        navigate(btn.dataset.view);
        break;
      case 'recargar-seguridad':
        await renderSeguridad();
        break;
      case 'desbloquear-usuario': {
        const username = btn.dataset.username || 'admin_gatoteca';
        const r = await api('/auth/desbloquear', {
          method: 'POST',
          body: JSON.stringify({ username })
        });
        securityState.resultado = { ok: true, username, mensaje: r.mensaje, usuario: r.usuario };
        toast(r.mensaje, 'ok', 'Cuenta desbloqueada');
        await renderSeguridad();
        break;
      }
      case 'filtrar-prestamos':
        state.prestamosFiltro = btn.dataset.estado;
        await renderPrestamos();
        break;
      case 'nuevo-prestamo':
        modalNuevoPrestamo();
        break;
      case 'devolver':
        modalDevolver(id);
        break;
      case 'multas-masivo': {
        const r = await api('/multas/masivo', { method: 'POST', body: '{}' });
        toast(r.mensaje, 'ok', 'Procesamiento masivo');
        await renderPrestamos();
        break;
      }
      case 'pagar-multa': {
        const r = await api(`/multas/${id}/pagar`, { method: 'POST', body: '{}' });
        toast(r.mensaje, 'ok', 'Multa pagada');
        await renderPrestamos();
        break;
      }
      case 'perfil':
        await modalPerfil(id);
        break;
      case 'estado':
        modalEstado(id, btn.dataset.nombre || `#${id}`, btn.dataset.estado || 'ACTIVO');
        break;
      case 'json-reporte':
        await modalJsonReporte(id);
        break;
      case 'encolar': {
        const r = await api(`/reportes/${id}/encolar`, { method: 'POST', body: '{}' });
        toast(r.mensaje, 'ok', 'Reporte encolado');
        break;
      }
      case 'sync': {
        btn.disabled = true;
        btn.textContent = 'Sincronizando…';
        const r = await api('/sync', { method: 'POST', body: '{}' });
        toast(r.mensaje, r.errores ? 'error' : 'ok', 'Sincronización');
        await showView(state.view);
        break;
      }
      case 'nuevo-doc':
        modalNuevoDoc();
        break;
      case 'editar-doc': {
        const docs = await api('/mongo/reportes');
        const doc = docs.find((d) => Number(d._id) === id);
        if (doc) modalEditarDoc(doc);
        break;
      }
      case 'eliminar-doc':
        modalEliminarDoc(id, btn.dataset.nombre || '');
        break;
      case 'limpiar-filtro':
        state.mongoFiltro = { q: '', estado: '' };
        await renderMongo();
        break;
      default:
        break;
    }
  } catch (err) {
    toast(err.message, 'error');
  }
});

viewEl.addEventListener('submit', async (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form;
  const fd = new FormData(form);

  try {
    if (kind === 'alimentacion') {
      const r = await api('/alimentaciones', {
        method: 'POST',
        body: JSON.stringify({
          id_socio: Number(fd.get('id_socio')),
          id_gato: Number(fd.get('id_gato')),
          id_alimento: Number(fd.get('id_alimento')),
          id_empleado: Number(fd.get('id_empleado')),
          cantidad: Number(fd.get('cantidad'))
        })
      });
      toast(r.mensaje, 'ok', 'Alimentación registrada');
      await renderAlimentacion();
    } else if (kind === 'seguridad-login') {
      const username = String(fd.get('username') || '').trim();
      const password = String(fd.get('password') || '');
      try {
        const r = await api('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password })
        });
        securityState.resultado = { ...r, username, intentos_fallidos: 0 };
        securityState.ultimoTipo = 'LOGIN_EXITOSO';
        toast(r.mensaje, 'ok', 'Login Oracle');
      } catch (err) {
        const e = err.data?.error || { message: err.message };
        securityState.resultado = { ok: false, username, error: e };
        securityState.ultimoTipo = e.tipo || 'ERROR_AUTENTICACION';
        toast(`${e.oraCode || 'ORA-SIN-CODIGO'}: ${e.message}`, 'error', 'Login rechazado');
      }
      await renderSeguridad();
    } else if (kind === 'varray') {
      const raza = encodeURIComponent(fd.get('raza'));
      state.varray = await api(`/gatos/varray/${raza}`);
      const box = document.getElementById('varray-result');
      if (box) box.innerHTML = renderVarrayResult();
    } else if (kind === 'buscar-gato') {
      const nombre = encodeURIComponent(fd.get('nombre'));
      const r = await api(`/gatos/buscar/${nombre}`);
      const g = r.registro;
      const box = document.getElementById('buscar-result');
      if (box) {
        box.innerHTML = `
          <div class="table-wrap" style="border:1px solid var(--line);border-radius:12px">
            <table class="data">
              <thead><tr><th>ID</th><th>Nombre</th><th>Raza</th><th>Sexo</th><th>Llegada</th><th>Estado</th></tr></thead>
              <tbody>
                <tr>
                  <td class="mono">${g.id_gato}</td>
                  <td class="cell-main">${esc(g.nombre)}</td>
                  <td>${esc(g.raza)}</td>
                  <td>${esc(g.sexo)}</td>
                  <td>${esc(g.fecha_llegada)}</td>
                  <td>${gatoBadge(g.estado)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="muted mt-12" style="font-size:12px">RECORD devuelto por <strong>${esc(r.fuente)}</strong>.</div>`;
      }
    } else if (kind === 'promedio-seguro') {
      const params = new URLSearchParams({
        total: String(fd.get('total') || '0'),
        cantidad: String(fd.get('cantidad') || '0')
      });
      const r = await api(`/promedio-seguro?${params}`);
      const box = document.getElementById('promedio-result');
      if (box) {
        box.innerHTML = `<strong>${num(r.promedio)}</strong> = ${num(r.total)} / ${num(r.cantidad)} · ${esc(r.nota)}`;
      }
    } else if (kind === 'reportes') {
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Generando…';
      const r = await api('/reportes/generar', {
        method: 'POST',
        body: JSON.stringify({
          inicio: fd.get('inicio'),
          fin: fd.get('fin'),
          id_raza: fd.get('id_raza') ? Number(fd.get('id_raza')) : null,
          encolar: fd.get('encolar') === 'on'
        })
      });
      toast(r.mensaje, 'ok', 'Reportes generados');
      await renderReportes();
    } else if (kind === 'mongo-filtro') {
      state.mongoFiltro = {
        q: String(fd.get('q') || '').trim(),
        estado: String(fd.get('estado') || '')
      };
      await renderMongo();
    }
  } catch (err) {
    toast(err.message, 'error');
    const btn = form.querySelector('button[type="submit"]');
    if (btn) {
      btn.disabled = false;
      btn.textContent = kind === 'reportes' ? 'Generar reportes' : btn.textContent;
    }
  }
});

viewEl.addEventListener('input', (e) => {
  if (e.target.matches('[data-live="alim"]') && state.bootstrap) {
    const precios = Object.fromEntries(state.bootstrap.alimentos.map((a) => [a.id_alimento, Number(a.precio)]));
    updateAlimPreview(precios);
  }
});

viewEl.addEventListener('change', (e) => {
  if (e.target.matches('[data-live="alim"]') && state.bootstrap) {
    const precios = Object.fromEntries(state.bootstrap.alimentos.map((a) => [a.id_alimento, Number(a.precio)]));
    updateAlimPreview(precios);
  }
});

/* ------------------------------------------------------------------ init */
document.getElementById('btn-refresh').addEventListener('click', () => showView(state.view));

navItems.forEach((btn) => {
  btn.addEventListener('click', () => navigate(btn.dataset.view));
});

const themeToggle = document.getElementById('btn-theme-toggle');
function applyTheme(theme) {
  const activeTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = activeTheme;
  const nextThemeLabel = activeTheme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro';
  themeToggle.setAttribute('aria-label', nextThemeLabel);
  themeToggle.title = nextThemeLabel;
  themeToggle.setAttribute('aria-pressed', String(activeTheme === 'dark'));
}

applyTheme(localStorage.getItem('gatoteca-theme'));
themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
  localStorage.setItem('gatoteca-theme', nextTheme);
});

(async function init() {
  loadHealth();
  setInterval(loadHealth, 30000);
  try {
    await loadBootstrap();
  } catch (err) {
    toast(`No se pudieron cargar los catálogos: ${err.message}`, 'error');
  }
  await showView(location.hash.replace('#', '') || 'dashboard');
})();
