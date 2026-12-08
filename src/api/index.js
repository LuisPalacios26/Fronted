// ============================================================================
// API REST simulada de EduPro.
// Cada función imita un endpoint (ver comentario "GET /api/...") y devuelve
// una Promesa con latencia artificial. Cuando exista el backend real, basta
// con reemplazar el cuerpo de estas funciones por llamadas fetch/axios.
// ============================================================================
import {
  ApiError, table, byId, where, findOne, mustGet, insert, update, remove,
  resetDatabase, setAuditUser, stats,
} from './db';
import { hashPassword, uuid } from './seed';
import { nowTs, parseTs, toDateStr } from '../utils/format';

export { ApiError };

const SESSION_KEY = 'edupro_session';
const LATENCIA = [150, 450];

const delay = () => new Promise((r) => setTimeout(r, LATENCIA[0] + Math.random() * (LATENCIA[1] - LATENCIA[0])));
const clone = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));

/** Envuelve un handler: latencia + autenticación + copia defensiva del resultado */
const endpoint = (fn, { publico = false } = {}) => async (...args) => {
  await delay();
  const yo = publico ? null : sesionUsuario();
  setAuditUser(yo?.id ?? null);
  return clone(fn(yo, ...args));
};

// ---------------------------------------------------------------- sesión
function sesionUsuario() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) throw new ApiError('No autenticado', 401, 'UNAUTHORIZED');
  const { usuario_id, exp } = JSON.parse(raw);
  if (Date.now() > exp) {
    localStorage.removeItem(SESSION_KEY);
    throw new ApiError('La sesión expiró', 401, 'UNAUTHORIZED');
  }
  const u = byId('usuarios', usuario_id);
  if (!u || !u.activo) throw new ApiError('Usuario inactivo', 401, 'UNAUTHORIZED');
  return u;
}

const rolDe = (u) => byId('roles', u.rol_id)?.nombre;
const esAdmin = (u) => ['ADMIN', 'COORDINADOR'].includes(rolDe(u));

function requireRol(u, ...roles) {
  if (!roles.includes(rolDe(u))) throw new ApiError('No tiene permisos para esta acción', 403, 'FORBIDDEN');
}

// ---------------------------------------------------------------- serializadores
export const publicUser = (u) => {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return { ...rest, rol: rolDe(u), nombre_completo: `${u.nombres} ${u.apellidos}` };
};

function cursoFull(c, yo) {
  const asig = byId('asignaturas', c.asignatura_id);
  const carrera = byId('carreras', asig.carrera_id);
  const facultad = byId('facultades', carrera.facultad_id);
  const periodo = byId('periodos_academicos', c.periodo_id);
  const docente = byId('usuarios', c.docente_id);
  const mats = where('matriculas', (m) => m.curso_id === c.id);
  const out = {
    ...c,
    asignatura: asig, carrera, facultad, periodo,
    docente: publicUser(docente),
    estudiantes_matriculados: mats.filter((m) => m.estado === 'ACTIVO').length,
  };
  if (yo) {
    out.puede_gestionar = esAdmin(yo) || c.docente_id === yo.id;
    const mat = mats.find((m) => m.estudiante_id === yo.id);
    out.mi_matricula = mat || null;
    if (mat) out.mi_progreso = progresoCurso(c.id, yo.id);
    if (!out.puede_gestionar) delete out.codigo_acceso;
  }
  return out;
}

function progresoCurso(cursoId, estId) {
  const mods = where('modulos', (m) => m.curso_id === cursoId && m.visible).map((m) => m.id);
  const mats = where('materiales', (m) => mods.includes(m.modulo_id) && m.visible).map((m) => m.id);
  if (!mats.length) return 0;
  const vistos = where('progreso_materiales', (p) => p.estudiante_id === estId && p.completado && mats.includes(p.material_id)).length;
  return Math.round((vistos / mats.length) * 100);
}

function accesoCurso(yo, cursoId, { gestionar = false } = {}) {
  const c = mustGet('cursos', cursoId, 'Curso');
  const gestiona = esAdmin(yo) || c.docente_id === yo.id;
  if (gestionar && !gestiona) throw new ApiError('Solo el docente del curso puede realizar esta acción', 403, 'FORBIDDEN');
  if (!gestiona) {
    const mat = findOne('matriculas', (m) => m.curso_id === c.id && m.estudiante_id === yo.id);
    if (!mat) throw new ApiError('No estás matriculado en este curso', 403, 'FORBIDDEN');
  }
  return { curso: c, gestiona };
}

function notificar(usuario_id, titulo, mensaje, tipo, enlace) {
  insert('notificaciones', { usuario_id, titulo, mensaje, tipo, enlace });
}
const estudiantesActivos = (cursoId) =>
  where('matriculas', (m) => m.curso_id === cursoId && m.estado === 'ACTIVO').map((m) => m.estudiante_id);
const nombreAsignatura = (cursoId) => byId('asignaturas', byId('cursos', cursoId).asignatura_id).nombre;

function validar(cond, msg) {
  if (!cond) throw new ApiError(msg, 422, 'CHECK_VIOLATION');
}

// ============================================================================
// AUTH
// ============================================================================
export const auth = {
  /** POST /api/auth/login */
  login: endpoint((_, email, password) => {
    const u = findOne('usuarios', (x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!u || u.password_hash !== hashPassword(password)) throw new ApiError('Correo o contraseña incorrectos', 401, 'INVALID_CREDENTIALS');
    if (!u.activo) throw new ApiError('Tu cuenta está desactivada. Contacta al administrador.', 403, 'INACTIVE');
    setAuditUser(u.id);
    update('usuarios', u.id, { ultimo_acceso: nowTs() });
    const token = `sim.${btoa(JSON.stringify({ sub: u.uuid, rol: rolDe(u) }))}.${uuid().slice(0, 8)}`;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token, usuario_id: u.id, exp: Date.now() + 8 * 3600 * 1000 }));
    return { token, usuario: publicUser(u) };
  }, { publico: true }),

  /** GET /api/auth/me */
  me: endpoint((yo) => publicUser(yo)),

  /** POST /api/auth/logout */
  logout: async () => {
    localStorage.removeItem(SESSION_KEY);
  },

  hasSession: () => !!localStorage.getItem(SESSION_KEY),

  /** PUT /api/auth/password */
  cambiarPassword: endpoint((yo, actual, nueva) => {
    if (yo.password_hash !== hashPassword(actual)) throw new ApiError('La contraseña actual no es correcta', 422);
    validar(nueva && nueva.length >= 6, 'La nueva contraseña debe tener al menos 6 caracteres');
    update('usuarios', yo.id, { password_hash: hashPassword(nueva) });
    return { ok: true };
  }),

  /** Usuarios de demostración para el login rápido */
  demoUsers: endpoint(() =>
    [1, 2, 3, 6].map((id) => publicUser(byId('usuarios', id))).filter(Boolean),
  { publico: true }),
};

// ============================================================================
// USUARIOS Y ROLES
// ============================================================================
export const usuarios = {
  /** GET /api/roles */
  roles: endpoint(() => table('roles')),

  /** GET /api/usuarios?rol=&q= */
  listar: endpoint((yo, { rol, q } = {}) => {
    requireRol(yo, 'ADMIN', 'COORDINADOR');
    const s = (q || '').toLowerCase();
    return table('usuarios')
      .map(publicUser)
      .filter((u) => !rol || u.rol === rol)
      .filter((u) => !s || [u.nombre_completo, u.email, u.codigo_universitario, u.dni].some((v) => v?.toLowerCase().includes(s)))
      .sort((a, b) => a.rol_id - b.rol_id || a.apellidos.localeCompare(b.apellidos));
  }),

  /** GET /api/usuarios/docentes */
  docentes: endpoint(() => table('usuarios').filter((u) => rolDe(u) === 'DOCENTE' && u.activo).map(publicUser)),

  /** POST /api/usuarios */
  crear: endpoint((yo, data) => {
    requireRol(yo, 'ADMIN');
    validar(data.nombres && data.apellidos && data.email, 'Nombres, apellidos y correo son obligatorios');
    validar(/^\S+@\S+\.\S+$/.test(data.email), 'Correo electrónico inválido');
    const { password, ...rest } = data;
    const u = insert('usuarios', {
      ...rest, uuid: uuid(), rol_id: Number(data.rol_id),
      codigo_universitario: data.codigo_universitario || null, dni: data.dni || null,
      password_hash: hashPassword(password || 'edupro123'),
    });
    notificar(u.id, 'Bienvenida a EduPro', 'Tu cuenta del aula virtual fue creada.', 'SISTEMA', '/');
    return publicUser(u);
  }),

  /** PUT /api/usuarios/:id */
  actualizar: endpoint((yo, id, data) => {
    if (yo.id !== Number(id)) requireRol(yo, 'ADMIN');
    const permitido = yo.id === Number(id) && rolDe(yo) !== 'ADMIN'
      ? ['telefono', 'avatar_url']
      : ['nombres', 'apellidos', 'email', 'telefono', 'dni', 'codigo_universitario', 'rol_id', 'activo', 'avatar_url'];
    const cambios = Object.fromEntries(Object.entries(data).filter(([k]) => permitido.includes(k)));
    if ('rol_id' in cambios) cambios.rol_id = Number(cambios.rol_id);
    ['dni', 'codigo_universitario'].forEach((k) => { if (cambios[k] === '') cambios[k] = null; });
    return publicUser(update('usuarios', id, cambios));
  }),

  /** DELETE /api/usuarios/:id */
  eliminar: endpoint((yo, id) => {
    requireRol(yo, 'ADMIN');
    validar(yo.id !== Number(id), 'No puedes eliminar tu propia cuenta');
    return remove('usuarios', id);
  }),
};

