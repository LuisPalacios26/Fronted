// ============================================================================
// Motor de base de datos simulado (en memoria + localStorage).
// Reproduce las reglas del DDL: claves únicas, ON DELETE CASCADE / SET NULL /
// RESTRICT, valores por defecto, updated_at automático (triggers) y auditoría.
// ============================================================================
import { buildSeed } from './seed';
import { nowTs } from '../utils/format';

const STORAGE_KEY = 'edupro_db_v1';

export class ApiError extends Error {
  constructor(message, status = 400, code = 'BAD_REQUEST') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// --- Restricciones UNIQUE (columnas compuestas) ------------------------------
const UNIQUE = {
  roles: [['nombre']],
  usuarios: [['uuid'], ['codigo_universitario'], ['dni'], ['email']],
  facultades: [['codigo']],
  carreras: [['codigo']],
  periodos_academicos: [['codigo']],
  asignaturas: [['codigo']],
  cursos: [['uuid'], ['asignatura_id', 'periodo_id', 'codigo_seccion']],
  matriculas: [['curso_id', 'estudiante_id']],
  progreso_materiales: [['material_id', 'estudiante_id']],
  entregas: [['tarea_id', 'estudiante_id']],
  intentos_evaluacion: [['evaluacion_id', 'estudiante_id', 'numero_intento']],
  respuestas_estudiante: [['intento_id', 'pregunta_id']],
  asistencias: [['curso_id', 'estudiante_id', 'fecha']],
};

// --- Claves foráneas: [tabla_hija, columna, tabla_padre, ON DELETE] ----------
const FKS = [
  ['usuarios', 'rol_id', 'roles', 'RESTRICT'],
  ['carreras', 'facultad_id', 'facultades', 'RESTRICT'],
  ['asignaturas', 'carrera_id', 'carreras', 'RESTRICT'],
  ['cursos', 'asignatura_id', 'asignaturas', 'RESTRICT'],
  ['cursos', 'periodo_id', 'periodos_academicos', 'RESTRICT'],
  ['cursos', 'docente_id', 'usuarios', 'RESTRICT'],
  ['matriculas', 'curso_id', 'cursos', 'CASCADE'],
  ['matriculas', 'estudiante_id', 'usuarios', 'CASCADE'],
  ['modulos', 'curso_id', 'cursos', 'CASCADE'],
  ['materiales', 'modulo_id', 'modulos', 'CASCADE'],
  ['progreso_materiales', 'material_id', 'materiales', 'CASCADE'],
  ['progreso_materiales', 'estudiante_id', 'usuarios', 'CASCADE'],
  ['tareas', 'curso_id', 'cursos', 'CASCADE'],
  ['tareas', 'modulo_id', 'modulos', 'SET NULL'],
  ['entregas', 'tarea_id', 'tareas', 'CASCADE'],
  ['entregas', 'estudiante_id', 'usuarios', 'CASCADE'],
  ['entregas', 'calificado_por', 'usuarios', 'SET NULL'],
  ['evaluaciones', 'curso_id', 'cursos', 'CASCADE'],
  ['evaluaciones', 'modulo_id', 'modulos', 'SET NULL'],
  ['preguntas', 'evaluacion_id', 'evaluaciones', 'CASCADE'],
  ['opciones_respuesta', 'pregunta_id', 'preguntas', 'CASCADE'],
  ['intentos_evaluacion', 'evaluacion_id', 'evaluaciones', 'CASCADE'],
  ['intentos_evaluacion', 'estudiante_id', 'usuarios', 'CASCADE'],
  ['respuestas_estudiante', 'intento_id', 'intentos_evaluacion', 'CASCADE'],
  ['respuestas_estudiante', 'pregunta_id', 'preguntas', 'CASCADE'],
  ['respuestas_estudiante', 'opcion_id', 'opciones_respuesta', 'SET NULL'],
  ['anuncios', 'curso_id', 'cursos', 'CASCADE'],
  ['anuncios', 'autor_id', 'usuarios', 'RESTRICT'],
  ['foros', 'curso_id', 'cursos', 'CASCADE'],
  ['foro_publicaciones', 'foro_id', 'foros', 'CASCADE'],
  ['foro_publicaciones', 'usuario_id', 'usuarios', 'CASCADE'],
  ['foro_publicaciones', 'parent_id', 'foro_publicaciones', 'CASCADE'],
  ['sesiones_en_vivo', 'curso_id', 'cursos', 'CASCADE'],
  ['asistencias', 'curso_id', 'cursos', 'CASCADE'],
  ['asistencias', 'estudiante_id', 'usuarios', 'CASCADE'],
  ['notificaciones', 'usuario_id', 'usuarios', 'CASCADE'],
  ['auditoria', 'usuario_id', 'usuarios', 'SET NULL'],
];

// --- Valores DEFAULT por tabla -----------------------------------------------
const DEFAULTS = {
  roles: () => ({ created_at: nowTs() }),
  usuarios: () => ({ activo: true, ultimo_acceso: null, avatar_url: null, created_at: nowTs(), updated_at: nowTs() }),
  facultades: () => ({ activo: true, created_at: nowTs() }),
  carreras: () => ({ duracion_semestres: 10, activo: true, created_at: nowTs() }),
  periodos_academicos: () => ({ es_actual: false, activo: true, created_at: nowTs() }),
  asignaturas: () => ({ horas_teoria: 2, horas_practica: 2, activo: true, created_at: nowTs() }),
  cursos: () => ({ modalidad: 'VIRTUAL', cupo_maximo: 40, activo: true, created_at: nowTs(), updated_at: nowTs() }),
  matriculas: () => ({ estado: 'ACTIVO', nota_final: null, fecha_matricula: nowTs(), updated_at: nowTs() }),
  modulos: () => ({ orden: 1, visible: true, created_at: nowTs(), updated_at: nowTs() }),
  materiales: () => ({ orden: 1, visible: true, created_at: nowTs() }),
  progreso_materiales: () => ({ completado: true, visto_en: nowTs() }),
  tareas: () => ({ puntaje_maximo: 20, tipo_entrega: 'ARCHIVO', fecha_apertura: nowTs(), permite_entrega_tardia: false, activo: true, created_at: nowTs(), updated_at: nowTs() }),
  entregas: () => ({ fecha_entrega: nowTs(), estado: 'ENTREGADO', updated_at: nowTs() }),
  evaluaciones: () => ({ tipo: 'QUIZ', intentos_permitidos: 1, puntaje_total: 20, barajar_preguntas: false, activo: true, created_at: nowTs() }),
  preguntas: () => ({ tipo: 'OPCION_MULTIPLE', puntaje: 1, orden: 1 }),
  opciones_respuesta: () => ({ es_correcta: false, orden: 1 }),
  intentos_evaluacion: () => ({ numero_intento: 1, fecha_inicio: nowTs(), fecha_fin: null, puntaje_obtenido: null, estado: 'EN_PROGRESO' }),
  respuestas_estudiante: () => ({ puntaje_asignado: 0 }),
  anuncios: () => ({ fijado: false, created_at: nowTs(), updated_at: nowTs() }),
  foros: () => ({ cerrado: false, created_at: nowTs() }),
  foro_publicaciones: () => ({ parent_id: null, created_at: nowTs(), updated_at: nowTs() }),
  sesiones_en_vivo: () => ({ plataforma: 'ZOOM', duracion_min: 90, created_at: nowTs() }),
  asistencias: () => ({ estado: 'PRESENTE', created_at: nowTs() }),
  notificaciones: () => ({ tipo: 'SISTEMA', leida: false, created_at: nowTs() }),
  auditoria: () => ({ created_at: nowTs() }),
};

// Tablas con trigger trg_*_updated_at
const CON_UPDATED_AT = new Set(['usuarios', 'cursos', 'matriculas', 'modulos', 'tareas', 'entregas', 'anuncios', 'foro_publicaciones']);
// Tablas que no se auditan (ruido)
const SIN_AUDITORIA = new Set(['auditoria', 'notificaciones', 'progreso_materiales', 'respuestas_estudiante']);

// --- Estado ------------------------------------------------------------------
let db = load();
let auditUserId = null;
const fakeIp = `192.168.1.${20 + Math.floor(Math.random() * 200)}`;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* almacenamiento corrupto: se regenera */
  }
  const seed = buildSeed();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function resetDatabase() {
  db = buildSeed();
  persist();
}

