import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, ExternalLink } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useApi, useAccion } from '../../hooks/useApi';
import { cursos as api, academico, usuarios } from '../../api';
import { Async, PageHeader, Modal, Field, Confirm, Badge, EstadoBadge, Empty, Toggle, ProgressBar } from '../../components/ui';

function CursoForm({ curso, onClose, onOk }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const asig = useApi(() => academico.asignaturas.listar(), []);
  const per = useApi(() => academico.periodos.listar(), []);
  const doc = useApi(() => usuarios.docentes(), []);
  const [f, setF] = useState({
    asignatura_id: curso?.asignatura_id || '', periodo_id: curso?.periodo_id || '', docente_id: curso?.docente_id || '',
    codigo_seccion: curso?.codigo_seccion || 'A', modalidad: curso?.modalidad || 'VIRTUAL', cupo_maximo: curso?.cupo_maximo || 40,
    codigo_acceso: curso?.codigo_acceso || '', activo: curso?.activo ?? true,
  });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const guardar = async (e) => {
    e.preventDefault();
    const r = await ejecutar(() => (curso ? api.actualizar(curso.curso_id, f) : api.crear(f)), curso ? 'Curso actualizado' : 'Curso creado');
    if (r) onOk();
  };
  return (
    <Modal titulo={curso ? 'Editar curso' : 'Nuevo curso (aula virtual)'} onClose={onClose} ancho={620}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-cur" disabled={enviando}>Guardar</button></>}>
      <form id="f-cur" className="form" onSubmit={guardar}>
        <div className="form-grid">
          <div className="full">
            <Field label="Asignatura" required>
              <select className="select" value={f.asignatura_id} onChange={set('asignatura_id')} required>
                <option value="">Selecciona…</option>
                {(asig.data || []).filter((a) => a.activo).map((a) => <option key={a.id} value={a.id}>{a.codigo} — {a.nombre} ({a.carrera?.codigo})</option>)}
              </select>
            </Field>
          </div>
          <Field label="Periodo" required>
            <select className="select" value={f.periodo_id} onChange={set('periodo_id')} required>
              <option value="">Selecciona…</option>
              {(per.data || []).map((p) => <option key={p.id} value={p.id}>{p.codigo}{p.es_actual ? ' (actual)' : ''}</option>)}
            </select>
          </Field>
          <Field label="Docente" required>
            <select className="select" value={f.docente_id} onChange={set('docente_id')} required>
              <option value="">Selecciona…</option>
              {(doc.data || []).map((d) => <option key={d.id} value={d.id}>{d.nombre_completo}</option>)}
            </select>
          </Field>
          <Field label="Sección" required hint="Única por asignatura y periodo"><input className="input" value={f.codigo_seccion} onChange={set('codigo_seccion')} required maxLength={15} /></Field>
          <Field label="Modalidad"><select className="select" value={f.modalidad} onChange={set('modalidad')}><option>PRESENCIAL</option><option>VIRTUAL</option><option>HIBRIDO</option></select></Field>
          <Field label="Cupo máximo"><input className="input" type="number" min="1" value={f.cupo_maximo} onChange={set('cupo_maximo')} /></Field>
          <Field label="Código de acceso"><input className="input" value={f.codigo_acceso} onChange={set('codigo_acceso')} maxLength={30} /></Field>
        </div>
        <Toggle checked={f.activo} onChange={set('activo')} label="Curso activo" />
      </form>
    </Modal>
  );
}

export default function CursosAdmin() {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => api.resumen(), []);
  const [q, setQ] = useState('');
  const [periodo, setPeriodo] = useState('');
  const [form, setForm] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const recargar = () => st.reload({ silencioso: true });
  const periodos = useMemo(() => [...new Set((st.data || []).map((c) => c.periodo))].sort().reverse(), [st.data]);

  return (
    <>
      <PageHeader titulo="Cursos" subtitulo="Aulas virtuales por periodo (vista vw_cursos_resumen)">
        <button className="btn btn-primary" onClick={() => setForm({})}><Plus size={16} /> Nuevo curso</button>
      </PageHeader>
      <div className="toolbar">
        <div className="input-icon"><Search size={16} /><input className="input" placeholder="Buscar por asignatura, docente o carrera…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select" value={periodo} onChange={(e) => setPeriodo(e.target.value)}><option value="">Todos los periodos</option>{periodos.map((p) => <option key={p}>{p}</option>)}</select>
      </div>
      <Async state={st}>
        {(lista) => {
          const s = q.toLowerCase();
          const filas = lista.filter((c) => (!periodo || c.periodo === periodo) && (!s || `${c.asignatura} ${c.codigo_asignatura} ${c.docente} ${c.carrera}`.toLowerCase().includes(s)));
          if (!filas.length) return <div className="card"><Empty titulo="No se encontraron cursos" /></div>;
          return (
            <div className="card table-wrap">
              <table className="table">
                <thead><tr><th>Asignatura</th><th>Sección</th><th>Periodo</th><th>Carrera / Facultad</th><th>Docente</th><th>Modalidad</th><th>Matriculados</th><th>Estado</th><th /></tr></thead>
                <tbody>
                  {filas.map((c) => (
                    <tr key={c.curso_id}>
                      <td><Link to={`/cursos/${c.curso_id}`} className="strong">{c.asignatura}</Link><div className="small muted">{c.codigo_asignatura}{c.codigo_acceso && <> · <span className="code-pill" style={{ fontSize: '0.72rem' }}>{c.codigo_acceso}</span></>}</div></td>
                      <td className="center">{c.codigo_seccion}</td>
                      <td>{c.periodo}</td>
                      <td><div>{c.carrera}</div><div className="small muted">{c.facultad}</div></td>
                      <td className="nowrap">{c.docente}</td>
                      <td><EstadoBadge estado={c.modalidad} /></td>
                      <td style={{ minWidth: 120 }}><div className="small">{c.estudiantes_matriculados} / {c.cupo_maximo}</div><ProgressBar valor={(c.estudiantes_matriculados / c.cupo_maximo) * 100} alto={5} /></td>
                      <td><Badge tone={c.activo ? 'success' : 'neutral'}>{c.activo ? 'Activo' : 'Inactivo'}</Badge></td>
                      <td className="text-right nowrap">
                        <Link className="icon-btn" title="Abrir aula" to={`/cursos/${c.curso_id}`}><ExternalLink size={16} /></Link>
                        <button className="icon-btn" title="Editar" onClick={() => setForm({ curso: c })}><Pencil size={16} /></button>
                        <button className="icon-btn danger" title="Eliminar" onClick={() => setBorrar(c)}><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }}
      </Async>
      {form && <CursoForm curso={form.curso} onClose={() => setForm(null)} onOk={() => { setForm(null); recargar(); }} />}
      {borrar && <Confirm enviando={enviando} mensaje={`Se eliminará el curso ${borrar.asignatura} (${borrar.codigo_seccion}, ${borrar.periodo}) junto con sus matrículas, módulos, tareas, evaluaciones, foros y asistencias (ON DELETE CASCADE). Esta acción no se puede deshacer.`}
        onClose={() => setBorrar(null)} onConfirm={async () => { if (await ejecutar(() => api.eliminar(borrar.curso_id), 'Curso eliminado')) { setBorrar(null); recargar(); } }} />}
    </>
  );
}