// ============================================================================
// ESTRUCTURA ACADÉMICA (facultades, carreras, periodos, asignaturas)
// ============================================================================
const crudAcademico = (tabla, { validarFn, enrich } = {}) => ({
  listar: endpoint(() => table(tabla).map((r) => (enrich ? enrich(r) : r))),
  crear: endpoint((yo, data) => {
    requireRol(yo, 'ADMIN', 'COORDINADOR');
    validarFn?.(data);
    return insert(tabla, data);
  }),
  actualizar: endpoint((yo, id, data) => {
    requireRol(yo, 'ADMIN', 'COORDINADOR');
    validarFn?.({ ...byId(tabla, id), ...data });
    return update(tabla, id, data);
  }),
  eliminar: endpoint((yo, id) => {
    requireRol(yo, 'ADMIN', 'COORDINADOR');
    return remove(tabla, id);
  }),
});

export const academico = {
  facultades: crudAcademico('facultades', {
    enrich: (f) => ({ ...f, total_carreras: where('carreras', (c) => c.facultad_id === f.id).length }),
    validarFn: (d) => validar(d.codigo && d.nombre, 'Código y nombre son obligatorios'),
  }),
  carreras: crudAcademico('carreras', {
    enrich: (c) => ({ ...c, facultad: byId('facultades', c.facultad_id), total_asignaturas: where('asignaturas', (a) => a.carrera_id === c.id).length }),
    validarFn: (d) => {
      validar(d.codigo && d.nombre && d.facultad_id, 'Código, nombre y facultad son obligatorios');
      validar(Number(d.duracion_semestres) > 0, 'duracion_semestres debe ser mayor que 0');
    },
  }),
  periodos: {
    ...crudAcademico('periodos_academicos', {
      enrich: (p) => ({ ...p, total_cursos: where('cursos', (c) => c.periodo_id === p.id).length }),
      validarFn: (d) => {
        validar(d.codigo && d.nombre && d.fecha_inicio && d.fecha_fin, 'Todos los campos son obligatorios');
        validar(d.fecha_fin > d.fecha_inicio, 'chk_periodo_fechas: la fecha de fin debe ser posterior a la de inicio');
      },
    }),
    /** PATCH /api/periodos/:id/actual */
    marcarActual: endpoint((yo, id) => {
      requireRol(yo, 'ADMIN', 'COORDINADOR');
      table('periodos_academicos').forEach((p) => { if (p.es_actual && p.id !== Number(id)) update('periodos_academicos', p.id, { es_actual: false }); });
      return update('periodos_academicos', id, { es_actual: true });
    }),
  },
  asignaturas: crudAcademico('asignaturas', {
    enrich: (a) => ({ ...a, carrera: byId('carreras', a.carrera_id) }),
    validarFn: (d) => {
      validar(d.codigo && d.nombre && d.carrera_id, 'Código, nombre y carrera son obligatorios');
      validar(Number(d.creditos) > 0, 'creditos debe ser mayor que 0');
      validar(Number(d.ciclo) > 0, 'ciclo debe ser mayor que 0');
      validar(Number(d.horas_teoria) >= 0 && Number(d.horas_practica) >= 0, 'Las horas no pueden ser negativas');
    },
  }),
};

// ============================================================================
// CURSOS Y MATRÍCULAS
// ============================================================================
export const cursos = {
  /** GET /api/cursos/mis-cursos  (según rol) */
  misCursos: endpoint((yo) => {
    const rol = rolDe(yo);
    let lista;
    if (rol === 'ESTUDIANTE') {
      const ids = where('matriculas', (m) => m.estudiante_id === yo.id).map((m) => m.curso_id);
      lista = table('cursos').filter((c) => ids.includes(c.id));
    } else if (rol === 'DOCENTE') {
      lista = table('cursos').filter((c) => c.docente_id === yo.id);
    } else {
      lista = table('cursos');
    }
    return lista.map((c) => cursoFull(c, yo)).sort((a, b) => b.periodo.fecha_inicio.localeCompare(a.periodo.fecha_inicio) || a.asignatura.nombre.localeCompare(b.asignatura.nombre));
  }),

  /** GET /api/cursos/:id */
  obtener: endpoint((yo, id) => {
    const { curso } = accesoCurso(yo, id);
    return cursoFull(curso, yo);
  }),

  /** GET /api/vistas/cursos-resumen  (vw_cursos_resumen) */
  resumen: endpoint((yo) => {
    requireRol(yo, 'ADMIN', 'COORDINADOR');
    return table('cursos').map((c) => {
      const a = byId('asignaturas', c.asignatura_id);
      const ca = byId('carreras', a.carrera_id);
      const f = byId('facultades', ca.facultad_id);
      const p = byId('periodos_academicos', c.periodo_id);
      const u = byId('usuarios', c.docente_id);
      return {
        curso_id: c.id, uuid: c.uuid, codigo_asignatura: a.codigo, asignatura: a.nombre, codigo_seccion: c.codigo_seccion,
        periodo: p.codigo, carrera: ca.nombre, facultad: f.nombre, docente: `${u.nombres} ${u.apellidos}`,
        modalidad: c.modalidad, cupo_maximo: c.cupo_maximo,
        estudiantes_matriculados: where('matriculas', (m) => m.curso_id === c.id && m.estado === 'ACTIVO').length,
        activo: c.activo, codigo_acceso: c.codigo_acceso, docente_id: c.docente_id, asignatura_id: c.asignatura_id, periodo_id: c.periodo_id,
      };
    });
  }),

  /** POST /api/cursos */
  crear: endpoint((yo, data) => {
    requireRol(yo, 'ADMIN', 'COORDINADOR');
    validar(data.asignatura_id && data.periodo_id && data.docente_id && data.codigo_seccion, 'Asignatura, periodo, docente y sección son obligatorios');
    validar(Number(data.cupo_maximo) > 0, 'cupo_maximo debe ser mayor que 0');
    const c = insert('cursos', {
      ...data, uuid: uuid(), asignatura_id: Number(data.asignatura_id), periodo_id: Number(data.periodo_id),
      docente_id: Number(data.docente_id), cupo_maximo: Number(data.cupo_maximo), codigo_acceso: data.codigo_acceso || null,
      imagen_portada: null, silabo_url: data.silabo_url || null,
    });
    insert('foros', { curso_id: c.id, titulo: 'Foro general', descripcion: 'Consultas generales del curso.' });
    notificar(c.docente_id, 'Nuevo curso asignado', `Se te asignó el curso ${nombreAsignatura(c.id)} (sección ${c.codigo_seccion}).`, 'SISTEMA', `/cursos/${c.id}`);
    return c;
  }),

  /** PUT /api/cursos/:id */
  actualizar: endpoint((yo, id, data) => {
    accesoCurso(yo, id, { gestionar: true });
    const cambios = { ...data };
    ['asignatura_id', 'periodo_id', 'docente_id', 'cupo_maximo'].forEach((k) => { if (k in cambios) cambios[k] = Number(cambios[k]); });
    if (!esAdmin(yo)) ['asignatura_id', 'periodo_id', 'docente_id'].forEach((k) => delete cambios[k]);
    return update('cursos', id, cambios);
  }),

  /** DELETE /api/cursos/:id */
  eliminar: endpoint((yo, id) => {
    requireRol(yo, 'ADMIN', 'COORDINADOR');
    return remove('cursos', id);
  }),

  /** POST /api/cursos/unirse  { codigo_acceso } */
  unirse: endpoint((yo, codigo) => {
    requireRol(yo, 'ESTUDIANTE');
    const c = findOne('cursos', (x) => x.codigo_acceso && x.codigo_acceso.toLowerCase() === String(codigo).trim().toLowerCase());
    if (!c || !c.activo) throw new ApiError('Código de acceso inválido', 404, 'NOT_FOUND');
    const activos = estudiantesActivos(c.id).length;
    validar(activos < c.cupo_maximo, 'El curso no tiene cupos disponibles');
    const existente = findOne('matriculas', (m) => m.curso_id === c.id && m.estudiante_id === yo.id);
    if (existente) {
      if (existente.estado === 'RETIRADO') return update('matriculas', existente.id, { estado: 'ACTIVO' });
      throw new ApiError('Ya estás matriculado en este curso', 409, 'UNIQUE_VIOLATION');
    }
    const m = insert('matriculas', { curso_id: c.id, estudiante_id: yo.id });
    notificar(yo.id, 'Matrícula registrada', `Te uniste a ${nombreAsignatura(c.id)}.`, 'SISTEMA', `/cursos/${c.id}`);
    return m;
  }),
};

