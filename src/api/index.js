// ============================================================================
// Cliente de la API REST de EduPro (https://backend-edupro.onrender.com/api/docs/)
// Cada función corresponde a un endpoint del backend (ver comentario
// "GET /..."). Los componentes consumen estos módulos sin conocer HTTP; aquí se
// adapta la forma de las respuestas del backend a la que esperan las pantallas.
// ============================================================================

// En desarrollo se usa el proxy de Vite (/api); en producción, la URL del backend.
export const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api' : 'https://backend-edupro.onrender.com/api')).replace(/\/+$/, '');

const TOKEN_KEY = 'edupro_token';

export class ApiError extends Error {
  constructor(message, status = 400, code = 'BAD_REQUEST', detail = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

// ---------------------------------------------------------------- HTTP
const getToken = () => localStorage.getItem(TOKEN_KEY);
const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
const clearToken = () => localStorage.removeItem(TOKEN_KEY);

const qs = (params = {}) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

async function request(method, path, { body, query, publico = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token && !publico) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}${qs(query)}`, {
      method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor. Inténtalo de nuevo en unos segundos.', 0, 'NETWORK');
  }

  let data = null;
  const texto = await res.text();
  if (texto) { try { data = JSON.parse(texto); } catch { data = null; } }

  if (!res.ok) {
    const err = data?.error || {};
    if (res.status === 401 && !publico && token) {
      clearToken();
      if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
    }
    throw new ApiError(err.message || `Error ${res.status}`, res.status, err.code || 'ERROR', err.detail ?? null);
  }
  return data;
}

const get = (path, query) => request('GET', path, { query });
const post = (path, body = {}) => request('POST', path, { body });
const put = (path, body = {}) => request('PUT', path, { body });
const del = (path) => request('DELETE', path);

// ---------------------------------------------------------------- utilidades
const toNum = (v) => (v === '' || v === null || v === undefined ? v : Number(v));
const nulo = (v) => (v === '' || v === undefined ? null : v);

/** Mapa estudiante_id → UsuarioResumen de un curso (para enriquecer intentos) */
async function estudiantesDelCurso(cursoId) {
  try {
    const ms = await get(`/cursos/${cursoId}/matriculas`);
    return new Map(ms.map((m) => [m.estudiante_id, m.estudiante]));
  } catch {
    return new Map();
  }
}

/** Adapta un Curso del backend a la forma que usan las pantallas */
function curso(c) {
  if (!c) return c;
  return {
    ...c,
    puede_gestionar: !!c.gestiona,
    estudiantes_matriculados: c.total_estudiantes ?? 0,
    mi_matricula: c.mi_matricula || null,
  };
}

// ============================================================================
// AUTH
// ============================================================================
export const auth = {
  /** POST /auth/login */
  login: async (email, password) => {
    const r = await request('POST', '/auth/login', { body: { email: String(email).trim(), password }, publico: true });
    setToken(r.token);
    return r;
  },
  /** GET /auth/me */
  me: () => get('/auth/me'),
  /** POST /auth/logout (el cliente descarta el token) */
  logout: async () => {
    try { if (getToken()) await post('/auth/logout'); } catch { /* sin efecto */ }
    clearToken();
  },
  hasSession: () => !!getToken(),
  /** PUT /auth/password */
  cambiarPassword: (actual, nueva) => put('/auth/password', { actual, nueva }),
};

// ============================================================================
// USUARIOS Y ROLES
// ============================================================================
export const usuarios = {
  /** GET /usuarios/roles */
  roles: () => get('/usuarios/roles'),
  /** GET /usuarios?rol=&q= */
  listar: ({ rol, q } = {}) => get('/usuarios', { rol, q }),
  /** GET /usuarios/docentes */
  docentes: () => get('/usuarios/docentes'),
  /** POST /usuarios */
  crear: (data) => post('/usuarios', { ...data, rol_id: toNum(data.rol_id), password: data.password || undefined }),
  /** PUT /usuarios/:id */
  actualizar: (id, data) => {
    const body = { ...data };
    if ('rol_id' in body) body.rol_id = toNum(body.rol_id);
    ['dni', 'codigo_universitario'].forEach((k) => { if (body[k] === '') body[k] = null; });
    return put(`/usuarios/${id}`, body);
  },
  /** DELETE /usuarios/:id */
  eliminar: (id) => del(`/usuarios/${id}`),
};

// ============================================================================
// ESTRUCTURA ACADÉMICA
// ============================================================================
const crud = (ruta, { enrich, normalizar } = {}) => ({
  listar: async () => {
    const lista = await get(`/academico/${ruta}`);
    return enrich ? enrich(lista) : lista;
  },
  crear: (data) => post(`/academico/${ruta}`, normalizar ? normalizar(data) : data),
  actualizar: (id, data) => put(`/academico/${ruta}/${id}`, normalizar ? normalizar(data) : data),
  eliminar: (id) => del(`/academico/${ruta}/${id}`),
});

const contar = (lista, clave) => lista.reduce((m, x) => m.set(x[clave], (m.get(x[clave]) || 0) + 1), new Map());

export const academico = {
  facultades: crud('facultades', {
    enrich: async (fs) => {
      const cs = await get('/academico/carreras').catch(() => []);
      const n = contar(cs, 'facultad_id');
      return fs.map((f) => ({ ...f, total_carreras: n.get(f.id) || 0 }));
    },
  }),
  carreras: crud('carreras', {
    enrich: async (cs) => {
      const as = await get('/academico/asignaturas').catch(() => []);
      const n = contar(as, 'carrera_id');
      return cs.map((c) => ({ ...c, total_asignaturas: n.get(c.id) || 0 }));
    },
    normalizar: (d) => ({ ...d, facultad_id: toNum(d.facultad_id), duracion_semestres: toNum(d.duracion_semestres) }),
  }),
  periodos: {
    ...crud('periodos', {
      enrich: async (ps) => {
        const cs = await get('/cursos').catch(() => []);
        const n = contar(cs, 'periodo_id');
        return ps.map((p) => ({ ...p, total_cursos: n.get(p.id) || 0 }));
      },
    }),
    /** PUT /academico/periodos/:id con es_actual = true */
    marcarActual: async (id) => {
      const p = await get(`/academico/periodos/${id}`);
      return put(`/academico/periodos/${id}`, {
        codigo: p.codigo, nombre: p.nombre, fecha_inicio: String(p.fecha_inicio).slice(0, 10),
        fecha_fin: String(p.fecha_fin).slice(0, 10), activo: p.activo, es_actual: true,
      });
    },
  },
  asignaturas: crud('asignaturas', {
    normalizar: (d) => ({
      ...d, carrera_id: toNum(d.carrera_id), creditos: toNum(d.creditos), ciclo: toNum(d.ciclo),
      horas_teoria: toNum(d.horas_teoria), horas_practica: toNum(d.horas_practica),
    }),
  }),
};

// ============================================================================
// CURSOS Y MATRÍCULAS
// ============================================================================
const cursoBody = (d) => ({
  ...d,
  asignatura_id: toNum(d.asignatura_id), periodo_id: toNum(d.periodo_id), docente_id: toNum(d.docente_id),
  cupo_maximo: toNum(d.cupo_maximo), codigo_acceso: nulo(d.codigo_acceso), silabo_url: nulo(d.silabo_url),
});

export const cursos = {
  /** GET /cursos  (según el rol) */
  misCursos: async () => (await get('/cursos')).map(curso),
  /** GET /cursos/:id */
  obtener: async (id) => curso(await get(`/cursos/${id}`)),
  /** GET /cursos  → vista de gestión (ADMIN / COORDINADOR) */
  resumen: async () => (await get('/cursos')).map((c) => ({
    ...curso(c),
    curso_id: c.id,
    codigo_asignatura: c.asignatura?.codigo,
    asignatura: c.asignatura?.nombre,
    periodo: c.periodo?.codigo,
    carrera: c.carrera?.nombre,
    facultad: c.facultad?.nombre,
    docente: c.docente?.nombre_completo,
  })),
  /** POST /cursos */
  crear: (data) => post('/cursos', cursoBody(data)),
  /** PUT /cursos/:id */
  actualizar: async (id, data) => {
    // El backend exige todos los campos obligatorios: se completan con el curso actual.
    const actual = await get(`/cursos/${id}`);
    return put(`/cursos/${id}`, cursoBody({
      asignatura_id: actual.asignatura_id, periodo_id: actual.periodo_id, docente_id: actual.docente_id,
      codigo_seccion: actual.codigo_seccion, modalidad: actual.modalidad, cupo_maximo: actual.cupo_maximo,
      codigo_acceso: actual.codigo_acceso, silabo_url: actual.silabo_url, imagen_portada: actual.imagen_portada,
      activo: actual.activo, ...data,
    }));
  },
  /** DELETE /cursos/:id */
  eliminar: (id) => del(`/cursos/${id}`),
  /** POST /cursos/unirse */
  unirse: (codigo) => post('/cursos/unirse', { codigo_acceso: String(codigo).trim() }),
};

export const matriculas = {
  /** GET /cursos/:id/matriculas */
  porCurso: async (cursoId) => (await get(`/cursos/${cursoId}/matriculas`)).map((m) => ({
    ...m,
    progreso: typeof m.progreso === 'object' && m.progreso !== null ? m.progreso.porcentaje : m.progreso,
  })),
  /** POST /cursos/:id/matriculas */
  matricular: (cursoId, estudianteId) => post(`/cursos/${cursoId}/matriculas`, { estudiante_id: Number(estudianteId) }),
  /** PUT /matriculas/:id */
  actualizar: (id, data) => {
    const body = { ...data };
    if ('nota_final' in body) body.nota_final = body.nota_final === '' || body.nota_final == null ? null : Number(body.nota_final);
    return put(`/matriculas/${id}`, body);
  },
  /** GET /cursos/:id/estudiantes-disponibles */
  disponibles: (cursoId) => get(`/cursos/${cursoId}/estudiantes-disponibles`),
  /** DELETE /matriculas/:id */
  eliminar: (id) => del(`/matriculas/${id}`),
};

// ============================================================================
// MÓDULOS, MATERIALES Y PROGRESO
// ============================================================================
export const contenido = {
  /** GET /cursos/:id/modulos */
  modulos: (cursoId) => get(`/cursos/${cursoId}/modulos`),
  /** POST /cursos/:id/modulos */
  crearModulo: (cursoId, data) => post(`/cursos/${cursoId}/modulos`, data),
  /** PUT /modulos/:id */
  actualizarModulo: (id, data) => put(`/modulos/${id}`, data),
  /** DELETE /modulos/:id */
  eliminarModulo: (id) => del(`/modulos/${id}`),
  /** POST /modulos/:id/materiales */
  crearMaterial: (moduloId, data) => post(`/modulos/${moduloId}/materiales`, {
    ...data, tamano_bytes: data.tamano_bytes ? Number(data.tamano_bytes) : undefined,
    url_recurso: nulo(data.url_recurso), contenido: nulo(data.contenido),
  }),
  /** PUT /materiales/:id */
  actualizarMaterial: (id, data) => put(`/materiales/${id}`, data),
  /** DELETE /materiales/:id */
  eliminarMaterial: (id) => del(`/materiales/${id}`),
  /** POST /materiales/:id/progreso */
  marcarProgreso: (materialId, completado = true) => post(`/materiales/${materialId}/progreso`, { completado }),
};

// ============================================================================
// TAREAS Y ENTREGAS
// ============================================================================
const tareaBody = (d) => ({
  ...d,
  modulo_id: d.modulo_id ? Number(d.modulo_id) : null,
  puntaje_maximo: toNum(d.puntaje_maximo),
  peso_porcentual: d.peso_porcentual === '' || d.peso_porcentual == null ? null : Number(d.peso_porcentual),
});

export const tareas = {
  /** GET /cursos/:id/tareas */
  porCurso: (cursoId) => get(`/cursos/${cursoId}/tareas`),
  /** GET /tareas/:id */
  obtener: (id) => get(`/tareas/${id}`),
  /** POST /cursos/:id/tareas */
  crear: (cursoId, data) => post(`/cursos/${cursoId}/tareas`, tareaBody(data)),
  /** PUT /tareas/:id */
  actualizar: async (id, data) => {
    const t = await get(`/tareas/${id}`);
    return put(`/tareas/${id}`, tareaBody({
      titulo: t.titulo, instrucciones: t.instrucciones, modulo_id: t.modulo_id, puntaje_maximo: t.puntaje_maximo,
      peso_porcentual: t.peso_porcentual, tipo_entrega: t.tipo_entrega, fecha_apertura: t.fecha_apertura,
      fecha_limite: t.fecha_limite, permite_entrega_tardia: t.permite_entrega_tardia, activo: t.activo, ...data,
    }));
  },
  /** DELETE /tareas/:id */
  eliminar: (id) => del(`/tareas/${id}`),
};

export const entregas = {
  /** GET /tareas/:id/entregas */
  porTarea: (tareaId) => get(`/tareas/${tareaId}/entregas`),
  /** POST /tareas/:id/entregas */
  entregar: (tareaId, data) => post(`/tareas/${tareaId}/entregas`, {
    contenido_texto: nulo(data.contenido_texto) ?? undefined,
    archivo_url: nulo(data.archivo_url) ?? undefined,
    enlace_url: nulo(data.enlace_url) ?? undefined,
  }),
  /** PUT /entregas/:id/calificar */
  calificar: (id, { calificacion, retroalimentacion, devolver = false }) => put(`/entregas/${id}/calificar`, {
    calificacion: devolver || calificacion === '' || calificacion == null ? undefined : Number(calificacion),
    retroalimentacion: nulo(retroalimentacion) ?? undefined,
    devolver,
  }),
};

// ============================================================================
// EVALUACIONES EN LÍNEA
// ============================================================================
function preguntaBody(p) {
  const base = { enunciado: p.enunciado, tipo: p.tipo, puntaje: p.puntaje };
  if (p.tipo === 'VERDADERO_FALSO') return { ...base, vf: p.vf === true };
  if (p.tipo === 'RESPUESTA_CORTA') return { ...base, respuesta_correcta: p.opciones?.[0]?.texto || p.respuesta_correcta };
  return { ...base, opciones: (p.opciones || []).filter((o) => o.texto).map((o) => ({ texto: o.texto, es_correcta: !!o.es_correcta })) };
}

const evaluacionBody = (d) => {
  const { preguntas, ...resto } = d;
  return {
    ...resto,
    modulo_id: d.modulo_id ? Number(d.modulo_id) : null,
    tiempo_limite_min: d.tiempo_limite_min ? Number(d.tiempo_limite_min) : null,
    intentos_permitidos: Number(d.intentos_permitidos || 1),
    puntaje_total: Number(d.puntaje_total || 20),
    ...(preguntas ? { preguntas: preguntas.map(preguntaBody) } : {}),
  };
};

export const evaluaciones = {
  /** GET /cursos/:id/evaluaciones */
  porCurso: (cursoId) => get(`/cursos/${cursoId}/evaluaciones`),
  /** GET /evaluaciones/:id */
  obtener: async (id) => {
    const ev = await get(`/evaluaciones/${id}`);
    if (ev.intentos?.length) {
      const mapa = await estudiantesDelCurso(ev.curso_id);
      ev.intentos = ev.intentos.map((i) => ({ ...i, estudiante: i.estudiante || mapa.get(i.estudiante_id) || { id: i.estudiante_id, nombre_completo: `Estudiante #${i.estudiante_id}` } }));
    }
    return ev;
  },
  /** POST /cursos/:id/evaluaciones */
  crear: (cursoId, data) => post(`/cursos/${cursoId}/evaluaciones`, evaluacionBody(data)),
  /** PUT /evaluaciones/:id */
  actualizar: async (id, data) => {
    const ev = await get(`/evaluaciones/${id}`);
    const { preguntas: _p, intentos: _i, mis_intentos: _m, ...base } = ev;
    return put(`/evaluaciones/${id}`, evaluacionBody({
      titulo: base.titulo, descripcion: base.descripcion, modulo_id: base.modulo_id, tipo: base.tipo,
      tiempo_limite_min: base.tiempo_limite_min, intentos_permitidos: base.intentos_permitidos,
      puntaje_total: base.puntaje_total, fecha_inicio: base.fecha_inicio, fecha_fin: base.fecha_fin,
      barajar_preguntas: base.barajar_preguntas, activo: base.activo, ...data,
    }));
  },
  /** DELETE /evaluaciones/:id */
  eliminar: (id) => del(`/evaluaciones/${id}`),
  /** POST /evaluaciones/:id/iniciar  → inicia (o reanuda) un intento */
  iniciarIntento: async (id) => {
    const r = await post(`/evaluaciones/${id}/iniciar`);
    const resp = new Map((r.respuestas || []).map((x) => [x.pregunta_id, x]));
    return { ...r, preguntas: r.preguntas.map((p) => ({ ...p, respuesta: p.respuesta ?? resp.get(p.id) ?? null })) };
  },
  /** PUT /intentos/:id/respuestas  → autoguardado */
  responder: (intentoId, preguntaId, { opcion_id = null, respuesta_texto = null }) =>
    put(`/intentos/${intentoId}/respuestas`, { pregunta_id: Number(preguntaId), opcion_id, respuesta_texto }),
  /** POST /intentos/:id/finalizar */
  finalizar: (intentoId, respuestas = {}) => post(`/intentos/${intentoId}/finalizar`, { respuestas }),
  /** GET /intentos/:id */
  revisarIntento: async (intentoId) => {
    const r = await get(`/intentos/${intentoId}`);
    if (r.intento && !r.intento.estudiante && r.evaluacion?.curso_id) {
      const mapa = await estudiantesDelCurso(r.evaluacion.curso_id);
      r.intento = { ...r.intento, estudiante: mapa.get(r.intento.estudiante_id) || null };
    }
    return r;
  },
};

