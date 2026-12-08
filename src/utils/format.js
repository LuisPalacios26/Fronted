// Utilidades de fecha y formato. Las columnas TIMESTAMP WITHOUT TIME ZONE
// se representan como cadenas locales 'YYYY-MM-DDTHH:mm:ss'.

const pad = (n) => String(n).padStart(2, '0');

export const toTs = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

export const toDateStr = (d = new Date()) => toTs(d).slice(0, 10);

export const nowTs = () => toTs(new Date());

/** Timestamp relativo a hoy: rel(3, 18, 0) => dentro de 3 días a las 18:00 */
export const rel = (days, h = 23, m = 59) => {
  const x = new Date();
  x.setDate(x.getDate() + days);
  x.setHours(h, m, 0, 0);
  return toTs(x);
};

export const parseTs = (s) => (s ? new Date(s.length === 10 ? `${s}T00:00:00` : s) : null);

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export const fmtFecha = (s) => {
  const d = parseTs(s);
  if (!d) return '—';
  return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
};

export const fmtFechaHora = (s) => {
  const d = parseTs(s);
  if (!d) return '—';
  return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const fmtHora = (s) => {
  const d = parseTs(s);
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '—';
};

export const fmtRelativo = (s) => {
  const d = parseTs(s);
  if (!d) return '—';
  const diff = (d.getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  const fut = diff > 0;
  let txt;
  if (abs < 60) txt = 'unos segundos';
  else if (abs < 3600) txt = `${Math.round(abs / 60)} min`;
  else if (abs < 86400) txt = `${Math.round(abs / 3600)} h`;
  else if (abs < 86400 * 30) {
    const n = Math.round(abs / 86400);
    txt = `${n} ${n === 1 ? 'día' : 'días'}`;
  } else return fmtFecha(s);
  return fut ? `en ${txt}` : `hace ${txt}`;
};

export const esPasado = (s) => parseTs(s) < new Date();

export const fmtBytes = (b) => {
  if (b == null) return '';
  if (b < 1024) return `${b} B`;
  if (b < 1024 ** 2) return `${(b / 1024).toFixed(0)} KB`;
  if (b < 1024 ** 3) return `${(b / 1024 ** 2).toFixed(1)} MB`;
  return `${(b / 1024 ** 3).toFixed(2)} GB`;
};

export const fmtNota = (n) => (n == null || n === '' ? '—' : Number(n).toFixed(2));

export const iniciales = (nombres = '', apellidos = '') =>
  `${nombres.trim()[0] || ''}${apellidos.trim()[0] || ''}`.toUpperCase();

const PALETA = [
  ['#4338ca', '#6366f1'],
  ['#0f766e', '#14b8a6'],
  ['#b45309', '#f59e0b'],
  ['#be185d', '#ec4899'],
  ['#1d4ed8', '#3b82f6'],
  ['#7c3aed', '#a78bfa'],
  ['#15803d', '#22c55e'],
  ['#c2410c', '#fb923c'],
];
export const colorPorId = (id = 0) => PALETA[Math.abs(Number(id)) % PALETA.length];
export const gradientePorId = (id) => {
  const [a, b] = colorPorId(id);
  return `linear-gradient(135deg, ${a} 0%, ${b} 100%)`;
};

export const notaColor = (n, max = 20) => {
  if (n == null) return 'muted';
  const r = Number(n) / Number(max);
  if (r >= 0.7) return 'success';
  if (r >= 0.525) return 'warning';
  return 'danger';
};