export const matriculas = {
  /** GET /api/cursos/:id/matriculas */
  porCurso: endpoint((yo, cursoId) => {
    const { gestiona } = accesoCurso(yo, cursoId);
    return where('matriculas', (m) => m.curso_id === Number(cursoId))
      .filter((m) => gestiona || m.estado !== 'RETIRADO')
      .map((m) => {
        const u = publicUser(byId('usuarios', m.estudiante_id));
        const base = { ...m, estudiante: gestiona ? u : { id: u.id, nombres: u.nombres, apellidos: u.apellidos, nombre_completo: u.nombre_completo, email: u.email, avatar_url: u.avatar_url } };
        if (gestiona) base.progreso = progresoCurso(Number(cursoId), m.estudiante_id);
        return base;
      })
      .sort((a, b) => a.estudiante.apellidos.localeCompare(b.estudiante.apellidos));
  }),

  /** POST /api/cursos/:id/matriculas */
  matricular: endpoint((yo, cursoId, estudianteId) => {
    const { curso } = accesoCurso(yo, cursoId, { gestionar: true });
    const est = mustGet('usuarios', estudianteId, 'Estudiante');
    validar(rolDe(est) === 'ESTUDIANTE', 'El usuario no es estudiante');
    validar(estudiantesActivos(curso.id).length < curso.cupo_maximo, 'Se alcanzó el cupo máximo del curso');
    const m = insert('matriculas', { curso_id: curso.id, estudiante_id: est.id });
    notificar(est.id, 'Matrícula registrada', `Fuiste matriculado en ${nombreAsignatura(curso.id)}.`, 'SISTEMA', `/cursos/${curso.id}`);
    return m;
  }),

  /** PATCH /api/matriculas/:id */
  actualizar: endpoint((yo, id, data) => {
    const m = mustGet('matriculas', id, 'Matrícula');
    accesoCurso(yo, m.curso_id, { gestionar: true });
    if (data.nota_final !== undefined && data.nota_final !== null && data.nota_final !== '') {
      const n = Number(data.nota_final);
      validar(n >= 0 && n <= 20, 'La nota final debe estar entre 0 y 20');
      data.nota_final = n;
    } else if (data.nota_final === '') data.nota_final = null;
    return update('matriculas', id, data);
  }),

  /** GET /api/usuarios/estudiantes-disponibles?curso= */
  disponibles: endpoint((yo, cursoId) => {
    accesoCurso(yo, cursoId, { gestionar: true });
    const ya = where('matriculas', (m) => m.curso_id === Number(cursoId)).map((m) => m.estudiante_id);
    return table('usuarios').filter((u) => rolDe(u) === 'ESTUDIANTE' && u.activo && !ya.includes(u.id)).map(publicUser);
  }),
};

// ============================================================================
// MÓDULOS, MATERIALES Y PROGRESO
// ============================================================================
export const contenido = {
  /** GET /api/cursos/:id/modulos  (incluye materiales y progreso del estudiante) */
  modulos: endpoint((yo, cursoId) => {
    const { gestiona } = accesoCurso(yo, cursoId);
    return where('modulos', (m) => m.curso_id === Number(cursoId))
      .filter((m) => gestiona || (m.visible && (!m.fecha_publicacion || parseTs(m.fecha_publicacion) <= new Date())))
      .sort((a, b) => a.orden - b.orden)
      .map((m) => ({
        ...m,
        materiales: where('materiales', (x) => x.modulo_id === m.id)
          .filter((x) => gestiona || x.visible)
          .sort((a, b) => a.orden - b.orden)
          .map((x) => ({
            ...x,
            completado: !!findOne('progreso_materiales', (p) => p.material_id === x.id && p.estudiante_id === yo.id && p.completado),
            vistos: gestiona ? where('progreso_materiales', (p) => p.material_id === x.id).length : undefined,
          })),
      }));
  }),

  crearModulo: endpoint((yo, cursoId, data) => {
    accesoCurso(yo, cursoId, { gestionar: true });
    validar(data.titulo, 'El título es obligatorio');
    const orden = where('modulos', (m) => m.curso_id === Number(cursoId)).length + 1;
    return insert('modulos', { ...data, curso_id: Number(cursoId), orden, fecha_publicacion: data.fecha_publicacion || nowTs() });
  }),

  actualizarModulo: endpoint((yo, id, data) => {
    const m = mustGet('modulos', id, 'Módulo');
    accesoCurso(yo, m.curso_id, { gestionar: true });
    return update('modulos', id, data);
  }),

  eliminarModulo: endpoint((yo, id) => {
    const m = mustGet('modulos', id, 'Módulo');
    accesoCurso(yo, m.curso_id, { gestionar: true });
    return remove('modulos', id);
  }),

  crearMaterial: endpoint((yo, moduloId, data) => {
    const m = mustGet('modulos', moduloId, 'Módulo');
    accesoCurso(yo, m.curso_id, { gestionar: true });
    validar(data.titulo && data.tipo, 'Título y tipo son obligatorios');
    validar(data.tipo === 'TEXTO' ? data.contenido : data.url_recurso, data.tipo === 'TEXTO' ? 'El contenido es obligatorio' : 'La URL del recurso es obligatoria');
    const orden = where('materiales', (x) => x.modulo_id === m.id).length + 1;
    return insert('materiales', {
      ...data, modulo_id: m.id, orden,
      tamano_bytes: data.tamano_bytes ? Number(data.tamano_bytes) : ['PDF', 'PRESENTACION', 'ARCHIVO'].includes(data.tipo) ? Math.floor(Math.random() * 5e6) + 2e5 : null,
    });
  }),

  actualizarMaterial: endpoint((yo, id, data) => {
    const mat = mustGet('materiales', id, 'Material');
    accesoCurso(yo, byId('modulos', mat.modulo_id).curso_id, { gestionar: true });
    return update('materiales', id, data);
  }),

  eliminarMaterial: endpoint((yo, id) => {
    const mat = mustGet('materiales', id, 'Material');
    accesoCurso(yo, byId('modulos', mat.modulo_id).curso_id, { gestionar: true });
    return remove('materiales', id);
  }),

  /** POST /api/materiales/:id/progreso */
  marcarProgreso: endpoint((yo, materialId, completado = true) => {
    const mat = mustGet('materiales', materialId, 'Material');
    accesoCurso(yo, byId('modulos', mat.modulo_id).curso_id);
    const p = findOne('progreso_materiales', (x) => x.material_id === mat.id && x.estudiante_id === yo.id);
    if (p) return update('progreso_materiales', p.id, { completado, visto_en: nowTs() });
    return insert('progreso_materiales', { material_id: mat.id, estudiante_id: yo.id, completado });
  }),
};

// ============================================================================
// TAREAS Y ENTREGAS
// ============================================================================
function tareaConEstado(t, yo, gestiona) {
  const out = { ...t, modulo: t.modulo_id ? byId('modulos', t.modulo_id)?.titulo : null };
  if (gestiona) {
    const ents = where('entregas', (e) => e.tarea_id === t.id);
    out.total_entregas = ents.length;
    out.por_calificar = ents.filter((e) => ['ENTREGADO', 'TARDIO'].includes(e.estado)).length;
    out.total_estudiantes = estudiantesActivos(t.curso_id).length;
  } else {
    out.mi_entrega = findOne('entregas', (e) => e.tarea_id === t.id && e.estudiante_id === yo.id);
  }
  return out;
}

