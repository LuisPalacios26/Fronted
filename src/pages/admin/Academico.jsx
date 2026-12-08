import { useState } from 'react';
import { Plus, Pencil, Trash2, Star, Building2, School, CalendarRange, BookOpen } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useApi, useAccion } from '../../hooks/useApi';
import { academico } from '../../api';
import { Async, PageHeader, Tabs, Modal, Field, Toggle, Confirm, Badge, Empty } from '../../components/ui';
import { fmtFecha } from '../../utils/format';

// Definición declarativa de cada catálogo (columnas de tabla y campos del formulario)
const CATALOGOS = {
  facultades: {
    label: 'Facultades', icon: Building2, api: academico.facultades, singular: 'facultad', nuevo: 'Nueva facultad',
    vacio: { codigo: '', nombre: '', descripcion: '', activo: true },
    columnas: [['Código', (r) => <span className="code-pill">{r.codigo}</span>], ['Nombre', (r) => <strong>{r.nombre}</strong>], ['Descripción', (r) => <span className="muted">{r.descripcion || '—'}</span>], ['Carreras', (r) => r.total_carreras]],
    campos: [['codigo', 'Código', 'text', { maxLength: 20 }], ['nombre', 'Nombre', 'text', { maxLength: 150 }], ['descripcion', 'Descripción', 'textarea']],
  },
  carreras: {
    label: 'Carreras', icon: School, api: academico.carreras, singular: 'carrera', nuevo: 'Nueva carrera', deps: ['facultades'],
    vacio: { facultad_id: '', codigo: '', nombre: '', duracion_semestres: 10, activo: true },
    columnas: [['Código', (r) => <span className="code-pill">{r.codigo}</span>], ['Nombre', (r) => <strong>{r.nombre}</strong>], ['Facultad', (r) => r.facultad?.codigo], ['Semestres', (r) => r.duracion_semestres], ['Asignaturas', (r) => r.total_asignaturas]],
    campos: [['facultad_id', 'Facultad', 'select', { dep: 'facultades' }], ['codigo', 'Código', 'text', { maxLength: 20 }], ['nombre', 'Nombre', 'text', { maxLength: 150 }], ['duracion_semestres', 'Duración (semestres)', 'number', { min: 1 }]],
  },
  periodos: {
    label: 'Periodos académicos', icon: CalendarRange, api: academico.periodos, singular: 'periodo', nuevo: 'Nuevo periodo',
    vacio: { codigo: '', nombre: '', fecha_inicio: '', fecha_fin: '', activo: true },
    columnas: [['Código', (r) => <span className="code-pill">{r.codigo}</span>], ['Nombre', (r) => <strong>{r.nombre}</strong>], ['Inicio', (r) => fmtFecha(r.fecha_inicio)], ['Fin', (r) => fmtFecha(r.fecha_fin)], ['Cursos', (r) => r.total_cursos], ['', (r) => (r.es_actual ? <Badge tone="success">Actual</Badge> : null)]],
    campos: [['codigo', 'Código (ej. 2027-I)', 'text', { maxLength: 20 }], ['nombre', 'Nombre', 'text', { maxLength: 100 }], ['fecha_inicio', 'Fecha de inicio', 'date'], ['fecha_fin', 'Fecha de fin', 'date']],
  },
  asignaturas: {
    label: 'Asignaturas', icon: BookOpen, api: academico.asignaturas, singular: 'asignatura', nuevo: 'Nueva asignatura', deps: ['carreras'],
    vacio: { carrera_id: '', codigo: '', nombre: '', descripcion: '', creditos: 3, horas_teoria: 2, horas_practica: 2, ciclo: 1, activo: true },
    columnas: [['Código', (r) => <span className="code-pill">{r.codigo}</span>], ['Nombre', (r) => <strong>{r.nombre}</strong>], ['Carrera', (r) => r.carrera?.codigo], ['Ciclo', (r) => r.ciclo], ['Créditos', (r) => r.creditos], ['Horas T/P', (r) => `${r.horas_teoria} / ${r.horas_practica}`]],
    campos: [['carrera_id', 'Carrera', 'select', { dep: 'carreras' }], ['codigo', 'Código', 'text', { maxLength: 20 }], ['nombre', 'Nombre', 'text', { maxLength: 150 }], ['ciclo', 'Ciclo', 'number', { min: 1 }], ['creditos', 'Créditos', 'number', { min: 1 }], ['horas_teoria', 'Horas de teoría', 'number', { min: 0 }], ['horas_practica', 'Horas de práctica', 'number', { min: 0 }], ['descripcion', 'Descripción', 'textarea']],
  },
};