// ============================================================================
// ANUNCIOS
// ============================================================================
export const anuncios = {
  /** GET /cursos/:id/anuncios */
  porCurso: (cursoId) => get(`/cursos/${cursoId}/anuncios`),
  /** POST /cursos/:id/anuncios */
  crear: (cursoId, data) => post(`/cursos/${cursoId}/anuncios`, data),
  /** PUT /anuncios/:id */
  actualizar: async (id, data) => put(`/anuncios/${id}`, data),
  /** DELETE /anuncios/:id */
  eliminar: (id) => del(`/anuncios/${id}`),
};

// ============================================================================
// FOROS
// ============================================================================
const marcarDocente = (pubs = []) => pubs.map((p) => ({
  ...p,
  es_docente: p.rol_usuario === 'DOCENTE',
  respuestas: marcarDocente(p.respuestas || []),
}));

export const foros = {
  /** GET /cursos/:id/foros */
  porCurso: (cursoId) => get(`/cursos/${cursoId}/foros`),
  /** GET /foros/:id */
  obtener: async (id) => {
    const f = await get(`/foros/${id}`);
    const pubs = marcarDocente(f.publicaciones);
    pubs.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return { ...f, publicaciones: pubs };
  },
  /** POST /cursos/:id/foros */
  crear: (cursoId, data) => post(`/cursos/${cursoId}/foros`, data),
  /** PUT /foros/:id */
  actualizar: async (id, data) => {
    const f = await get(`/foros/${id}`);
    return put(`/foros/${id}`, { titulo: f.titulo, descripcion: f.descripcion, cerrado: f.cerrado, ...data });
  },
  /** DELETE /foros/:id */
  eliminar: (id) => del(`/foros/${id}`),
  /** POST /foros/:id/publicaciones */
  publicar: (foroId, contenido, parentId = null) =>
    post(`/foros/${foroId}/publicaciones`, { contenido: String(contenido ?? '').trim(), ...(parentId ? { parent_id: parentId } : {}) }),
  /** PUT /publicaciones/:id */
  editarPublicacion: (id, contenido) => put(`/publicaciones/${id}`, { contenido: String(contenido ?? '').trim() }),
  /** DELETE /publicaciones/:id */
  eliminarPublicacion: (id) => del(`/publicaciones/${id}`),
};

