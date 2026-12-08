// ============================================================================
// Datos semilla de EduPro. Cada clave corresponde a una tabla del script DDL
// (PostgreSQL) y cada objeto a una fila, con los mismos nombres de columna.
// Las fechas de tareas/evaluaciones/sesiones son relativas a "hoy" para que
// la demo siempre tenga actividades pendientes y vencidas.
// ============================================================================
import { rel, toTs, toDateStr } from '../utils/format';

export const DEMO_PASSWORD = 'edupro123';

/** "Hash" simulado (no criptográfico): solo para imitar password_hash. */
export function hashPassword(pw) {
  let h = 5381;
  for (let i = 0; i < pw.length; i++) h = ((h << 5) + h + pw.charCodeAt(i)) >>> 0;
  return `$sim$${h.toString(16).padStart(8, '0')}`;
}

function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
export { uuid };

// PRNG determinista (mulberry32) para que la semilla sea reproducible
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSeed() {
  const rnd = mulberry32(2026);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const between = (a, b) => a + rnd() * (b - a);
  const round2 = (n) => Math.round(n * 100) / 100;
  const created = rel(-120, 9, 0);

  // ---------------------------------------------------------------- roles
  const roles = [
    { id: 1, nombre: 'ADMIN', descripcion: 'Administrador general de la plataforma universitaria', created_at: created },
    { id: 2, nombre: 'COORDINADOR', descripcion: 'Coordinador académico de facultad o carrera', created_at: created },
    { id: 3, nombre: 'DOCENTE', descripcion: 'Profesor encargado de impartir cursos y calificar', created_at: created },
    { id: 4, nombre: 'ESTUDIANTE', descripcion: 'Alumno matriculado en el aula virtual', created_at: created },
  ];

  // ---------------------------------------------------------------- usuarios
  const pw = hashPassword(DEMO_PASSWORD);
  const u = (id, rol_id, codigo, dni, nombres, apellidos, email, telefono) => ({
    id, uuid: uuid(), rol_id, codigo_universitario: codigo, dni, nombres, apellidos, email,
    password_hash: pw, telefono, avatar_url: null, activo: true,
    ultimo_acceso: rel(-Math.floor(rnd() * 5), 8 + Math.floor(rnd() * 10), 15),
    created_at: created, updated_at: created,
  });
  const usuarios = [
    u(1, 1, 'ADM-0001', '40112233', 'Administrador', 'General', 'admin@edupro.edu.pe', '01 555 0100'),
    u(2, 2, 'COO-0001', '41223344', 'Rosa', 'Quispe Huamán', 'coordinacion@edupro.edu.pe', '987 111 222'),
    u(3, 3, 'DOC-0101', '42334455', 'Carlos', 'Mendoza Ríos', 'cmendoza@edupro.edu.pe', '987 222 333'),
    u(4, 3, 'DOC-0102', '43445566', 'Lucía', 'Fernández Torres', 'lfernandez@edupro.edu.pe', '987 333 444'),
    u(5, 3, 'DOC-0103', '44556677', 'Jorge', 'Salazar Paredes', 'jsalazar@edupro.edu.pe', '987 444 555'),
    u(6, 4, '20231001', '72110001', 'Ana', 'Gutiérrez López', 'ana.gutierrez@edupro.edu.pe', '955 100 001'),
    u(7, 4, '20231002', '72110002', 'Bruno', 'Castillo Vega', 'bruno.castillo@edupro.edu.pe', '955 100 002'),
    u(8, 4, '20231003', '72110003', 'Camila', 'Rojas Medina', 'camila.rojas@edupro.edu.pe', '955 100 003'),
    u(9, 4, '20231004', '72110004', 'Diego', 'Vargas Soto', 'diego.vargas@edupro.edu.pe', '955 100 004'),
    u(10, 4, '20231005', '72110005', 'Elena', 'Chávez Ramírez', 'elena.chavez@edupro.edu.pe', '955 100 005'),
    u(11, 4, '20231006', '72110006', 'Fernando', 'Ramos Aguilar', 'fernando.ramos@edupro.edu.pe', '955 100 006'),
    u(12, 4, '20231007', '72110007', 'Gabriela', 'Flores Navarro', 'gabriela.flores@edupro.edu.pe', '955 100 007'),
    u(13, 4, '20231008', '72110008', 'Héctor', 'Delgado Cruz', 'hector.delgado@edupro.edu.pe', '955 100 008'),
  ];

  // ---------------------------------------------------------------- estructura académica
  const facultades = [
    { id: 1, codigo: 'FIIS', nombre: 'Facultad de Ingeniería Industrial y de Sistemas', descripcion: 'Carreras de ingeniería y tecnología', activo: true, created_at: created },
    { id: 2, codigo: 'FCE', nombre: 'Facultad de Ciencias Empresariales', descripcion: 'Administración, contabilidad y negocios', activo: true, created_at: created },
  ];
  const carreras = [
    { id: 1, facultad_id: 1, codigo: 'ING-SIS', nombre: 'Ingeniería de Sistemas', duracion_semestres: 10, activo: true, created_at: created },
    { id: 2, facultad_id: 1, codigo: 'ING-IND', nombre: 'Ingeniería Industrial', duracion_semestres: 10, activo: true, created_at: created },
    { id: 3, facultad_id: 2, codigo: 'ADM', nombre: 'Administración de Empresas', duracion_semestres: 10, activo: true, created_at: created },
  ];
  const periodos_academicos = [
    { id: 1, codigo: '2026-I', nombre: 'Semestre Académico 2026-I', fecha_inicio: '2026-03-16', fecha_fin: '2026-07-18', es_actual: false, activo: true, created_at: created },
    { id: 2, codigo: '2026-II', nombre: 'Semestre Académico 2026-II', fecha_inicio: '2026-08-17', fecha_fin: '2026-12-19', es_actual: true, activo: true, created_at: created },
  ];
  const a = (id, carrera_id, codigo, nombre, descripcion, creditos, ht, hp, ciclo) => ({
    id, carrera_id, codigo, nombre, descripcion, creditos, horas_teoria: ht, horas_practica: hp, ciclo, activo: true, created_at: created,
  });
  const asignaturas = [
    a(1, 1, 'SIS-301', 'Base de Datos II', 'Diseño avanzado, SQL procedural, transacciones y optimización en PostgreSQL.', 4, 2, 4, 5),
    a(2, 1, 'SIS-405', 'Ingeniería de Software', 'Procesos, requisitos, arquitectura y calidad del software.', 4, 3, 2, 7),
    a(3, 1, 'SIS-210', 'Programación Orientada a Objetos', 'Clases, herencia, polimorfismo y patrones de diseño.', 4, 2, 4, 3),
    a(4, 1, 'SIS-502', 'Inteligencia Artificial', 'Búsqueda, aprendizaje automático y redes neuronales.', 4, 3, 2, 8),
    a(5, 2, 'IND-220', 'Investigación de Operaciones', 'Programación lineal, método simplex y modelos de redes.', 3, 2, 2, 5),
    a(6, 3, 'ADM-110', 'Fundamentos de Administración', 'Proceso administrativo y teoría organizacional.', 3, 3, 0, 1),
    a(7, 1, 'SIS-101', 'Introducción a la Programación', 'Algoritmos, estructuras de control y funciones.', 4, 2, 4, 1),
    a(8, 3, 'ADM-305', 'Marketing Estratégico', 'Segmentación, posicionamiento y plan de marketing.', 3, 2, 2, 5),
  ];

  // ---------------------------------------------------------------- cursos
  const c = (id, asignatura_id, periodo_id, docente_id, codigo_seccion, modalidad, cupo_maximo, codigo_acceso) => ({
    id, uuid: uuid(), asignatura_id, periodo_id, docente_id, codigo_seccion, modalidad, cupo_maximo, codigo_acceso,
    imagen_portada: null, silabo_url: `https://recursos.edupro.edu.pe/silabos/${asignatura_id}-${codigo_seccion}.pdf`,
    activo: true, created_at: created, updated_at: created,
  });
  const cursos = [
    c(1, 1, 2, 3, 'A', 'HIBRIDO', 40, 'BD2-26A'),
    c(2, 2, 2, 3, 'A', 'VIRTUAL', 35, 'ISW-26A'),
    c(3, 4, 2, 4, 'A', 'VIRTUAL', 30, 'IA-26A'),
    c(4, 5, 2, 5, 'B', 'PRESENCIAL', 40, 'IO-26B'),
    c(5, 3, 2, 4, 'A', 'VIRTUAL', 40, 'POO-26A'),
    c(6, 7, 1, 3, 'A', 'VIRTUAL', 40, null),
    c(7, 8, 2, 5, 'A', 'HIBRIDO', 35, 'MKT-26A'),
  ];

  // ---------------------------------------------------------------- matrículas
  const matriculas = [];
  const matricular = (curso_id, ids, extra = {}) =>
    ids.forEach((estudiante_id) =>
      matriculas.push({
        id: matriculas.length + 1, curso_id, estudiante_id, estado: 'ACTIVO', nota_final: null,
        fecha_matricula: rel(-110, 10, 0), updated_at: rel(-110, 10, 0), ...(extra[estudiante_id] || {}),
      }),
    );
  matricular(1, [6, 7, 8, 9, 10, 11, 12]);
  matricular(2, [6, 7, 9, 10, 13], { 13: { estado: 'RETIRADO' } });
  matricular(3, [6, 8, 10, 11, 12, 13]);
  matricular(4, [7, 11, 12, 13]);
  matricular(5, [6, 7, 8, 9]);
  matricular(7, [10, 12, 13]);
  matricular(6, [6, 7, 8, 9], {
    6: { estado: 'APROBADO', nota_final: 16.5 },
    7: { estado: 'APROBADO', nota_final: 14 },
    8: { estado: 'DESAPROBADO', nota_final: 9.5 },
    9: { estado: 'RETIRADO' },
  });
  const activosDe = (cursoId) =>
    matriculas.filter((m) => m.curso_id === cursoId && m.estado !== 'RETIRADO').map((m) => m.estudiante_id);

  // ---------------------------------------------------------------- módulos y materiales
  const TEXTO_RESUMEN = (tema) =>
    `En esta unidad revisamos los conceptos clave de ${tema.toLowerCase()}.\n\n` +
    `Objetivos:\n• Comprender los fundamentos teóricos.\n• Aplicarlos en ejercicios guiados.\n• Resolver el caso práctico de la semana.\n\n` +
    `Recuerda revisar la lectura obligatoria antes de la clase en vivo y traer tus dudas al foro del curso.`;

  const contenido = {
    1: [
      ['Unidad 1: Modelo relacional avanzado', 'Normalización, dependencias funcionales y diseño lógico.', [
        ['PDF', 'Lectura: Normalización hasta 5FN'], ['VIDEO', 'Clase grabada: dependencias funcionales'],
        ['PRESENTACION', 'Diapositivas de la Unidad 1'], ['TEXTO', 'Resumen de la unidad']]],
      ['Unidad 2: SQL avanzado y PL/pgSQL', 'Funciones de ventana, CTE, procedimientos y triggers.', [
        ['PDF', 'Guía de funciones de ventana'], ['VIDEO', 'Taller: CTE recursivas'],
        ['ARCHIVO', 'Script de práctica (universidad.sql)'], ['ENLACE', 'Documentación oficial de PostgreSQL', 'https://www.postgresql.org/docs/']]],
      ['Unidad 3: Transacciones y concurrencia', 'Propiedades ACID, niveles de aislamiento y bloqueos.', [
        ['PRESENTACION', 'ACID y niveles de aislamiento'], ['VIDEO', 'Demostración de bloqueos y deadlocks'], ['TEXTO', 'Ejercicios propuestos']]],
      ['Unidad 4: Optimización e índices', 'Planes de ejecución, índices B-Tree, GIN y particionamiento.', [
        ['PDF', 'Lectura: EXPLAIN ANALYZE'], ['VIDEO', 'Clase: estrategias de indexación']], false],
    ],
    2: [
      ['Unidad 1: Procesos de software', 'Modelos de proceso tradicionales y ágiles.', [
        ['PDF', 'Lectura: Modelos de proceso'], ['PRESENTACION', 'Scrum y Kanban'], ['VIDEO', 'Charla: agilidad en equipos reales']]],
      ['Unidad 2: Ingeniería de requisitos', 'Elicitación, especificación y validación.', [
        ['PDF', 'Plantilla de especificación (IEEE 830)'], ['TEXTO', 'Historias de usuario: buenas prácticas'], ['ENLACE', 'Guía de casos de uso', 'https://www.uml.org/']]],
      ['Unidad 3: Arquitectura y diseño', 'Estilos arquitectónicos y principios de diseño.', [
        ['PRESENTACION', 'Patrones arquitectónicos'], ['VIDEO', 'Clase: microservicios vs. monolito'], ['PDF', 'Lectura: principios SOLID']]],
    ],
    3: [
      ['Unidad 1: Fundamentos y búsqueda', 'Agentes inteligentes, búsqueda no informada e informada.', [
        ['PDF', 'Lectura: agentes inteligentes'], ['VIDEO', 'Clase: algoritmo A*'], ['PRESENTACION', 'Heurísticas admisibles']]],
      ['Unidad 2: Aprendizaje automático', 'Regresión, clasificación y evaluación de modelos.', [
        ['PDF', 'Regresión y clasificación'], ['VIDEO', 'Notebook: k-NN paso a paso'], ['ENLACE', 'Dataset Iris (UCI)', 'https://archive.ics.uci.edu/dataset/53/iris']]],
      ['Unidad 3: Redes neuronales', 'Perceptrón, backpropagation y redes profundas.', [
        ['PRESENTACION', 'Perceptrón multicapa'], ['VIDEO', 'Clase: retropropagación'], ['TEXTO', 'Resumen de la unidad']]],
    ],
    4: [
      ['Unidad 1: Programación lineal', 'Formulación de modelos y método gráfico.', [
        ['PDF', 'Lectura: formulación de modelos'], ['PRESENTACION', 'Método gráfico'], ['ARCHIVO', 'Plantilla Excel Solver']]],
      ['Unidad 2: Método simplex', 'Tabla simplex, dualidad y análisis de sensibilidad.', [
        ['VIDEO', 'Clase: simplex paso a paso'], ['PDF', 'Ejercicios resueltos']]],
    ],
    5: [
      ['Unidad 1: Clases y objetos', 'Encapsulamiento, constructores y UML de clases.', [
        ['PDF', 'Lectura: fundamentos de POO'], ['VIDEO', 'Clase: clases en Java'], ['TEXTO', 'Resumen de la unidad']]],
      ['Unidad 2: Herencia y polimorfismo', 'Jerarquías, clases abstractas e interfaces.', [
        ['PRESENTACION', 'Herencia vs. composición'], ['VIDEO', 'Taller: interfaces'], ['ARCHIVO', 'Código de ejemplo (zip)']]],
      ['Unidad 3: Patrones de diseño', 'Patrones creacionales, estructurales y de comportamiento.', [
        ['PDF', 'Catálogo de patrones GoF'], ['ENLACE', 'Refactoring Guru', 'https://refactoring.guru/es/design-patterns']]],
    ],
    6: [
      ['Unidad 1: Algoritmos', 'Pseudocódigo y diagramas de flujo.', [['PDF', 'Lectura: algoritmos'], ['VIDEO', 'Clase grabada']]],
      ['Unidad 2: Funciones', 'Modularidad y recursividad.', [['PRESENTACION', 'Funciones'], ['TEXTO', 'Resumen de la unidad']]],
    ],
    7: [
      ['Unidad 1: Análisis del entorno', 'Análisis PESTEL y de las cinco fuerzas.', [['PDF', 'Lectura: análisis estratégico'], ['PRESENTACION', 'PESTEL']]],
      ['Unidad 2: Segmentación y posicionamiento', 'Mercado objetivo y propuesta de valor.', [['VIDEO', 'Clase: segmentación'], ['TEXTO', 'Resumen de la unidad']]],
    ],
  };

  const modulos = [];
  const materiales = [];
  const EXT = { PDF: 'pdf', PRESENTACION: 'pptx', ARCHIVO: 'zip', VIDEO: 'mp4' };
  Object.entries(contenido).forEach(([cursoId, mods]) => {
    mods.forEach(([titulo, descripcion, mats, visible = true], i) => {
      const modulo = {
        id: modulos.length + 1, curso_id: Number(cursoId), titulo, descripcion, orden: i + 1, visible,
        fecha_publicacion: visible ? rel(-100 + i * 21, 8, 0) : rel(7, 8, 0),
        created_at: rel(-105, 9, 0), updated_at: rel(-105, 9, 0),
      };
      modulos.push(modulo);
      mats.forEach(([tipo, mt, url], j) => {
        const id = materiales.length + 1;
        materiales.push({
          id, modulo_id: modulo.id, titulo: mt,
          descripcion: tipo === 'VIDEO' ? `Duración aproximada: ${20 + Math.floor(rnd() * 60)} minutos.` : null,
          tipo,
          url_recurso: tipo === 'TEXTO' ? null : url || `https://recursos.edupro.edu.pe/cursos/${cursoId}/m${modulo.id}/material-${id}.${EXT[tipo] || 'html'}`,
          contenido: tipo === 'TEXTO' ? TEXTO_RESUMEN(titulo.split(': ')[1] || titulo) : null,
          tamano_bytes: ['PDF', 'PRESENTACION', 'ARCHIVO', 'VIDEO'].includes(tipo)
            ? Math.floor((tipo === 'VIDEO' ? between(80, 400) : between(0.3, 8)) * 1024 * 1024) : null,
          orden: j + 1, visible: true, created_at: rel(-104, 9, 0),
        });
      });
    });
  });

  // progreso: los estudiantes completaron parte de los materiales
  const progreso_materiales = [];
  materiales.forEach((mat) => {
    const mod = modulos.find((m) => m.id === mat.modulo_id);
    if (!mod.visible) return;
    activosDe(mod.curso_id).forEach((est) => {
      const prob = mod.orden === 1 ? 0.9 : mod.orden === 2 ? 0.6 : 0.25;
      if (rnd() < prob) {
        progreso_materiales.push({
          id: progreso_materiales.length + 1, material_id: mat.id, estudiante_id: est, completado: true,
          visto_en: rel(-90 + mod.orden * 20 + Math.floor(rnd() * 10), 20, 0),
        });
      }
    });
  });

  // ---------------------------------------------------------------- tareas y entregas
  const modDe = (cursoId, orden) => modulos.find((m) => m.curso_id === cursoId && m.orden === orden)?.id ?? null;
  const tareas = [];
  const t = (curso_id, ordenMod, titulo, instrucciones, dias, extra = {}) => {
    const fecha_limite = rel(dias, 23, 59);
    tareas.push({
      id: tareas.length + 1, curso_id, modulo_id: modDe(curso_id, ordenMod), titulo, instrucciones,
      puntaje_maximo: 20, peso_porcentual: 15, tipo_entrega: 'ARCHIVO',
      fecha_apertura: rel(dias - 14, 8, 0), fecha_limite, permite_entrega_tardia: false, activo: true,
      created_at: rel(dias - 15, 9, 0), updated_at: rel(dias - 15, 9, 0), ...extra,
    });
    return tareas.length;
  };
  const tareasPlan = [
    // [id_tarea, modo]  modo: 'calificada' | 'pendiente' | 'abierta'
    [t(1, 1, 'Diseño normalizado de BD universitaria', 'Diseña el modelo lógico de una base de datos para gestionar matrículas universitarias. Justifica cada paso de normalización hasta 3FN y entrega el diagrama ER y el script DDL.', -20, { peso_porcentual: 20 }), 'calificada'],
    [t(1, 2, 'Procedimientos almacenados en PL/pgSQL', 'Implementa tres funciones en PL/pgSQL: cálculo de promedio ponderado, registro de matrícula con validación de cupo y un trigger de auditoría. Sube un archivo .sql comentado.', 3, { tipo_entrega: 'MIXTO' }), 'abierta'],
    [t(1, 4, 'Proyecto final: optimización de consultas', 'Analiza 5 consultas lentas con EXPLAIN ANALYZE, propone índices y documenta la mejora en un informe PDF.', 12, { permite_entrega_tardia: true, peso_porcentual: 30 }), 'futura'],
    [t(2, 2, 'Documento de requisitos (SRS)', 'Elabora el documento de especificación de requisitos de software para el caso de estudio "Biblioteca Digital" siguiendo la plantilla IEEE 830.', -10), 'calificada'],
    [t(2, 3, 'Diagrama de arquitectura', 'Propón una arquitectura para el sistema "Biblioteca Digital". Incluye un diagrama C4 (niveles 1 y 2) y comparte el enlace al tablero.', 5, { tipo_entrega: 'ENLACE' }), 'abierta'],
    [t(3, 1, 'Implementación de A*', 'Implementa el algoritmo A* para resolver el 8-puzzle con dos heurísticas distintas y compara su desempeño.', -15), 'calificada'],
    [t(3, 2, 'Clasificador k-NN', 'Implementa k-NN desde cero sobre el dataset Iris. Reporta exactitud con validación cruzada para k = 1..15.', 1, { permite_entrega_tardia: true }), 'abierta'],
    [t(4, 1, 'Modelo de programación lineal', 'Formula y resuelve el caso de la fábrica de muebles. Presenta la formulación, la solución gráfica y la interpretación.', -4), 'pendiente'],
    [t(4, 2, 'Método simplex', 'Resuelve los ejercicios 3, 5 y 8 del capítulo 4 usando la tabla simplex.', 6), 'futura'],
    [t(5, 2, 'Herencia y polimorfismo', 'Modela una jerarquía de figuras geométricas con clases abstractas e interfaces. Incluye pruebas unitarias.', -5, { permite_entrega_tardia: true }), 'pendiente'],
    [t(5, 3, 'Reflexión: patrones de diseño', 'Escribe una reflexión (300-500 palabras) sobre un patrón de diseño que hayas usado o visto en un proyecto real.', 9, { tipo_entrega: 'TEXTO' }), 'futura'],
    [t(6, 2, 'Proyecto final', 'Desarrolla una calculadora de notas con funciones.', -150, { fecha_apertura: rel(-170, 8, 0) }), 'calificada'],
    [t(7, 1, 'Análisis PESTEL', 'Realiza el análisis PESTEL de una empresa peruana de tu elección.', 4), 'abierta'],
  ];

  const RETRO = [
    'Excelente trabajo, muy bien fundamentado.',
    'Buen trabajo. Revisa la justificación de algunos pasos.',
    'Cumple con lo solicitado, pero falta profundizar en el análisis.',
    'Entrega incompleta: faltan secciones importantes. Revisa la rúbrica.',
    'Muy buena presentación y orden. ¡Sigue así!',
  ];
  const entregas = [];
  tareasPlan.forEach(([tareaId, modo]) => {
    const tarea = tareas[tareaId - 1];
    const curso = cursos.find((cc) => cc.id === tarea.curso_id);
    const lim = new Date(tarea.fecha_limite);
    activosDe(tarea.curso_id).forEach((est) => {
      let entrega = null;
      const base = {
        tarea_id: tareaId, estudiante_id: est,
        contenido_texto: tarea.tipo_entrega === 'TEXTO' ? 'Adjunto mi desarrollo de la actividad.' : null,
        archivo_url: ['ARCHIVO', 'MIXTO'].includes(tarea.tipo_entrega) ? `https://recursos.edupro.edu.pe/entregas/t${tareaId}/e${est}.pdf` : null,
        enlace_url: tarea.tipo_entrega === 'ENLACE' ? 'https://miro.com/app/board/ejemplo' : null,
        calificacion: null, retroalimentacion: null, calificado_por: null, fecha_calificacion: null,
      };
      if (modo === 'calificada' && rnd() < 0.92) {
        const nota = round2(between(10, 20));
        const fe = new Date(lim.getTime() - between(0.2, 4) * 86400000);
        entrega = {
          ...base, fecha_entrega: toTs(fe), estado: 'CALIFICADO', calificacion: Math.round(nota * 2) / 2,
          retroalimentacion: nota >= 17 ? RETRO[0] : nota >= 14 ? pick([RETRO[1], RETRO[4]]) : nota >= 12 ? RETRO[2] : RETRO[3],
          calificado_por: curso.docente_id, fecha_calificacion: toTs(new Date(lim.getTime() + 3 * 86400000)),
        };
      } else if (modo === 'pendiente' && rnd() < 0.85) {
        const tarde = tarea.permite_entrega_tardia && rnd() < 0.3;
        const fe = new Date(lim.getTime() + (tarde ? between(0.1, 1.5) : -between(0.1, 3)) * 86400000);
        entrega = { ...base, fecha_entrega: toTs(fe), estado: tarde ? 'TARDIO' : 'ENTREGADO' };
      } else if (modo === 'abierta' && est !== 6 && rnd() < 0.4) {
        entrega = { ...base, fecha_entrega: rel(-1, 15 + Math.floor(rnd() * 6), 10), estado: 'ENTREGADO' };
      }
      if (entrega) entregas.push({ id: entregas.length + 1, ...entrega, updated_at: entrega.fecha_calificacion || entrega.fecha_entrega });
    });
  });
  // Ana (6) ya entregó la tarea de POO (pendiente de calificar)
  const anaPoo = entregas.find((e) => e.tarea_id === 10 && e.estudiante_id === 6);
  if (!anaPoo) {
    entregas.push({
      id: entregas.length + 1, tarea_id: 10, estudiante_id: 6, contenido_texto: 'Adjunto el proyecto con pruebas JUnit.',
      archivo_url: 'https://recursos.edupro.edu.pe/entregas/t10/e6.zip', enlace_url: null, fecha_entrega: rel(-6, 21, 30),
      estado: 'ENTREGADO', calificacion: null, retroalimentacion: null, calificado_por: null, fecha_calificacion: null, updated_at: rel(-6, 21, 30),
    });
  }

  // ---------------------------------------------------------------- evaluaciones
  const evaluaciones = [];
  const preguntas = [];
  const opciones_respuesta = [];
  const ev = (curso_id, ordenMod, titulo, descripcion, tipo, ini, fin, extra, banco) => {
    const id = evaluaciones.length + 1;
    evaluaciones.push({
      id, curso_id, modulo_id: modDe(curso_id, ordenMod), titulo, descripcion, tipo,
      tiempo_limite_min: 20, intentos_permitidos: 1, puntaje_total: 20,
      fecha_inicio: ini, fecha_fin: fin, barajar_preguntas: false, activo: true, created_at: rel(-60, 9, 0), ...extra,
    });
    const puntaje = round2(20 / banco.length);
    banco.forEach(([tipoP, enunciado, ops, correcta], i) => {
      const pid = preguntas.length + 1;
      preguntas.push({ id: pid, evaluacion_id: id, enunciado, tipo: tipoP, puntaje, orden: i + 1 });
      const lista = tipoP === 'VERDADERO_FALSO' ? ['Verdadero', 'Falso'] : ops;
      lista.forEach((texto, j) =>
        opciones_respuesta.push({ id: opciones_respuesta.length + 1, pregunta_id: pid, texto, es_correcta: j === correcta, orden: j + 1 }),
      );
    });
    return id;
  };
  const OM = 'OPCION_MULTIPLE', VF = 'VERDADERO_FALSO', RC = 'RESPUESTA_CORTA';

  const evalPlan = [
    [ev(1, 1, 'Quiz 1: Normalización', 'Evaluación corta sobre formas normales.', 'QUIZ', rel(-14, 8, 0), rel(-13, 23, 59), { tiempo_limite_min: 15 }, [
      [OM, '¿Qué forma normal elimina las dependencias transitivas?', ['1FN', '2FN', '3FN', 'FNBC'], 2],
      [VF, 'Una tabla en 2FN siempre está en 3FN.', null, 1],
      [OM, '¿Qué representa una dependencia funcional X → Y?', ['X determina unívocamente a Y', 'Y determina unívocamente a X', 'X e Y son claves', 'X e Y son independientes'], 0],
      [RC, '¿Cómo se llama el atributo (o conjunto) que identifica de forma única a cada fila?', ['clave primaria'], 0],
    ]), 'completada'],
    [ev(1, 2, 'Examen Parcial', 'Abarca las unidades 1 y 2. Tienes un único intento de 30 minutos.', 'PARCIAL', rel(-1, 8, 0), rel(4, 23, 59), { tiempo_limite_min: 30 }, [
      [OM, '¿Qué cláusula permite definir una CTE en PostgreSQL?', ['WITH', 'DEFINE', 'USING', 'LET'], 0],
      [OM, '¿Qué función de ventana asigna un número consecutivo sin saltos ante empates?', ['RANK()', 'DENSE_RANK()', 'ROW_NUMBER()', 'NTILE()'], 1],
      [VF, 'Un trigger BEFORE UPDATE puede modificar NEW antes de guardar la fila.', null, 0],
      [OM, '¿Qué lenguaje procedural viene incluido por defecto en PostgreSQL?', ['T-SQL', 'PL/SQL', 'PL/pgSQL', 'SQL/PSM'], 2],
      [RC, 'Palabra clave para devolver el resultado en una función PL/pgSQL:', ['return'], 0],
    ]), 'abierta'],
    [ev(1, 3, 'Examen Final', 'Evaluación integral del curso.', 'FINAL', rel(10, 8, 0), rel(11, 23, 59), { tiempo_limite_min: 60 }, [
      [OM, '¿Qué nivel de aislamiento evita lecturas fantasma en el estándar SQL?', ['READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE', 'READ UNCOMMITTED'], 2],
      [VF, 'Un índice siempre mejora el rendimiento de los INSERT.', null, 1],
      [OM, '¿Qué comando muestra el plan de ejecución real de una consulta?', ['SHOW PLAN', 'EXPLAIN ANALYZE', 'DESCRIBE', 'TRACE'], 1],
    ]), 'futura'],
    [ev(2, 1, 'Quiz: Metodologías ágiles', 'Preguntas sobre Scrum, Kanban y el Manifiesto Ágil.', 'QUIZ', rel(-2, 8, 0), rel(3, 23, 59), { intentos_permitidos: 2, barajar_preguntas: true }, [
      [OM, '¿Quién es responsable de maximizar el valor del producto en Scrum?', ['Scrum Master', 'Product Owner', 'Equipo de desarrollo', 'Stakeholders'], 1],
      [OM, '¿Cuál es la duración máxima recomendada de un sprint?', ['1 semana', '2 semanas', '1 mes', '3 meses'], 2],
      [VF, 'Kanban prescribe roles fijos como Scrum.', null, 1],
      [OM, 'El Manifiesto Ágil valora más…', ['Procesos y herramientas', 'Documentación extensiva', 'Individuos e interacciones', 'Negociación contractual'], 2],
    ]), 'abierta'],
    [ev(3, 1, 'Práctica: búsqueda informada', 'Práctica de autoevaluación. Tienes 3 intentos.', 'PRACTICA', rel(-10, 8, 0), rel(8, 23, 59), { intentos_permitidos: 3, tiempo_limite_min: null }, [
      [VF, 'Una heurística admisible nunca sobreestima el costo real.', null, 0],
      [OM, '¿Qué algoritmo usa f(n) = g(n) + h(n)?', ['BFS', 'DFS', 'A*', 'Hill Climbing'], 2],
      [OM, 'La búsqueda voraz (greedy) usa…', ['solo g(n)', 'solo h(n)', 'g(n) + h(n)', 'ninguna función'], 1],
      [RC, 'Nombre del problema clásico de deslizar fichas en una cuadrícula 3×3:', ['8-puzzle'], 0],
    ]), 'parcial'],
    [ev(3, 2, 'Examen Parcial de IA', 'Unidades 1 y 2.', 'PARCIAL', rel(-21, 8, 0), rel(-20, 23, 59), { tiempo_limite_min: 45 }, [
      [OM, '¿Qué métrica es adecuada para clases desbalanceadas?', ['Exactitud', 'F1-score', 'MSE', 'R²'], 1],
      [VF, 'k-NN requiere una fase de entrenamiento costosa.', null, 1],
      [OM, 'El sobreajuste se caracteriza por…', ['bajo error en entrenamiento y alto en prueba', 'alto error en ambos', 'bajo error en ambos', 'alto en entrenamiento y bajo en prueba'], 0],
      [OM, '¿Qué técnica divide los datos en k particiones para validar?', ['Bootstrapping', 'Validación cruzada', 'Dropout', 'Bagging'], 1],
    ]), 'completada'],
    [ev(4, 1, 'Quiz: programación lineal', 'Formulación y método gráfico.', 'QUIZ', rel(-1, 8, 0), rel(2, 23, 59), {}, [
      [VF, 'En un modelo de PL la función objetivo debe ser lineal.', null, 0],
      [OM, 'La región factible de un PL es…', ['siempre acotada', 'un conjunto convexo', 'siempre vacía', 'no convexa'], 1],
      [OM, 'La solución óptima de un PL (si existe) se encuentra en…', ['el centro de la región', 'un vértice', 'fuera de la región', 'el origen'], 1],
    ]), 'abierta'],
    [ev(5, 1, 'Quiz: clases y objetos', 'Conceptos básicos de POO.', 'QUIZ', rel(-30, 8, 0), rel(-29, 23, 59), {}, [
      [OM, '¿Qué principio oculta el estado interno de un objeto?', ['Herencia', 'Encapsulamiento', 'Polimorfismo', 'Abstracción'], 1],
      [VF, 'Un constructor puede tener tipo de retorno.', null, 1],
      [OM, 'Una instancia de una clase se denomina…', ['método', 'atributo', 'objeto', 'paquete'], 2],
      [RC, 'Palabra clave de Java para heredar de una clase:', ['extends'], 0],
    ]), 'completada'],
  ];

  const intentos_evaluacion = [];
  const respuestas_estudiante = [];
  evalPlan.forEach(([evalId, modo]) => {
    if (!['completada', 'parcial'].includes(modo)) return;
    const evaluacion = evaluaciones[evalId - 1];
    const pregs = preguntas.filter((p) => p.evaluacion_id === evalId);
    activosDe(evaluacion.curso_id).forEach((est) => {
      if (modo === 'parcial' && (est === 6 || rnd() < 0.5)) return;
      if (rnd() < 0.08) return;
      const habilidad = between(0.45, 0.95);
      const inicio = new Date(new Date(evaluacion.fecha_inicio).getTime() + between(1, 20) * 3600000);
      const intentoId = intentos_evaluacion.length + 1;
      let total = 0;
      pregs.forEach((p) => {
        const ops = opciones_respuesta.filter((o) => o.pregunta_id === p.id);
        const acierta = rnd() < habilidad;
        const correcta = ops.find((o) => o.es_correcta);
        let opcion_id = null, respuesta_texto = null;
        if (p.tipo === 'RESPUESTA_CORTA') respuesta_texto = acierta ? correcta.texto : 'no recuerdo';
        else opcion_id = acierta ? correcta.id : pick(ops.filter((o) => !o.es_correcta)).id;
        const pts = acierta ? Number(p.puntaje) : 0;
        total += pts;
        respuestas_estudiante.push({ id: respuestas_estudiante.length + 1, intento_id: intentoId, pregunta_id: p.id, opcion_id, respuesta_texto, puntaje_asignado: pts });
      });
      intentos_evaluacion.push({
        id: intentoId, evaluacion_id: evalId, estudiante_id: est, numero_intento: 1,
        fecha_inicio: toTs(inicio), fecha_fin: toTs(new Date(inicio.getTime() + between(6, 18) * 60000)),
        puntaje_obtenido: round2(total), estado: 'COMPLETADO',
      });
    });
  });

  // ---------------------------------------------------------------- anuncios
  const anuncios = [];
  const an = (curso_id, autor_id, titulo, contenido, dias, fijado = false) =>
    anuncios.push({ id: anuncios.length + 1, curso_id, autor_id, titulo, contenido, fijado, created_at: rel(dias, 9, 30), updated_at: rel(dias, 9, 30) });
  an(1, 3, '¡Bienvenidos a Base de Datos II!', 'Estimados estudiantes, bienvenidos al curso. Revisen el sílabo y la Unidad 1 antes de nuestra primera clase en vivo. Cualquier consulta, usen el foro general.', -105, true);
  an(1, 3, 'Examen parcial habilitado', 'El examen parcial ya está disponible en la pestaña Evaluaciones. Tienen un único intento de 30 minutos. ¡Éxitos!', -1);
  an(1, 3, 'Notas de la Tarea 1 publicadas', 'Ya pueden revisar sus calificaciones y la retroalimentación de la tarea de normalización.', -16);
  an(2, 3, 'Formación de equipos', 'Formen equipos de 4 integrantes para el proyecto del curso y regístrenlos en el foro "Equipos de proyecto" antes del viernes.', -90, true);
  an(2, 3, 'Cambio de horario de la clase en vivo', 'Esta semana la sesión en vivo se trasladará al jueves a las 19:00.', -3);
  an(3, 4, 'Bienvenida al curso de IA', 'Este semestre trabajaremos con Python y Jupyter. Instalen Anaconda siguiendo la guía de la Unidad 1.', -104, true);
  an(3, 4, 'Recordatorio: Clasificador k-NN', 'La tarea del clasificador k-NN vence mañana a las 23:59. Se aceptan entregas tardías con penalidad.', 0);
  an(4, 5, 'Material del simplex disponible', 'Subí los ejercicios resueltos del método simplex a la Unidad 2.', -5);
  an(5, 4, 'Retroalimentación de la tarea de herencia', 'Estoy revisando sus entregas; las notas estarán disponibles esta semana.', -2);
  an(7, 5, 'Bienvenidos a Marketing Estratégico', 'Revisen la Unidad 1 y el sílabo del curso.', -100, true);

  // ---------------------------------------------------------------- foros
  const foros = [];
  const foro_publicaciones = [];
  const fo = (curso_id, titulo, descripcion, dias, cerrado = false) => {
    foros.push({ id: foros.length + 1, curso_id, titulo, descripcion, cerrado, created_at: rel(dias, 10, 0) });
    return foros.length;
  };
  const pub = (foro_id, usuario_id, contenido, dias, parent_id = null) => {
    const ts = rel(dias, 10 + Math.floor(rnd() * 10), Math.floor(rnd() * 59));
    foro_publicaciones.push({ id: foro_publicaciones.length + 1, foro_id, usuario_id, parent_id, contenido, created_at: ts, updated_at: ts });
    return foro_publicaciones.length;
  };
  let f = fo(1, 'Foro general de consultas', 'Espacio para dudas sobre el curso, la teoría y las prácticas.', -105);
  let p = pub(f, 7, '¿En la tarea 2 se puede usar PROCEDURE o debe ser FUNCTION?', -2);
  pub(f, 3, 'Pueden usar ambas. Si usan PROCEDURE, recuerden invocarlo con CALL y documentarlo en el script.', -2, p);
  pub(f, 9, 'Gracias profe, tenía la misma duda.', -1, p);
  p = pub(f, 10, '¿Alguien tiene un ejemplo de CTE recursiva para recorrer jerarquías de categorías?', -6);
  pub(f, 6, 'En el video del taller de la Unidad 2 (min 34) hay un ejemplo con una tabla de empleados y jefes.', -6, p);
  f = fo(1, 'Debate: ¿ORM o SQL nativo?', 'Comparte tu opinión con argumentos técnicos. Esta participación es calificada.', -30);
  p = pub(f, 8, 'Creo que un ORM acelera el desarrollo, pero para reportes complejos prefiero SQL nativo por control y rendimiento.', -25);
  pub(f, 11, 'Coincido. Además, con un ORM es fácil caer en el problema N+1 sin darse cuenta.', -24, p);
  pub(f, 6, 'Un enfoque mixto funciona bien: ORM para CRUD y consultas nativas o vistas para lo analítico.', -23);
  f = fo(2, 'Equipos de proyecto', 'Registren aquí a sus equipos (4 integrantes).', -90, true);
  pub(f, 6, 'Equipo 1: Ana Gutiérrez, Bruno Castillo, Diego Vargas, Elena Chávez.', -88);
  pub(f, 3, 'Registrado. Foro cerrado, ya están todos los equipos.', -84);
  f = fo(2, 'Consultas sobre el SRS', 'Dudas sobre el documento de requisitos.', -25);
  p = pub(f, 9, '¿Los requisitos no funcionales deben ser medibles?', -18);
  pub(f, 3, 'Sí, siempre que sea posible. Por ejemplo: "el 95% de las búsquedas responde en menos de 2 segundos".', -18, p);
  f = fo(3, 'Dudas sobre Python y Jupyter', 'Problemas de instalación, librerías y notebooks.', -104);
  p = pub(f, 12, 'Me sale error al importar sklearn en Jupyter, ¿qué puedo hacer?', -9);
  pub(f, 4, 'Prueba con "pip install scikit-learn" dentro del mismo entorno del kernel. Si usas Anaconda: "conda install scikit-learn".', -9, p);
  pub(f, 12, '¡Funcionó, gracias!', -8, p);
  f = fo(5, 'Foro general', 'Dudas del curso de POO.', -100);
  pub(f, 8, '¿Para la tarea de herencia podemos usar Python en lugar de Java?', -12);
  fo(4, 'Foro de consultas', 'Consultas sobre los modelos de optimización.', -100);
  fo(7, 'Foro general', 'Consultas del curso.', -100);

  // ---------------------------------------------------------------- sesiones en vivo
  const sesiones_en_vivo = [];
  const se = (curso_id, titulo, plataforma, dias, h, m, duracion_min = 90, grab = false) =>
    sesiones_en_vivo.push({
      id: sesiones_en_vivo.length + 1, curso_id, titulo, plataforma,
      enlace_reunion: plataforma === 'MEET' ? 'https://meet.google.com/abc-defg-hij' : plataforma === 'TEAMS' ? 'https://teams.microsoft.com/l/meetup-join/ejemplo' : plataforma === 'JITSI' ? 'https://meet.jit.si/EduPro-ejemplo' : 'https://zoom.us/j/1234567890',
      fecha_inicio: rel(dias, h, m), duracion_min,
      grabacion_url: grab ? `https://recursos.edupro.edu.pe/grabaciones/s${sesiones_en_vivo.length + 1}.mp4` : null,
      created_at: rel(-100, 9, 0),
    });
  se(1, 'Clase 13: SQL procedural', 'ZOOM', -7, 19, 0, 90, true);
  se(1, 'Clase 14: Transacciones', 'ZOOM', 0, 19, 0);
  se(1, 'Clase 15: Índices y planes de ejecución', 'ZOOM', 7, 19, 0);
  se(2, 'Asesoría de proyecto', 'MEET', -3, 18, 0, 60, true);
  se(2, 'Clase: arquitectura C4', 'MEET', 2, 19, 0);
  se(3, 'Clase: redes neuronales', 'TEAMS', -5, 20, 0, 90, true);
  se(3, 'Laboratorio: k-NN', 'TEAMS', 1, 20, 0, 120);
  se(4, 'Clase: método simplex', 'ZOOM', 3, 8, 0);
  se(5, 'Taller de patrones de diseño', 'JITSI', 4, 17, 0);
  se(7, 'Clase: segmentación de mercados', 'MEET', 2, 10, 0);

  // ---------------------------------------------------------------- asistencias (últimas 8 semanas)
  const asistencias = [];
  [1, 2, 3, 4, 5, 7].forEach((cursoId) => {
    for (let semana = 8; semana >= 1; semana--) {
      const d = new Date();
      d.setDate(d.getDate() - semana * 7 + (cursoId % 3));
      const fecha = toDateStr(d);
      activosDe(cursoId).forEach((est) => {
        const r = rnd();
        const estado = r < 0.78 ? 'PRESENTE' : r < 0.88 ? 'TARDANZA' : r < 0.96 ? 'FALTA' : 'JUSTIFICADO';
        asistencias.push({
          id: asistencias.length + 1, curso_id: cursoId, estudiante_id: est, fecha, estado,
          observacion: estado === 'JUSTIFICADO' ? 'Presentó certificado médico' : null, created_at: `${fecha}T21:00:00`,
        });
      });
    }
  });

  // ---------------------------------------------------------------- notificaciones
  const notificaciones = [];
  const no = (usuario_id, titulo, mensaje, tipo, enlace, dias, leida = false) =>
    notificaciones.push({ id: notificaciones.length + 1, usuario_id, titulo, mensaje, tipo, leida, enlace, created_at: rel(dias, 9, 15) });
  no(6, 'Examen parcial disponible', 'El Examen Parcial de Base de Datos II ya está habilitado.', 'EVALUACION', '/cursos/1/evaluaciones/2', -1);
  no(6, 'Tarea por vencer', 'La tarea "Clasificador k-NN" vence mañana.', 'TAREA', '/cursos/3/tareas/7', 0);
  no(6, 'Nuevo anuncio en Ingeniería de Software', 'Cambio de horario de la clase en vivo.', 'ANUNCIO', '/cursos/2/anuncios', -3);
  no(6, 'Tarea calificada', 'Tu entrega de "Diseño normalizado de BD universitaria" fue calificada.', 'CALIFICACION', '/cursos/1/tareas/1', -16, true);
  no(6, 'Bienvenida a EduPro', 'Tu cuenta del aula virtual está lista. ¡Éxitos este semestre!', 'SISTEMA', '/', -110, true);
  no(3, 'Entregas pendientes', 'Tienes entregas nuevas por calificar en Base de Datos II.', 'TAREA', '/pendientes', -1);
  no(3, 'Nueva publicación en el foro', 'Bruno Castillo publicó en "Foro general de consultas".', 'FORO', '/cursos/1/foros/1', -2, true);
  no(4, 'Entregas pendientes', 'Hay entregas de "Herencia y polimorfismo" por calificar.', 'TAREA', '/pendientes', -4);
  no(5, 'Entregas pendientes', 'Hay entregas de "Modelo de programación lineal" por calificar.', 'TAREA', '/pendientes', -3);
  no(1, 'Respaldo completado', 'El respaldo diario de la base de datos finalizó correctamente.', 'SISTEMA', '/admin/auditoria', -1);
  no(2, 'Periodo 2026-II en curso', 'Recuerde revisar la asignación de docentes del próximo periodo.', 'SISTEMA', '/admin/cursos', -10);

  // ---------------------------------------------------------------- auditoría
  const auditoria = [
    { id: 1, usuario_id: 1, tabla: 'periodos_academicos', accion: 'UPDATE', registro_id: 2, datos_antes: { es_actual: false }, datos_despues: { es_actual: true }, ip: '10.0.0.12', created_at: rel(-112, 8, 0) },
    { id: 2, usuario_id: 2, tabla: 'cursos', accion: 'INSERT', registro_id: 1, datos_antes: null, datos_despues: { asignatura_id: 1, codigo_seccion: 'A' }, ip: '10.0.0.25', created_at: rel(-111, 10, 0) },
    { id: 3, usuario_id: 3, tabla: 'entregas', accion: 'UPDATE', registro_id: 1, datos_antes: { estado: 'ENTREGADO' }, datos_despues: { estado: 'CALIFICADO' }, ip: '10.0.3.40', created_at: rel(-16, 18, 0) },
  ];

  return {
    roles, usuarios, facultades, carreras, periodos_academicos, asignaturas, cursos, matriculas,
    modulos, materiales, progreso_materiales, tareas, entregas, evaluaciones, preguntas, opciones_respuesta,
    intentos_evaluacion, respuestas_estudiante, anuncios, foros, foro_publicaciones, sesiones_en_vivo,
    asistencias, notificaciones, auditoria,
  };
}