function Formulario({ cat, registro, deps, onClose, onOk }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const [f, setF] = useState(() => {
    const base = { ...cat.vacio };
    if (registro) Object.keys(base).forEach((k) => { base[k] = registro[k] ?? ''; });
    return base;
  });
  const guardar = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(Object.entries(f).map(([k, v]) => {
      const campo = cat.campos.find((c) => c[0] === k);
      return [k, campo && ['number', 'select'].includes(campo[2]) && v !== '' ? Number(v) : v];
    }));
    const r = await ejecutar(() => (registro ? cat.api.actualizar(registro.id, data) : cat.api.crear(data)), 'Guardado correctamente');
    if (r) onOk();
  };
  return (
    <Modal titulo={registro ? `Editar ${cat.singular}` : cat.nuevo} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-cat" disabled={enviando}>Guardar</button></>}>
      <form id="f-cat" className="form" onSubmit={guardar}>
        <div className="form-grid">
          {cat.campos.map(([k, label, tipo, opts = {}]) => (
            <div key={k} className={tipo === 'textarea' || k === 'nombre' ? 'full' : ''}>
              <Field label={label} required={tipo !== 'textarea'}>
                {tipo === 'textarea' ? <textarea className="textarea" value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
                  : tipo === 'select' ? (
                    <select className="select" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} required>
                      <option value="">Selecciona…</option>
                      {(deps[opts.dep] || []).map((o) => <option key={o.id} value={o.id}>{o.codigo} — {o.nombre}</option>)}
                    </select>
                  ) : <input className="input" type={tipo} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} required min={opts.min} maxLength={opts.maxLength} />}
              </Field>
            </div>
          ))}
        </div>
        <Toggle checked={f.activo} onChange={(v) => setF({ ...f, activo: v })} label="Activo" />
      </form>
    </Modal>
  );
}

function Catalogo({ id }) {
  const cat = CATALOGOS[id];
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => cat.api.listar(), [id]);
  const fac = useApi(() => academico.facultades.listar(), []);
  const car = useApi(() => academico.carreras.listar(), []);
  const [form, setForm] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const recargar = () => st.reload({ silencioso: true });
  const deps = { facultades: fac.data, carreras: car.data };

  return (
    <>
      <div className="row between mb">
        <span className="muted small">{st.data?.length ?? '…'} registro(s)</span>
        <button className="btn btn-primary" onClick={() => setForm({})}><Plus size={16} /> {cat.nuevo}</button>
      </div>
      <Async state={st}>
        {(lista) => lista.length === 0 ? <div className="card"><Empty titulo="Sin registros" /></div> : (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr>{cat.columnas.map(([h], i) => <th key={i}>{h}</th>)}<th>Estado</th><th /></tr></thead>
              <tbody>
                {lista.map((r) => (
                  <tr key={r.id}>
                    {cat.columnas.map(([, fn], i) => <td key={i}>{fn(r)}</td>)}
                    <td><Badge tone={r.activo ? 'success' : 'neutral'}>{r.activo ? 'Activo' : 'Inactivo'}</Badge></td>
                    <td className="text-right nowrap">
                      {id === 'periodos' && !r.es_actual && <button className="btn btn-sm btn-ghost" title="Marcar como periodo actual" onClick={async () => { await ejecutar(() => academico.periodos.marcarActual(r.id), `${r.codigo} es ahora el periodo actual`); recargar(); }}><Star size={14} /> Actual</button>}
                      <button className="icon-btn" title="Editar" onClick={() => setForm({ registro: r })}><Pencil size={16} /></button>
                      <button className="icon-btn danger" title="Eliminar" onClick={() => setBorrar(r)}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Async>
      {form && <Formulario cat={cat} registro={form.registro} deps={deps} onClose={() => setForm(null)} onOk={() => { setForm(null); recargar(); fac.reload({ silencioso: true }); car.reload({ silencioso: true }); }} />}
      {borrar && <Confirm enviando={enviando} mensaje={`¿Eliminar ${cat.singular} "${borrar.nombre}"? Si tiene registros dependientes, la base de datos lo impedirá (ON DELETE RESTRICT).`}
        onClose={() => setBorrar(null)} onConfirm={async () => { const ok = await ejecutar(() => cat.api.eliminar(borrar.id), 'Eliminado correctamente'); setBorrar(null); if (ok) recargar(); }} />}
    </>
  );
}

export default function Academico() {
  const [tab, setTab] = useState('facultades');
  return (
    <>
      <PageHeader titulo="Estructura académica" subtitulo="Facultades, carreras, periodos académicos y asignaturas" />
      <Tabs activo={tab} onChange={setTab} tabs={Object.entries(CATALOGOS).map(([id, c]) => ({ id, label: c.label, icon: c.icon }))} />
      <Catalogo key={tab} id={tab} />
    </>
  );
}
