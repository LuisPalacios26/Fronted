import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ClipboardList, Plus, Clock, Pencil, Trash2 } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { tareas as api, contenido } from '../../api';
import { Async, Empty, Modal, Field, Badge, EstadoBadge, Confirm, Toggle, ProgressBar } from '../../components/ui';
import { fmtFechaHora, fmtRelativo, parseTs, toTs, rel, fmtNota, notaColor } from '../../utils/format';

export function estadoTareaEstudiante(t) {
  if (t.mi_entrega) return t.mi_entrega.estado;
  if (parseTs(t.fecha_apertura) > new Date()) return 'PROXIMA';
  if (parseTs(t.fecha_limite) < new Date()) return t.permite_entrega_tardia ? 'PENDIENTE' : 'SIN ENTREGAR';
  return 'PENDIENTE';
}

export function TareaForm({ curso, tarea, onClose, onOk }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const mods = useApi(() => contenido.modulos(curso.id), [curso.id]);
  const [f, setF] = useState({
    titulo: tarea?.titulo || '', instrucciones: tarea?.instrucciones || '', modulo_id: tarea?.modulo_id || '',
    puntaje_maximo: tarea?.puntaje_maximo ?? 20, peso_porcentual: tarea?.peso_porcentual ?? '', tipo_entrega: tarea?.tipo_entrega || 'ARCHIVO',
    fecha_apertura: (tarea?.fecha_apertura || toTs()).slice(0, 16), fecha_limite: (tarea?.fecha_limite || rel(7)).slice(0, 16),
    permite_entrega_tardia: tarea?.permite_entrega_tardia || false, activo: tarea?.activo ?? true,
  });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const guardar = async (e) => {
    e.preventDefault();
    const data = {
      ...f, modulo_id: f.modulo_id ? Number(f.modulo_id) : null, puntaje_maximo: Number(f.puntaje_maximo),
      peso_porcentual: f.peso_porcentual === '' ? null : Number(f.peso_porcentual),
      fecha_apertura: `${f.fecha_apertura}:00`, fecha_limite: `${f.fecha_limite}:00`,
    };
    const r = await ejecutar(() => (tarea ? api.actualizar(tarea.id, data) : api.crear(curso.id, data)), tarea ? 'Tarea actualizada' : 'Tarea creada');
    if (r) onOk(r);
  };
  return (
    <Modal titulo={tarea ? 'Editar tarea' : 'Nueva tarea'} onClose={onClose} ancho={640}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-tarea" disabled={enviando}>Guardar</button></>}>
      <form id="f-tarea" className="form" onSubmit={guardar}>
        <Field label="Título" required><input className="input" value={f.titulo} onChange={set('titulo')} required maxLength={200} autoFocus /></Field>
        <Field label="Instrucciones" required><textarea className="textarea" rows={5} value={f.instrucciones} onChange={set('instrucciones')} required /></Field>
        <div className="form-grid">
          <Field label="Módulo">
            <select className="select" value={f.modulo_id} onChange={set('modulo_id')}>
              <option value="">— Sin módulo —</option>
              {(mods.data || []).map((m) => <option key={m.id} value={m.id}>{m.titulo}</option>)}
            </select>
          </Field>
          <Field label="Tipo de entrega">
            <select className="select" value={f.tipo_entrega} onChange={set('tipo_entrega')}>
              <option value="ARCHIVO">Archivo</option><option value="TEXTO">Texto</option><option value="ENLACE">Enlace</option><option value="MIXTO">Mixto</option>
            </select>
          </Field>
          <Field label="Puntaje máximo" required><input className="input" type="number" min="0.01" step="0.01" value={f.puntaje_maximo} onChange={set('puntaje_maximo')} /></Field>
          <Field label="Peso (%)" hint="0 a 100, opcional"><input className="input" type="number" min="0" max="100" step="0.01" value={f.peso_porcentual} onChange={set('peso_porcentual')} /></Field>
          <Field label="Fecha de apertura"><input className="input" type="datetime-local" value={f.fecha_apertura} onChange={set('fecha_apertura')} /></Field>
          <Field label="Fecha límite" required><input className="input" type="datetime-local" value={f.fecha_limite} onChange={set('fecha_limite')} /></Field>
        </div>
        <div className="row-wrap" style={{ gap: 24 }}>
          <Toggle checked={f.permite_entrega_tardia} onChange={set('permite_entrega_tardia')} label="Permitir entregas tardías" />
          <Toggle checked={f.activo} onChange={set('activo')} label="Activa (visible)" />
        </div>
      </form>
    </Modal>
  );
}