export const tareas = {
  /** GET /api/cursos/:id/tareas */
  porCurso: endpoint((yo, cursoId) => {
    const { gestiona } = accesoCurso(yo, cursoId);
    return where('tareas', (t) => t.curso_id === Number(cursoId) && (gestiona || t.activo))
      .sort((a, b) => a.fecha_limite.localeCompare(b.fecha_limite))
      .map((t) => tareaConEstado(t, yo, gestiona));
  }),

  /** GET /api/tareas/:id */
  obtener: endpoint((yo, id) => {
    const t = mustGet('tareas', id, 'Tarea');
    const { gestiona } = accesoCurso(yo, t.curso_id);
    return tareaConEstado(t, yo, gestiona);
  }),

  crear: endpoint((yo, cursoId, data) => {
    accesoCurso(yo, cursoId, { gestionar: true });
    validar(data.titulo && data.instrucciones && data.fecha_limite, 'Título, instrucciones y fecha límite son obligatorios');
    const apertura = data.fecha_apertura || nowTs();
    validar(data.fecha_limite > apertura, 'chk_tarea_fechas: la fecha límite debe ser posterior a la apertura');
    validar(Number(data.puntaje_maximo) > 0, 'El puntaje máximo debe ser mayor que 0');
    const t = insert('tareas', {
      ...data, curso_id: Number(cursoId), fecha_apertura: apertura, modulo_id: data.modulo_id ? Number(data.modulo_id) : null,
      puntaje_maximo: Number(data.puntaje_maximo), peso_porcentual: data.peso_porcentual === '' || data.peso_porcentual == null ? null : Number(data.peso_porcentual),
    });
    estudiantesActivos(t.curso_id).forEach((e) => notificar(e, 'Nueva tarea', `${t.titulo} — ${nombreAsignatura(t.curso_id)}`, 'TAREA', `/cursos/${t.curso_id}/tareas/${t.id}`));
    return t;
  }),

  actualizar: endpoint((yo, id, data) => {
    const t = mustGet('tareas', id, 'Tarea');
    accesoCurso(yo, t.curso_id, { gestionar: true });
    const merged = { ...t, ...data };
    validar(merged.fecha_limite > merged.fecha_apertura, 'chk_tarea_fechas: la fecha límite debe ser posterior a la apertura');
    return update('tareas', id, data);
  }),

  eliminar: endpoint((yo, id) => {
    const t = mustGet('tareas', id, 'Tarea');
    accesoCurso(yo, t.curso_id, { gestionar: true });
    return remove('tareas', id);
  }),
};

export const entregas = {
  /** GET /api/tareas/:id/entregas  (docente) */
  porTarea: endpoint((yo, tareaId) => {
    const t = mustGet('tareas', tareaId, 'Tarea');
    accesoCurso(yo, t.curso_id, { gestionar: true });
    const ents = where('entregas', (e) => e.tarea_id === t.id);
    return estudiantesActivos(t.curso_id)
      .map((estId) => ({ estudiante: publicUser(byId('usuarios', estId)), entrega: ents.find((e) => e.estudiante_id === estId) || null }))
      .sort((a, b) => a.estudiante.apellidos.localeCompare(b.estudiante.apellidos));
  }),

  /** POST /api/tareas/:id/entregas  (estudiante) */
  entregar: endpoint((yo, tareaId, data) => {
    requireRol(yo, 'ESTUDIANTE');
    const t = mustGet('tareas', tareaId, 'Tarea');
    accesoCurso(yo, t.curso_id);
    const ahora = new Date();
    validar(parseTs(t.fecha_apertura) <= ahora, 'La tarea aún no está abierta');
    const tarde = parseTs(t.fecha_limite) < ahora;
    validar(!tarde || t.permite_entrega_tardia, 'La fecha límite venció y la tarea no admite entregas tardías');
    validar(data.contenido_texto || data.archivo_url || data.enlace_url, 'Debes adjuntar un archivo, un texto o un enlace');
    const previa = findOne('entregas', (e) => e.tarea_id === t.id && e.estudiante_id === yo.id);
    const payload = {
      contenido_texto: data.contenido_texto || null, archivo_url: data.archivo_url || null, enlace_url: data.enlace_url || null,
      fecha_entrega: nowTs(), estado: tarde ? 'TARDIO' : 'ENTREGADO',
    };
    let e;
    if (previa) {
      validar(previa.estado !== 'CALIFICADO', 'La entrega ya fue calificada y no puede modificarse');
      e = update('entregas', previa.id, { ...payload, calificacion: null, retroalimentacion: null, calificado_por: null, fecha_calificacion: null });
    } else {
      e = insert('entregas', { ...payload, tarea_id: t.id, estudiante_id: yo.id });
    }
    notificar(byId('cursos', t.curso_id).docente_id, 'Nueva entrega', `${yo.nombres} ${yo.apellidos} entregó "${t.titulo}".`, 'TAREA', `/cursos/${t.curso_id}/tareas/${t.id}`);
    return e;
  }),

  /** PATCH /api/entregas/:id/calificar  (docente) */
  calificar: endpoint((yo, id, { calificacion, retroalimentacion, devolver = false }) => {
    const e = mustGet('entregas', id, 'Entrega');
    const t = byId('tareas', e.tarea_id);
    accesoCurso(yo, t.curso_id, { gestionar: true });
    let cambios;
    if (devolver) {
      cambios = { estado: 'DEVUELTO', retroalimentacion: retroalimentacion || null, calificado_por: yo.id, fecha_calificacion: nowTs() };
    } else {
      const n = Number(calificacion);
      validar(calificacion !== '' && !Number.isNaN(n) && n >= 0, 'La calificación debe ser un número mayor o igual a 0');
      validar(n <= Number(t.puntaje_maximo), `La calificación no puede superar ${t.puntaje_maximo}`);
      cambios = { estado: 'CALIFICADO', calificacion: n, retroalimentacion: retroalimentacion || null, calificado_por: yo.id, fecha_calificacion: nowTs() };
    }
    const r = update('entregas', id, cambios);
    notificar(e.estudiante_id, devolver ? 'Entrega devuelta' : 'Tarea calificada',
      devolver ? `Tu entrega de "${t.titulo}" fue devuelta para corrección.` : `Obtuviste ${cambios.calificacion}/${t.puntaje_maximo} en "${t.titulo}".`,
      'CALIFICACION', `/cursos/${t.curso_id}/tareas/${t.id}`);
    return r;
  }),
};

// ============================================================================
// EVALUACIONES EN LÍNEA
// ============================================================================
function estadoEvaluacion(ev) {
  const ahora = new Date();
  if (parseTs(ev.fecha_inicio) > ahora) return 'PROXIMA';
  if (parseTs(ev.fecha_fin) < ahora) return 'CERRADA';
  return 'ABIERTA';
}

function expirarIntentos(evaluacion) {
  // Marca como EXPIRADO los intentos que superaron el tiempo límite
  where('intentos_evaluacion', (i) => i.evaluacion_id === evaluacion.id && i.estado === 'EN_PROGRESO').forEach((i) => {
    const limite = evaluacion.tiempo_limite_min
      ? parseTs(i.fecha_inicio).getTime() + evaluacion.tiempo_limite_min * 60000 + 60000
      : parseTs(evaluacion.fecha_fin).getTime();
    if (Date.now() > Math.min(limite, parseTs(evaluacion.fecha_fin).getTime())) {
      update('intentos_evaluacion', i.id, { estado: 'EXPIRADO', fecha_fin: nowTs(), puntaje_obtenido: calificarIntento(i.id) });
    }
  });
}

function calificarIntento(intentoId) {
  let total = 0;
  where('respuestas_estudiante', (r) => r.intento_id === intentoId).forEach((r) => {
    const p = byId('preguntas', r.pregunta_id);
    if (!p) return;
    let ok = false;
    if (p.tipo === 'RESPUESTA_CORTA') {
      const correcta = findOne('opciones_respuesta', (o) => o.pregunta_id === p.id && o.es_correcta);
      const norm = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      ok = !!correcta && norm(r.respuesta_texto) === norm(correcta.texto);
    } else {
      ok = !!byId('opciones_respuesta', r.opcion_id)?.es_correcta;
    }
    const pts = ok ? Number(p.puntaje) : 0;
    r.puntaje_asignado = pts;
    total += pts;
  });
  return Math.round(total * 100) / 100;
}