// ============================================================================
// SESIONES EN VIVO
// ============================================================================
export const sesiones = {
  /** GET /cursos/:id/sesiones */
  porCurso: (cursoId) => get(`/cursos/${cursoId}/sesiones`),
  /** POST /cursos/:id/sesiones */
  crear: (cursoId, data) => post(`/cursos/${cursoId}/sesiones`, { ...data, duracion_min: toNum(data.duracion_min), grabacion_url: nulo(data.grabacion_url) }),
  /** PUT /sesiones/:id */
  actualizar: (id, data) => put(`/sesiones/${id}`, { ...data, duracion_min: toNum(data.duracion_min), grabacion_url: nulo(data.grabacion_url) }),
  /** DELETE /sesiones/:id */
  eliminar: (id) => del(`/sesiones/${id}`),
};

// ============================================================================
// ASISTENCIA
// ============================================================================
export const asistencias = {
  /** GET /cursos/:id/asistencias */
  porCurso: (cursoId) => get(`/cursos/${cursoId}/asistencias`),
  /** POST /cursos/:id/asistencias */
  registrar: (cursoId, fecha, registros) => post(`/cursos/${cursoId}/asistencias`, {
    fecha,
    registros: registros.map((r) => ({ estudiante_id: r.estudiante_id, estado: r.estado, observacion: nulo(r.observacion) ?? undefined })),
  }),
};