export default function Tareas() {
  const { curso } = useOutletContext();
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => api.porCurso(curso.id), [curso.id]);
  const [form, setForm] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const g = curso.puede_gestionar;
  const recargar = () => st.reload({ silencioso: true });

  return (
    <>
      {g && <div className="row between mb"><span /><button className="btn btn-primary" onClick={() => setForm({})}><Plus size={16} /> Nueva tarea</button></div>}
      <Async state={st}>
        {(lista) => lista.length === 0 ? <div className="card"><Empty icon={ClipboardList} titulo="No hay tareas" /></div> : (
          <div className="card">
            {lista.map((t) => {
              const vencida = parseTs(t.fecha_limite) < new Date();
              const est = g ? null : estadoTareaEstudiante(t);
              return (
                <div key={t.id} className="list-item">
                  <div className="list-icon tone-warning"><ClipboardList size={19} /></div>
                  <Link to={`${t.id}`} className="grow" style={{ color: 'inherit', textDecoration: 'none' }}>
                    <div className="row-wrap"><span className="strong">{t.titulo}</span>{!t.activo && <Badge>Oculta</Badge>}{t.peso_porcentual != null && <Badge tone="indigo">{Number(t.peso_porcentual)}%</Badge>}</div>
                    <div className="small muted row-wrap">
                      <Clock size={13} /> {vencida ? 'Venció' : 'Vence'} {fmtFechaHora(t.fecha_limite)} ({fmtRelativo(t.fecha_limite)})
                      {t.modulo && <span>· {t.modulo}</span>}
                      {t.permite_entrega_tardia && <span>· Admite tardías</span>}
                    </div>
                  </Link>
                  {g ? (
                    <>
                      <div style={{ width: 170 }}>
                        <div className="row between small"><span className="muted">{t.total_entregas}/{t.total_estudiantes} entregas</span>{t.por_calificar > 0 && <Badge tone="warning">{t.por_calificar} por calificar</Badge>}</div>
                        <ProgressBar valor={t.total_estudiantes ? (t.total_entregas / t.total_estudiantes) * 100 : 0} alto={6} />
                      </div>
                      <button className="icon-btn" title="Editar" onClick={() => setForm({ tarea: t })}><Pencil size={16} /></button>
                      <button className="icon-btn danger" title="Eliminar" onClick={() => setBorrar(t)}><Trash2 size={16} /></button>
                    </>
                  ) : (
                    <div className="text-right">
                      <EstadoBadge estado={est} />
                      {t.mi_entrega?.calificacion != null && <div className={`small strong mt-sm`} style={{ color: `var(--${notaColor(t.mi_entrega.calificacion, t.puntaje_maximo)})` }}>{fmtNota(t.mi_entrega.calificacion)} / {Number(t.puntaje_maximo)}</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Async>
      {form && <TareaForm curso={curso} tarea={form.tarea} onClose={() => setForm(null)} onOk={() => { setForm(null); recargar(); }} />}
      {borrar && <Confirm mensaje={`Se eliminará la tarea "${borrar.titulo}" y todas sus entregas (ON DELETE CASCADE).`} enviando={enviando} onClose={() => setBorrar(null)}
        onConfirm={async () => { if (await ejecutar(() => api.eliminar(borrar.id), 'Tarea eliminada')) { setBorrar(null); recargar(); } }} />}
    </>
  );
}