export const evaluaciones = {
  /** GET /api/cursos/:id/evaluaciones */
  porCurso: endpoint((yo, cursoId) => {
    const { gestiona } = accesoCurso(yo, cursoId);
    return where('evaluaciones', (e) => e.curso_id === Number(cursoId) && (gestiona || e.activo))
      .sort((a, b) => a.fecha_inicio.localeCompare(b.fecha_inicio))
      .map((ev) => {
        expirarIntentos(ev);
        const intentos = where('intentos_evaluacion', (i) => i.evaluacion_id === ev.id);
        const out = { ...ev, estado: estadoEvaluacion(ev), total_preguntas: where('preguntas', (p) => p.evaluacion_id === ev.id).length };
        if (gestiona) {
          const comp = intentos.filter((i) => i.estado !== 'EN_PROGRESO');
          out.total_intentos = comp.length;
          out.promedio = comp.length ? Math.round((comp.reduce((s, i) => s + Number(i.puntaje_obtenido || 0), 0) / comp.length) * 100) / 100 : null;
        } else {
          out.mis_intentos = intentos.filter((i) => i.estudiante_id === yo.id);
        }
        return out;
      });
  }),

  /** GET /api/evaluaciones/:id */
  obtener: endpoint((yo, id) => {
    const ev = mustGet('evaluaciones', id, 'Evaluación');
    const { gestiona } = accesoCurso(yo, ev.curso_id);
    expirarIntentos(ev);
    const out = { ...ev, estado: estadoEvaluacion(ev) };
    const pregs = where('preguntas', (p) => p.evaluacion_id === ev.id).sort((a, b) => a.orden - b.orden);
    out.total_preguntas = pregs.length;
    if (gestiona) {
      out.preguntas = pregs.map((p) => ({ ...p, opciones: where('opciones_respuesta', (o) => o.pregunta_id === p.id).sort((a, b) => a.orden - b.orden) }));
      out.intentos = where('intentos_evaluacion', (i) => i.evaluacion_id === ev.id)
        .map((i) => ({ ...i, estudiante: publicUser(byId('usuarios', i.estudiante_id)) }))
        .sort((a, b) => b.fecha_inicio.localeCompare(a.fecha_inicio));
    } else {
      out.mis_intentos = where('intentos_evaluacion', (i) => i.evaluacion_id === ev.id && i.estudiante_id === yo.id);
    }
    return out;
  }),

  /** POST /api/cursos/:id/evaluaciones  (con preguntas y opciones) */
  crear: endpoint((yo, cursoId, data) => {
    accesoCurso(yo, cursoId, { gestionar: true });
    validar(data.titulo && data.fecha_inicio && data.fecha_fin, 'Título y fechas son obligatorios');
    validar(data.fecha_fin > data.fecha_inicio, 'chk_evaluacion_fechas: la fecha de fin debe ser posterior al inicio');
    validar(data.preguntas?.length, 'Agrega al menos una pregunta');
    data.preguntas.forEach((p, i) => {
      validar(p.enunciado, `La pregunta ${i + 1} no tiene enunciado`);
      if (p.tipo === 'OPCION_MULTIPLE') {
        validar(p.opciones.filter((o) => o.texto).length >= 2, `La pregunta ${i + 1} necesita al menos 2 opciones`);
        validar(p.opciones.some((o) => o.es_correcta && o.texto), `Marca la opción correcta de la pregunta ${i + 1}`);
      }
      if (p.tipo === 'RESPUESTA_CORTA') validar(p.opciones[0]?.texto, `Indica la respuesta esperada de la pregunta ${i + 1}`);
    });
    const { preguntas: pregs, ...evData } = data;
    const ev = insert('evaluaciones', {
      ...evData, curso_id: Number(cursoId), modulo_id: evData.modulo_id ? Number(evData.modulo_id) : null,
      tiempo_limite_min: evData.tiempo_limite_min ? Number(evData.tiempo_limite_min) : null,
      intentos_permitidos: Number(evData.intentos_permitidos || 1), puntaje_total: Number(evData.puntaje_total || 20),
    });
    const pts = Math.round((ev.puntaje_total / pregs.length) * 100) / 100;
    pregs.forEach((p, i) => {
      const pr = insert('preguntas', { evaluacion_id: ev.id, enunciado: p.enunciado, tipo: p.tipo, puntaje: pts, orden: i + 1 });
      const ops = p.tipo === 'VERDADERO_FALSO'
        ? [{ texto: 'Verdadero', es_correcta: p.vf === true }, { texto: 'Falso', es_correcta: p.vf !== true }]
        : p.tipo === 'RESPUESTA_CORTA' ? [{ texto: p.opciones[0].texto, es_correcta: true }]
          : p.opciones.filter((o) => o.texto);
      ops.forEach((o, j) => insert('opciones_respuesta', { pregunta_id: pr.id, texto: o.texto, es_correcta: !!o.es_correcta, orden: j + 1 }));
    });
    estudiantesActivos(ev.curso_id).forEach((e) => notificar(e, 'Nueva evaluación', `${ev.titulo} — ${nombreAsignatura(ev.curso_id)}`, 'EVALUACION', `/cursos/${ev.curso_id}/evaluaciones/${ev.id}`));
    return ev;
  }),

  actualizar: endpoint((yo, id, data) => {
    const ev = mustGet('evaluaciones', id, 'Evaluación');
    accesoCurso(yo, ev.curso_id, { gestionar: true });
    return update('evaluaciones', id, data);
  }),

  eliminar: endpoint((yo, id) => {
    const ev = mustGet('evaluaciones', id, 'Evaluación');
    accesoCurso(yo, ev.curso_id, { gestionar: true });
    return remove('evaluaciones', id);
  }),

  /** POST /api/evaluaciones/:id/intentos  → inicia (o reanuda) un intento */
  iniciarIntento: endpoint((yo, id) => {
    requireRol(yo, 'ESTUDIANTE');
    const ev = mustGet('evaluaciones', id, 'Evaluación');
    accesoCurso(yo, ev.curso_id);
    expirarIntentos(ev);
    validar(estadoEvaluacion(ev) === 'ABIERTA', 'La evaluación no está disponible en este momento');
    const mios = where('intentos_evaluacion', (i) => i.evaluacion_id === ev.id && i.estudiante_id === yo.id);
    let intento = mios.find((i) => i.estado === 'EN_PROGRESO');
    if (!intento) {
      validar(mios.length < ev.intentos_permitidos, 'Ya usaste todos los intentos permitidos');
      intento = insert('intentos_evaluacion', { evaluacion_id: ev.id, estudiante_id: yo.id, numero_intento: mios.length + 1 });
    }
    let pregs = where('preguntas', (p) => p.evaluacion_id === ev.id).sort((a, b) => a.orden - b.orden);
    if (ev.barajar_preguntas) {
      // barajado determinista por intento
      let s = intento.id * 9301 + 49297;
      pregs = pregs.map((p) => { s = (s * 9301 + 49297) % 233280; return [s, p]; }).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    }
    const respuestas = where('respuestas_estudiante', (r) => r.intento_id === intento.id);
    const limiteMs = Math.min(
      ev.tiempo_limite_min ? parseTs(intento.fecha_inicio).getTime() + ev.tiempo_limite_min * 60000 : Infinity,
      parseTs(ev.fecha_fin).getTime(),
    );
    return {
      evaluacion: ev, intento, limite: limiteMs,
      preguntas: pregs.map((p) => ({
        id: p.id, enunciado: p.enunciado, tipo: p.tipo, puntaje: p.puntaje, orden: p.orden,
        // Nunca se envía es_correcta al estudiante
        opciones: p.tipo === 'RESPUESTA_CORTA' ? [] : where('opciones_respuesta', (o) => o.pregunta_id === p.id).sort((a, b) => a.orden - b.orden).map(({ id: oid, texto, orden }) => ({ id: oid, texto, orden })),
        respuesta: respuestas.find((r) => r.pregunta_id === p.id) || null,
      })),
    };
  }),

  /** PUT /api/intentos/:id/respuestas  → guarda una respuesta (autoguardado) */
  responder: endpoint((yo, intentoId, preguntaId, { opcion_id = null, respuesta_texto = null }) => {
    const i = mustGet('intentos_evaluacion', intentoId, 'Intento');
    validar(i.estudiante_id === yo.id, 'Intento no válido');
    validar(i.estado === 'EN_PROGRESO', 'El intento ya finalizó');
    const r = findOne('respuestas_estudiante', (x) => x.intento_id === i.id && x.pregunta_id === Number(preguntaId));
    if (r) return update('respuestas_estudiante', r.id, { opcion_id, respuesta_texto });
    return insert('respuestas_estudiante', { intento_id: i.id, pregunta_id: Number(preguntaId), opcion_id, respuesta_texto });
  }),

  /** POST /api/intentos/:id/finalizar */
  finalizar: endpoint((yo, intentoId, respuestas = {}) => {
    const i = mustGet('intentos_evaluacion', intentoId, 'Intento');
    validar(i.estudiante_id === yo.id, 'Intento no válido');
    validar(i.estado === 'EN_PROGRESO', 'El intento ya finalizó');
    Object.entries(respuestas).forEach(([pid, val]) => {
      const r = findOne('respuestas_estudiante', (x) => x.intento_id === i.id && x.pregunta_id === Number(pid));
      const data = { opcion_id: val.opcion_id ?? null, respuesta_texto: val.respuesta_texto ?? null };
      if (r) update('respuestas_estudiante', r.id, data);
      else insert('respuestas_estudiante', { intento_id: i.id, pregunta_id: Number(pid), ...data });
    });
    const puntaje = calificarIntento(i.id);
    return update('intentos_evaluacion', i.id, { estado: 'COMPLETADO', fecha_fin: nowTs(), puntaje_obtenido: puntaje });
  }),

  /** GET /api/intentos/:id  → revisión de un intento finalizado */
  revisarIntento: endpoint((yo, intentoId) => {
    const i = mustGet('intentos_evaluacion', intentoId, 'Intento');
    const ev = byId('evaluaciones', i.evaluacion_id);
    const { gestiona } = accesoCurso(yo, ev.curso_id);
    validar(gestiona || i.estudiante_id === yo.id, 'Intento no válido');
    validar(i.estado !== 'EN_PROGRESO', 'El intento aún está en progreso');
    const mostrarCorrectas = gestiona || estadoEvaluacion(ev) === 'CERRADA' || ev.tipo === 'PRACTICA';
    const resp = where('respuestas_estudiante', (r) => r.intento_id === i.id);
    return {
      intento: { ...i, estudiante: publicUser(byId('usuarios', i.estudiante_id)) },
      evaluacion: ev, mostrar_correctas: mostrarCorrectas,
      preguntas: where('preguntas', (p) => p.evaluacion_id === ev.id).sort((a, b) => a.orden - b.orden).map((p) => ({
        ...p,
        opciones: where('opciones_respuesta', (o) => o.pregunta_id === p.id).sort((a, b) => a.orden - b.orden)
          .map((o) => (mostrarCorrectas ? o : { ...o, es_correcta: undefined })),
        respuesta: resp.find((r) => r.pregunta_id === p.id) || null,
      })),
    };
  }),
};