// ============================================================================
// NOTIFICACIONES
// ============================================================================
export const notificaciones = {
  /** GET /notificaciones */
  listar: () => get('/notificaciones'),
  /** GET /notificaciones/no-leidas */
  noLeidas: async () => (await get('/notificaciones/no-leidas')).total,
  /** PUT /notificaciones/:id/leida */
  marcarLeida: (id) => put(`/notificaciones/${id}/leida`),
  /** PUT /notificaciones/leer-todas */
  marcarTodas: () => put('/notificaciones/leer-todas'),
  /** DELETE /notificaciones/:id */
  eliminar: (id) => del(`/notificaciones/${id}`),
};

// ============================================================================
// REPORTES
// ============================================================================
const prom = (arr) => (arr.length ? Math.round((arr.reduce((s, x) => s + x, 0) / arr.length) * 100) / 100 : null);

export const vistas = {
  /** GET /reportes/entregas-pendientes */
  entregasPendientes: () => get('/reportes/entregas-pendientes'),

  /** GET /reportes/calificaciones?estudiante_id= */
  calificacionesEstudiante: async (estudianteId) => {
    const filas = await get('/reportes/calificaciones', { estudiante_id: estudianteId });
    return filas.map((f) => {
      const notas = (f.tareas || []).filter((t) => t.calificacion != null);
      const rendidas = (f.evaluaciones || []).filter((e) => e.mejor_puntaje != null);
      return {
        ...f,
        promedio_tareas: f.promedio_tareas ?? prom(notas.map((t) => Number(t.calificacion))),
        tareas_calificadas: notas.length,
        promedio_evaluaciones: f.promedio_evaluaciones ?? prom(rendidas.map((e) => Number(e.mejor_puntaje))),
        evaluaciones_rendidas: rendidas.length,
      };
    });
  },

  /** GET /cursos/:id/notas  (libro de calificaciones) */
  libroCalificaciones: async (cursoId) => {
    const l = await get(`/cursos/${cursoId}/notas`);
    return {
      ...l,
      // Las notas de cada fila se alinean con el orden de las columnas.
      filas: l.filas.map((f) => ({
        ...f,
        tareas: l.tareas.map((t) => f.tareas.find((x) => x.tarea_id === t.id)?.calificacion ?? null),
        evaluaciones: l.evaluaciones.map((e) => f.evaluaciones.find((x) => x.evaluacion_id === e.id)?.puntaje ?? null),
      })),
    };
  },
};