export function setAuditUser(id) {
  auditUserId = id;
}

// --- Lectura -----------------------------------------------------------------
export const table = (name) => {
  if (!db[name]) throw new ApiError(`relation "${name}" does not exist`, 500, 'SQL_ERROR');
  return db[name];
};
export const byId = (name, id) => table(name).find((r) => r.id === Number(id)) || null;
export const where = (name, pred) => table(name).filter(pred);
export const findOne = (name, pred) => table(name).find(pred) || null;

export function mustGet(name, id, label = 'Registro') {
  const r = byId(name, id);
  if (!r) throw new ApiError(`${label} no encontrado`, 404, 'NOT_FOUND');
  return r;
}

// --- Escritura -----------------------------------------------------------------
function nextId(name) {
  return table(name).reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

function checkUnique(name, row) {
  for (const cols of UNIQUE[name] || []) {
    if (cols.some((col) => row[col] == null || row[col] === '')) continue;
    const dup = table(name).find((r) => r.id !== row.id && cols.every((col) => String(r[col]).toLowerCase() === String(row[col]).toLowerCase()));
    if (dup) {
      throw new ApiError(`Ya existe un registro con el mismo valor de ${cols.join(' + ')} en ${name}.`, 409, 'UNIQUE_VIOLATION');
    }
  }
}

function checkFks(name, row) {
  for (const [child, col, parent] of FKS) {
    if (child !== name || row[col] == null) continue;
    if (!byId(parent, row[col])) {
      throw new ApiError(`La referencia ${col}=${row[col]} no existe en ${parent}.`, 409, 'FK_VIOLATION');
    }
  }
}

function audit(tabla, accion, registro_id, antes, despues) {
  if (SIN_AUDITORIA.has(tabla)) return;
  const strip = (o) => {
    if (!o) return null;
    const { password_hash, ...rest } = o;
    return password_hash ? { ...rest, password_hash: '***' } : rest;
  };
  table('auditoria').push({
    id: nextId('auditoria'), usuario_id: auditUserId, tabla, accion, registro_id,
    datos_antes: strip(antes), datos_despues: strip(despues), ip: fakeIp, created_at: nowTs(),
  });
}

export function insert(name, data) {
  const row = { ...(DEFAULTS[name]?.() || {}), ...data, id: nextId(name) };
  checkUnique(name, row);
  checkFks(name, row);
  table(name).push(row);
  audit(name, 'INSERT', row.id, null, row);
  persist();
  return row;
}

export function update(name, id, changes) {
  const row = mustGet(name, id);
  const antes = { ...row };
  const candidate = { ...row, ...changes, id: row.id };
  if (CON_UPDATED_AT.has(name)) candidate.updated_at = nowTs(); // fn_actualizar_updated_at()
  checkUnique(name, candidate);
  checkFks(name, candidate);
  Object.assign(row, candidate);
  const cambios = Object.keys(changes).filter((k) => JSON.stringify(antes[k]) !== JSON.stringify(row[k]));
  if (cambios.length) {
    audit(name, 'UPDATE', row.id, Object.fromEntries(cambios.map((k) => [k, antes[k]])), Object.fromEntries(cambios.map((k) => [k, row[k]])));
  }
  persist();
  return row;
}

/** DELETE con semántica ON DELETE CASCADE / SET NULL / RESTRICT */
export function remove(name, id) {
  const plan = []; // [tabla, id]
  const nulls = []; // [tabla, id, col]
  const visit = (tbl, rid) => {
    if (plan.some(([t, i]) => t === tbl && i === rid)) return;
    plan.push([tbl, rid]);
    for (const [child, col, parent, action] of FKS) {
      if (parent !== tbl) continue;
      const hijos = table(child).filter((r) => r[col] === rid);
      if (!hijos.length) continue;
      if (action === 'RESTRICT') {
        throw new ApiError(`No se puede eliminar: existen ${hijos.length} registro(s) en ${child} que dependen de este ${tbl.replace(/s$/, '')}.`, 409, 'FK_RESTRICT');
      }
      hijos.forEach((h) => (action === 'CASCADE' ? visit(child, h.id) : nulls.push([child, h.id, col])));
    }
  };
  mustGet(name, id);
  visit(name, Number(id));
  nulls.forEach(([t, rid, col]) => {
    const r = byId(t, rid);
    if (r) r[col] = null;
  });
  plan.forEach(([t, rid]) => {
    const idx = table(t).findIndex((r) => r.id === rid);
    if (idx >= 0) {
      const [old] = table(t).splice(idx, 1);
      if (t === name && rid === Number(id)) audit(t, 'DELETE', rid, old, null);
    }
  });
  persist();
  return { eliminados: plan.length };
}

export function stats() {
  return Object.fromEntries(Object.keys(db).map((k) => [k, db[k].length]));
}