// ============================================================================
// ANUNCIOS
// ============================================================================
export const anuncios = {
  porCurso: endpoint((yo, cursoId) => {
    accesoCurso(yo, cursoId);
    return where('anuncios', (a) => a.curso_id === Number(cursoId))
      .map((a) => ({ ...a, autor: publicUser(byId('usuarios', a.autor_id)) }))
      .sort((a, b) => Number(b.fijado) - Number(a.fijado) || b.created_at.localeCompare(a.created_at));
  }),
  crear: endpoint((yo, cursoId, data) => {
    accesoCurso(yo, cursoId, { gestionar: true });
    validar(data.titulo && data.contenido, 'Título y contenido son obligatorios');
    const a = insert('anuncios', { ...data, curso_id: Number(cursoId), autor_id: yo.id });
    estudiantesActivos(a.curso_id).forEach((e) => notificar(e, `Nuevo anuncio en ${nombreAsignatura(a.curso_id)}`, a.titulo, 'ANUNCIO', `/cursos/${a.curso_id}/anuncios`));
    return a;
  }),
  actualizar: endpoint((yo, id, data) => {
    const a = mustGet('anuncios', id, 'Anuncio');
    accesoCurso(yo, a.curso_id, { gestionar: true });
    return update('anuncios', id, data);
  }),
  eliminar: endpoint((yo, id) => {
    const a = mustGet('anuncios', id, 'Anuncio');
    accesoCurso(yo, a.curso_id, { gestionar: true });
    return remove('anuncios', id);
  }),
};

// ============================================================================
// FOROS
// ============================================================================
export const foros = {
  porCurso: endpoint((yo, cursoId) => {
    accesoCurso(yo, cursoId);
    return where('foros', (f) => f.curso_id === Number(cursoId)).map((f) => {
      const pubs = where('foro_publicaciones', (p) => p.foro_id === f.id);
      const ultima = pubs.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      return { ...f, total_publicaciones: pubs.length, ultima_publicacion: ultima ? { ...ultima, usuario: publicUser(byId('usuarios', ultima.usuario_id)) } : null };
    }).sort((a, b) => Number(a.cerrado) - Number(b.cerrado) || (b.ultima_publicacion?.created_at || b.created_at).localeCompare(a.ultima_publicacion?.created_at || a.created_at));
  }),

  obtener: endpoint((yo, id) => {
    const f = mustGet('foros', id, 'Foro');
    const { gestiona } = accesoCurso(yo, f.curso_id);
    const docenteId = byId('cursos', f.curso_id).docente_id;
    const pubs = where('foro_publicaciones', (p) => p.foro_id === f.id).map((p) => ({
      ...p, usuario: publicUser(byId('usuarios', p.usuario_id)), es_docente: p.usuario_id === docenteId,
    }));
    const arbol = (parent) => pubs.filter((p) => p.parent_id === parent).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((p) => ({ ...p, respuestas: arbol(p.id) }));
    return { ...f, puede_gestionar: gestiona, publicaciones: arbol(null).reverse() };
  }),

  crear: endpoint((yo, cursoId, data) => {
    accesoCurso(yo, cursoId, { gestionar: true });
    validar(data.titulo, 'El título es obligatorio');
    return insert('foros', { ...data, curso_id: Number(cursoId) });
  }),

  actualizar: endpoint((yo, id, data) => {
    const f = mustGet('foros', id, 'Foro');
    accesoCurso(yo, f.curso_id, { gestionar: true });
    return update('foros', id, data);
  }),

  eliminar: endpoint((yo, id) => {
    const f = mustGet('foros', id, 'Foro');
    accesoCurso(yo, f.curso_id, { gestionar: true });
    return remove('foros', id);
  }),

  publicar: endpoint((yo, foroId, contenido, parentId = null) => {
    const f = mustGet('foros', foroId, 'Foro');
    const { gestiona } = accesoCurso(yo, f.curso_id);
    validar(!f.cerrado || gestiona, 'El foro está cerrado');
    validar(contenido?.trim(), 'Escribe un mensaje');
    const p = insert('foro_publicaciones', { foro_id: f.id, usuario_id: yo.id, contenido: contenido.trim(), parent_id: parentId });
    if (parentId) {
      const padre = byId('foro_publicaciones', parentId);
      if (padre && padre.usuario_id !== yo.id) notificar(padre.usuario_id, 'Respondieron tu publicación', `${yo.nombres} respondió en "${f.titulo}".`, 'FORO', `/cursos/${f.curso_id}/foros/${f.id}`);
    }
    return p;
  }),

  editarPublicacion: endpoint((yo, id, contenido) => {
    const p = mustGet('foro_publicaciones', id, 'Publicación');
    validar(p.usuario_id === yo.id, 'Solo puedes editar tus publicaciones');
    validar(contenido?.trim(), 'Escribe un mensaje');
    return update('foro_publicaciones', id, { contenido: contenido.trim() });
  }),

  eliminarPublicacion: endpoint((yo, id) => {
    const p = mustGet('foro_publicaciones', id, 'Publicación');
    const f = byId('foros', p.foro_id);
    const { gestiona } = accesoCurso(yo, f.curso_id);
    validar(gestiona || p.usuario_id === yo.id, 'No puedes eliminar esta publicación');
    return remove('foro_publicaciones', id);
  }),
};