// ============================================================================
// DASHBOARD Y AGENDA
// ============================================================================
export const dashboard = {
  /** GET /agenda?desde=&hasta= */
  agenda: ({ desde, hasta } = {}) => get('/agenda', { desde: desde?.slice(0, 10), hasta: hasta?.slice(0, 10) }),

  /** GET /dashboard (la forma depende del rol) */
  resumen: async () => {
    const r = await get('/dashboard');
    if (r.por_facultad && !r.por_modalidad) {
      // Distribución de cursos del periodo actual por modalidad
      const cs = await get('/cursos').catch(() => []);
      const actual = r.periodo_actual?.id;
      r.por_modalidad = ['PRESENCIAL', 'VIRTUAL', 'HIBRIDO'].map((modalidad) => ({
        modalidad,
        total: cs.filter((c) => c.modalidad === modalidad && (!actual || c.periodo_id === actual)).length,
      }));
    }
    return r;
  },
};

// ============================================================================
// AUDITORÍA Y SISTEMA
// ============================================================================
export const sistema = {
  /** GET /admin/auditoria?tabla=&accion=&limite= */
  auditoria: ({ tabla, accion, limite } = {}) => get('/admin/auditoria', { tabla, accion, limite }),
  /** GET /admin/estadisticas → { tabla: total } */
  estadisticas: async () => Object.fromEntries((await get('/admin/estadisticas')).map((r) => [r.tabla, r.total])),
  /** GET /admin/usuarios-recientes */
  usuariosRecientes: () => get('/admin/usuarios-recientes'),
  /** GET /health */
  health: () => request('GET', '/health', { publico: true }),
};