// ============================================================================
// SESIONES EN VIVO
// ============================================================================
export const sesiones = {
  porCurso: endpoint((yo, cursoId) => {
    accesoCurso(yo, cursoId);
    return where('sesiones_en_vivo', (s) => s.curso_id === Number(cursoId)).sort((a, b) => b.fecha_inicio.localeCompare(a.fecha_inicio));
  }),
  crear: endpoint((yo, cursoId, data) => {
    accesoCurso(yo, cursoId, { gestionar: true });
    validar(data.titulo && data.enlace_reunion && data.fecha_inicio, 'Título, enlace y fecha son obligatorios');
    validar(Number(data.duracion_min) > 0, 'La duración debe ser mayor que 0');
    const s = insert('sesiones_en_vivo', { ...data, curso_id: Number(cursoId), duracion_min: Number(data.duracion_min), grabacion_url: data.grabacion_url || null });
    estudiantesActivos(s.curso_id).forEach((e) => notificar(e, 'Clase en vivo programada', `${s.titulo} — ${nombreAsignatura(s.curso_id)}`, 'SESION', `/cursos/${s.curso_id}/sesiones`));
    return s;
  }),
  actualizar: endpoint((yo, id, data) => {
    const s = mustGet('sesiones_en_vivo', id, 'Sesión');
    accesoCurso(yo, s.curso_id, { gestionar: true });
    return update('sesiones_en_vivo', id, data);
  }),
  eliminar: endpoint((yo, id) => {
    const s = mustGet('sesiones_en_vivo', id, 'Sesión');
    accesoCurso(yo, s.curso_id, { gestionar: true });
    return remove('sesiones_en_vivo', id);
  }),
};

// ============================================================================
// ASISTENCIA
// ============================================================================
export const asistencias = {
  /** GET /api/cursos/:id/asistencias  (docente: todas, estudiante: las suyas) */
  porCurso: endpoint((yo, cursoId) => {
    const { gestiona } = accesoCurso(yo, cursoId);
    const lista = where('asistencias', (a) => a.curso_id === Number(cursoId) && (gestiona || a.estudiante_id === yo.id));
    const fechas = [...new Set(lista.map((a) => a.fecha))].sort().reverse();
    return { fechas, registros: lista };
  }),

  /** PUT /api/cursos/:id/asistencias/:fecha  (upsert por estudiante) */
  registrar: endpoint((yo, cursoId, fecha, registros) => {
    accesoCurso(yo, cursoId, { gestionar: true });
    validar(fecha, 'Selecciona una fecha');
    validar(fecha <= toDateStr(), 'No se puede registrar asistencia en fechas futuras');
    registros.forEach(({ estudiante_id, estado, observacion }) => {
      const prev = findOne('asistencias', (a) => a.curso_id === Number(cursoId) && a.estudiante_id === estudiante_id && a.fecha === fecha);
      if (prev) update('asistencias', prev.id, { estado, observacion: observacion || null });
      else insert('asistencias', { curso_id: Number(cursoId), estudiante_id, fecha, estado, observacion: observacion || null });
    });
    return { ok: true, total: registros.length };
  }),
};

// ============================================================================
// NOTIFICACIONES
// ============================================================================
export const notificaciones = {
  listar: endpoint((yo) => where('notificaciones', (n) => n.usuario_id === yo.id).sort((a, b) => b.created_at.localeCompare(a.created_at))),
  noLeidas: endpoint((yo) => where('notificaciones', (n) => n.usuario_id === yo.id && !n.leida).length),
  marcarLeida: endpoint((yo, id) => {
    const n = mustGet('notificaciones', id, 'Notificación');
    validar(n.usuario_id === yo.id, 'Notificación no válida');
    return update('notificaciones', id, { leida: true });
  }),
  marcarTodas: endpoint((yo) => {
    where('notificaciones', (n) => n.usuario_id === yo.id && !n.leida).forEach((n) => update('notificaciones', n.id, { leida: true }));
    return { ok: true };
  }),
  eliminar: endpoint((yo, id) => {
    const n = mustGet('notificaciones', id, 'Notificación');
    validar(n.usuario_id === yo.id, 'Notificación no válida');
    return remove('notificaciones', id);
  }),
};

// ============================================================================
// VISTAS (equivalentes a las VIEW del script SQL)
// ============================================================================
export const vistas = {
  /** vw_entregas_pendientes_calificar */
  entregasPendientes: endpoint((yo) => {
    requireRol(yo, 'DOCENTE', 'ADMIN', 'COORDINADOR');
    return where('entregas', (e) => ['ENTREGADO', 'TARDIO'].includes(e.estado))
      .map((e) => {
        const t = byId('tareas', e.tarea_id);
        const c = byId('cursos', t.curso_id);
        const a = byId('asignaturas', c.asignatura_id);
        const u = byId('usuarios', e.estudiante_id);
        return {
          entrega_id: e.id, curso_id: c.id, asignatura: a.nombre, codigo_seccion: c.codigo_seccion, docente_id: c.docente_id,
          tarea_id: t.id, tarea: t.titulo, estudiante_id: u.id, codigo_universitario: u.codigo_universitario,
          estudiante: `${u.nombres} ${u.apellidos}`, fecha_entrega: e.fecha_entrega, estado: e.estado, fecha_limite: t.fecha_limite,
        };
      })
      .filter((r) => esAdmin(yo) || r.docente_id === yo.id)
      .sort((a, b) => a.fecha_entrega.localeCompare(b.fecha_entrega));
  }),

  /** vw_calificaciones_estudiante */
  calificacionesEstudiante: endpoint((yo, estudianteId) => {
    const id = Number(estudianteId ?? yo.id);
    if (id !== yo.id) requireRol(yo, 'ADMIN', 'COORDINADOR', 'DOCENTE');
    return where('matriculas', (m) => m.estudiante_id === id).map((m) => {
      const u = byId('usuarios', m.estudiante_id);
      const c = byId('cursos', m.curso_id);
      const a = byId('asignaturas', c.asignatura_id);
      const p = byId('periodos_academicos', c.periodo_id);
      const tareaIds = where('tareas', (t) => t.curso_id === c.id).map((t) => t.id);
      const notas = where('entregas', (e) => tareaIds.includes(e.tarea_id) && e.estudiante_id === id && e.calificacion != null).map((e) => Number(e.calificacion));
      const evIds = where('evaluaciones', (e) => e.curso_id === c.id).map((e) => e.id);
      const intentos = where('intentos_evaluacion', (i) => evIds.includes(i.evaluacion_id) && i.estudiante_id === id && i.estado !== 'EN_PROGRESO');
      const mejorPorEval = evIds.map((eid) => Math.max(-1, ...intentos.filter((i) => i.evaluacion_id === eid).map((i) => Number(i.puntaje_obtenido)))).filter((x) => x >= 0);
      const prom = (arr) => (arr.length ? Math.round((arr.reduce((s, x) => s + x, 0) / arr.length) * 100) / 100 : null);
      return {
        estudiante_id: id, codigo_universitario: u.codigo_universitario, estudiante: `${u.nombres} ${u.apellidos}`,
        curso_id: c.id, codigo_asignatura: a.codigo, asignatura: a.nombre, creditos: a.creditos, periodo: p.codigo, periodo_actual: p.es_actual,
        estado_matricula: m.estado, nota_final: m.nota_final, promedio_tareas: prom(notas), tareas_calificadas: notas.length,
        promedio_evaluaciones: prom(mejorPorEval), evaluaciones_rendidas: mejorPorEval.length,
      };
    }).sort((a, b) => b.periodo.localeCompare(a.periodo) || a.asignatura.localeCompare(b.asignatura));
  }),

  /** Libro de calificaciones de un curso (docente) */
  libroCalificaciones: endpoint((yo, cursoId) => {
    accesoCurso(yo, cursoId, { gestionar: true });
    const ts = where('tareas', (t) => t.curso_id === Number(cursoId)).sort((a, b) => a.fecha_limite.localeCompare(b.fecha_limite));
    const evs = where('evaluaciones', (e) => e.curso_id === Number(cursoId)).sort((a, b) => a.fecha_inicio.localeCompare(b.fecha_inicio));
    const filas = where('matriculas', (m) => m.curso_id === Number(cursoId) && m.estado !== 'RETIRADO').map((m) => {
      const u = publicUser(byId('usuarios', m.estudiante_id));
      const notasT = ts.map((t) => findOne('entregas', (e) => e.tarea_id === t.id && e.estudiante_id === u.id)?.calificacion ?? null);
      const notasE = evs.map((ev) => {
        const ints = where('intentos_evaluacion', (i) => i.evaluacion_id === ev.id && i.estudiante_id === u.id && i.estado !== 'EN_PROGRESO');
        return ints.length ? Math.max(...ints.map((i) => Number(i.puntaje_obtenido))) : null;
      });
      const todas = [...notasT, ...notasE].filter((n) => n != null).map(Number);
      return { matricula: m, estudiante: u, tareas: notasT, evaluaciones: notasE, promedio: todas.length ? Math.round((todas.reduce((s, x) => s + x, 0) / todas.length) * 100) / 100 : null };
    }).sort((a, b) => a.estudiante.apellidos.localeCompare(b.estudiante.apellidos));
    return { tareas: ts.map(({ id, titulo, puntaje_maximo }) => ({ id, titulo, puntaje_maximo })), evaluaciones: evs.map(({ id, titulo, puntaje_total }) => ({ id, titulo, puntaje_total })), filas };
  }),
};

// ============================================================================
// DASHBOARD Y AGENDA
// ============================================================================
function cursosIdsDe(yo) {
  const rol = rolDe(yo);
  if (rol === 'ESTUDIANTE') return where('matriculas', (m) => m.estudiante_id === yo.id && m.estado === 'ACTIVO').map((m) => m.curso_id);
  if (rol === 'DOCENTE') return where('cursos', (c) => c.docente_id === yo.id).map((c) => c.id);
  return table('cursos').map((c) => c.id);
}

export const dashboard = {
  /** GET /api/agenda?desde=&hasta= — tareas, evaluaciones y sesiones */
  agenda: endpoint((yo, { desde, hasta } = {}) => {
    const ids = cursosIdsDe(yo);
    const nombre = (cid) => { const c = byId('cursos', cid); return `${byId('asignaturas', c.asignatura_id).nombre}`; };
    const enRango = (f) => (!desde || f >= desde) && (!hasta || f <= hasta);
    const items = [];
    where('tareas', (t) => ids.includes(t.curso_id) && t.activo && enRango(t.fecha_limite)).forEach((t) => {
      const ent = rolDe(yo) === 'ESTUDIANTE' ? findOne('entregas', (e) => e.tarea_id === t.id && e.estudiante_id === yo.id) : null;
      items.push({ tipo: 'TAREA', id: t.id, curso_id: t.curso_id, curso: nombre(t.curso_id), titulo: t.titulo, fecha: t.fecha_limite, completado: !!ent, enlace: `/cursos/${t.curso_id}/tareas/${t.id}` });
    });
    where('evaluaciones', (e) => ids.includes(e.curso_id) && e.activo && enRango(e.fecha_fin)).forEach((e) => {
      const hecho = rolDe(yo) === 'ESTUDIANTE' && !!findOne('intentos_evaluacion', (i) => i.evaluacion_id === e.id && i.estudiante_id === yo.id && i.estado !== 'EN_PROGRESO');
      items.push({ tipo: 'EVALUACION', id: e.id, curso_id: e.curso_id, curso: nombre(e.curso_id), titulo: e.titulo, fecha: e.fecha_fin, fecha_inicio: e.fecha_inicio, subtipo: e.tipo, completado: hecho, enlace: `/cursos/${e.curso_id}/evaluaciones/${e.id}` });
    });
    where('sesiones_en_vivo', (s) => ids.includes(s.curso_id) && enRango(s.fecha_inicio)).forEach((s) => {
      items.push({ tipo: 'SESION', id: s.id, curso_id: s.curso_id, curso: nombre(s.curso_id), titulo: s.titulo, fecha: s.fecha_inicio, duracion_min: s.duracion_min, plataforma: s.plataforma, enlace_reunion: s.enlace_reunion, enlace: `/cursos/${s.curso_id}/sesiones` });
    });
    return items.sort((a, b) => a.fecha.localeCompare(b.fecha));
  }),

  /** GET /api/dashboard/resumen */
  resumen: endpoint((yo) => {
    const rol = rolDe(yo);
    const ids = cursosIdsDe(yo);
    if (rol === 'ESTUDIANTE') {
      const pendientes = where('tareas', (t) => ids.includes(t.curso_id) && t.activo && parseTs(t.fecha_limite) > new Date() && !findOne('entregas', (e) => e.tarea_id === t.id && e.estudiante_id === yo.id)).length;
      const notas = where('entregas', (e) => e.estudiante_id === yo.id && e.calificacion != null).map((e) => Number(e.calificacion));
      const asis = where('asistencias', (a) => a.estudiante_id === yo.id && ids.includes(a.curso_id));
      const presentes = asis.filter((a) => ['PRESENTE', 'TARDANZA', 'JUSTIFICADO'].includes(a.estado)).length;
      const evalAbiertas = where('evaluaciones', (e) => ids.includes(e.curso_id) && e.activo && estadoEvaluacion(e) === 'ABIERTA' && !findOne('intentos_evaluacion', (i) => i.evaluacion_id === e.id && i.estudiante_id === yo.id && i.estado === 'COMPLETADO')).length;
      return {
        cursos_activos: ids.length, tareas_pendientes: pendientes, evaluaciones_abiertas: evalAbiertas,
        promedio_general: notas.length ? Math.round((notas.reduce((s, x) => s + x, 0) / notas.length) * 100) / 100 : null,
        asistencia_pct: asis.length ? Math.round((presentes / asis.length) * 100) : null,
      };
    }
    if (rol === 'DOCENTE') {
      const actuales = ids.filter((id) => byId('periodos_academicos', byId('cursos', id).periodo_id).es_actual);
      const tareaIds = where('tareas', (t) => ids.includes(t.curso_id)).map((t) => t.id);
      return {
        cursos_activos: actuales.length,
        estudiantes: new Set(where('matriculas', (m) => actuales.includes(m.curso_id) && m.estado === 'ACTIVO').map((m) => m.estudiante_id)).size,
        por_calificar: where('entregas', (e) => tareaIds.includes(e.tarea_id) && ['ENTREGADO', 'TARDIO'].includes(e.estado)).length,
        sesiones_semana: where('sesiones_en_vivo', (s) => ids.includes(s.curso_id) && parseTs(s.fecha_inicio) > new Date() && parseTs(s.fecha_inicio) < new Date(Date.now() + 7 * 86400000)).length,
      };
    }
    const rolCount = (r) => table('usuarios').filter((u) => rolDe(u) === r && u.activo).length;
    const actual = findOne('periodos_academicos', (p) => p.es_actual);
    return {
      periodo_actual: actual,
      estudiantes: rolCount('ESTUDIANTE'), docentes: rolCount('DOCENTE'),
      cursos_periodo: actual ? where('cursos', (c) => c.periodo_id === actual.id).length : 0,
      matriculas_activas: where('matriculas', (m) => m.estado === 'ACTIVO').length,
      facultades: table('facultades').length, carreras: table('carreras').length, asignaturas: table('asignaturas').length,
      entregas_pendientes: where('entregas', (e) => ['ENTREGADO', 'TARDIO'].includes(e.estado)).length,
      por_modalidad: ['PRESENCIAL', 'VIRTUAL', 'HIBRIDO'].map((mod) => ({ modalidad: mod, total: where('cursos', (c) => c.modalidad === mod && (!actual || c.periodo_id === actual.id)).length })),
      por_facultad: table('facultades').map((f) => {
        const carrerasF = where('carreras', (c) => c.facultad_id === f.id).map((c) => c.id);
        const asigs = where('asignaturas', (a) => carrerasF.includes(a.carrera_id)).map((a) => a.id);
        const cs = where('cursos', (c) => asigs.includes(c.asignatura_id) && (!actual || c.periodo_id === actual.id)).map((c) => c.id);
        return { facultad: f.codigo, nombre: f.nombre, cursos: cs.length, matriculas: where('matriculas', (m) => cs.includes(m.curso_id) && m.estado === 'ACTIVO').length };
      }),
    };
  }),
};

// ============================================================================
// AUDITORÍA Y SISTEMA
// ============================================================================
export const sistema = {
  auditoria: endpoint((yo, { tabla, accion } = {}) => {
    requireRol(yo, 'ADMIN');
    return where('auditoria', (a) => (!tabla || a.tabla === tabla) && (!accion || a.accion === accion))
      .map((a) => ({ ...a, usuario: a.usuario_id ? publicUser(byId('usuarios', a.usuario_id)) : null }))
      .sort((a, b) => b.id - a.id);
  }),
  estadisticas: endpoint((yo) => {
    requireRol(yo, 'ADMIN');
    return stats();
  }),
  /** Restablece los datos de demostración */
  reiniciar: async () => {
    await delay();
    resetDatabase();
    localStorage.removeItem(SESSION_KEY);
  },
};
