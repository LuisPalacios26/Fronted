import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { FileQuestion, Plus, Trash2, Clock, Repeat, Shuffle, X } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { evaluaciones as api, contenido } from '../../api';
import { Async, Empty, Modal, Field, Badge, EstadoBadge, Confirm, Toggle } from '../../components/ui';
import { fmtFechaHora, fmtNota, notaColor, rel, toTs } from '../../utils/format';

export const TIPO_EVAL = { QUIZ: ['Quiz', 'info'], PARCIAL: ['Parcial', 'violet'], FINAL: ['Final', 'danger'], PRACTICA: ['Práctica', 'teal'] };

const preguntaVacia = () => ({ enunciado: '', tipo: 'OPCION_MULTIPLE', vf: true, opciones: [{ texto: '', es_correcta: true }, { texto: '', es_correcta: false }, { texto: '', es_correcta: false }] });

function EvaluacionForm({ curso, onClose, onOk }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const mods = useApi(() => contenido.modulos(curso.id), [curso.id]);
  const [f, setF] = useState({
    titulo: '', descripcion: '', tipo: 'QUIZ', modulo_id: '', tiempo_limite_min: 20, intentos_permitidos: 1, puntaje_total: 20,
    fecha_inicio: toTs().slice(0, 16), fecha_fin: rel(7).slice(0, 16), barajar_preguntas: false, activo: true,
  });
  const [pregs, setPregs] = useState([preguntaVacia()]);
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const setP = (i, cambios) => setPregs(pregs.map((p, j) => (j === i ? { ...p, ...cambios } : p)));
  const setOp = (i, k, cambios) => setP(i, { opciones: pregs[i].opciones.map((o, j) => (j === k ? { ...o, ...cambios } : cambios.es_correcta ? { ...o, es_correcta: false } : o)) });

  const guardar = async (e) => {
    e.preventDefault();
    const r = await ejecutar(() => api.crear(curso.id, {
      ...f, fecha_inicio: `${f.fecha_inicio}:00`, fecha_fin: `${f.fecha_fin}:00`, tiempo_limite_min: f.tiempo_limite_min || null, preguntas: pregs,
    }), 'Evaluación creada');
    if (r) onOk(r);
  };

  return (
    <Modal titulo="Nueva evaluación" onClose={onClose} ancho={760}
      footer={<><span className="muted small grow">{pregs.length} pregunta(s) · {(f.puntaje_total / pregs.length || 0).toFixed(2)} pts c/u</span><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-ev" disabled={enviando}>Crear evaluación</button></>}>
      <form id="f-ev" className="form" onSubmit={guardar}>
        <div className="form-grid">
          <div className="full"><Field label="Título" required><input className="input" value={f.titulo} onChange={set('titulo')} required maxLength={200} autoFocus /></Field></div>
          <div className="full"><Field label="Descripción"><textarea className="textarea" rows={2} value={f.descripcion} onChange={set('descripcion')} /></Field></div>
          <Field label="Tipo"><select className="select" value={f.tipo} onChange={set('tipo')}>{Object.entries(TIPO_EVAL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Módulo"><select className="select" value={f.modulo_id} onChange={set('modulo_id')}><option value="">— Sin módulo —</option>{(mods.data || []).map((m) => <option key={m.id} value={m.id}>{m.titulo}</option>)}</select></Field>
          <Field label="Tiempo límite (min)" hint="Vacío = sin límite"><input className="input" type="number" min="1" value={f.tiempo_limite_min} onChange={set('tiempo_limite_min')} /></Field>
          <Field label="Intentos permitidos"><input className="input" type="number" min="1" value={f.intentos_permitidos} onChange={set('intentos_permitidos')} /></Field>
          <Field label="Inicio" required><input className="input" type="datetime-local" value={f.fecha_inicio} onChange={set('fecha_inicio')} /></Field>
          <Field label="Fin" required><input className="input" type="datetime-local" value={f.fecha_fin} onChange={set('fecha_fin')} /></Field>
          <Field label="Puntaje total"><input className="input" type="number" min="1" value={f.puntaje_total} onChange={set('puntaje_total')} /></Field>
          <div className="stack-sm" style={{ justifyContent: 'flex-end' }}><Toggle checked={f.barajar_preguntas} onChange={set('barajar_preguntas')} label="Barajar preguntas" /></div>
        </div>

        <div className="section-title" style={{ margin: '10px 0 0' }}><h3>Preguntas</h3></div>
        {pregs.map((p, i) => (
          <div key={i} className="card card-body stack-sm" style={{ background: 'var(--surface-2)' }}>
            <div className="row">
              <span className="modulo-num" style={{ width: 28, height: 28, fontSize: '0.8rem' }}>{i + 1}</span>
              <select className="select" style={{ width: 200 }} value={p.tipo} onChange={(e) => setP(i, { tipo: e.target.value, opciones: e.target.value === 'RESPUESTA_CORTA' ? [{ texto: '', es_correcta: true }] : preguntaVacia().opciones })}>
                <option value="OPCION_MULTIPLE">Opción múltiple</option><option value="VERDADERO_FALSO">Verdadero / Falso</option><option value="RESPUESTA_CORTA">Respuesta corta</option>
              </select>
              <span className="grow" />
              {pregs.length > 1 && <button type="button" className="icon-btn danger" onClick={() => setPregs(pregs.filter((_, j) => j !== i))}><Trash2 size={16} /></button>}
            </div>
            <textarea className="textarea" rows={2} placeholder="Enunciado de la pregunta" value={p.enunciado} onChange={(e) => setP(i, { enunciado: e.target.value })} style={{ minHeight: 60 }} />
            {p.tipo === 'OPCION_MULTIPLE' && (
              <>
                {p.opciones.map((o, k) => (
                  <div key={k} className="row">
                    <input type="radio" name={`c-${i}`} checked={o.es_correcta} onChange={() => setOp(i, k, { es_correcta: true })} title="Respuesta correcta" style={{ accentColor: 'var(--success)', width: 17, height: 17 }} />
                    <input className="input" placeholder={`Opción ${String.fromCharCode(65 + k)}`} value={o.texto} onChange={(e) => setOp(i, k, { texto: e.target.value })} />
                    {p.opciones.length > 2 && <button type="button" className="icon-btn" onClick={() => setP(i, { opciones: p.opciones.filter((_, j) => j !== k) })}><X size={15} /></button>}
                  </div>
                ))}
                <div><button type="button" className="link-btn" onClick={() => setP(i, { opciones: [...p.opciones, { texto: '', es_correcta: false }] })}><Plus size={13} /> Agregar opción</button> <span className="small muted">· Marca el círculo de la opción correcta</span></div>
              </>
            )}
            {p.tipo === 'VERDADERO_FALSO' && (
              <div className="row">
                <span className="small muted">Respuesta correcta:</span>
                <label className="checkbox"><input type="radio" checked={p.vf === true} onChange={() => setP(i, { vf: true })} /> Verdadero</label>
                <label className="checkbox"><input type="radio" checked={p.vf === false} onChange={() => setP(i, { vf: false })} /> Falso</label>
              </div>
            )}
            {p.tipo === 'RESPUESTA_CORTA' && (
              <input className="input" placeholder="Respuesta esperada (se compara sin mayúsculas ni tildes)" value={p.opciones[0]?.texto || ''} onChange={(e) => setP(i, { opciones: [{ texto: e.target.value, es_correcta: true }] })} />
            )}
          </div>
        ))}
        <button type="button" className="btn" onClick={() => setPregs([...pregs, preguntaVacia()])}><Plus size={15} /> Agregar pregunta</button>
      </form>
    </Modal>
  );
}

export default function Evaluaciones() {
  const { curso } = useOutletContext();
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => api.porCurso(curso.id), [curso.id]);
  const [form, setForm] = useState(false);
  const [borrar, setBorrar] = useState(null);
  const g = curso.puede_gestionar;
  const recargar = () => st.reload({ silencioso: true });

  return (
    <>
      {g && <div className="row between mb"><span /><button className="btn btn-primary" onClick={() => setForm(true)}><Plus size={16} /> Nueva evaluación</button></div>}
      <Async state={st}>
        {(lista) => lista.length === 0 ? <div className="card"><Empty icon={FileQuestion} titulo="No hay evaluaciones" /></div> : (
          <div className="card">
            {lista.map((ev) => {
              const [tl, tt] = TIPO_EVAL[ev.tipo];
              const comp = (ev.mis_intentos || []).filter((i) => i.estado !== 'EN_PROGRESO');
              const mejor = comp.length ? Math.max(...comp.map((i) => Number(i.puntaje_obtenido))) : null;
              return (
                <div key={ev.id} className="list-item">
                  <div className={`list-icon tone-${tt}`}><FileQuestion size={19} /></div>
                  <Link to={`${ev.id}`} className="grow" style={{ color: 'inherit', textDecoration: 'none' }}>
                    <div className="row-wrap"><span className="strong">{ev.titulo}</span><Badge tone={tt}>{tl}</Badge>{!ev.activo && <Badge>Oculta</Badge>}</div>
                    <div className="small muted row-wrap">
                      <span>{fmtFechaHora(ev.fecha_inicio)} → {fmtFechaHora(ev.fecha_fin)}</span>
                      <span className="row" style={{ gap: 4 }}><Clock size={13} /> {ev.tiempo_limite_min ? `${ev.tiempo_limite_min} min` : 'Sin límite'}</span>
                      <span className="row" style={{ gap: 4 }}><Repeat size={13} /> {ev.intentos_permitidos} intento(s)</span>
                      {ev.barajar_preguntas && <span className="row" style={{ gap: 4 }}><Shuffle size={13} /> Barajada</span>}
                      <span>{ev.total_preguntas} preguntas</span>
                    </div>
                  </Link>
                  {g ? (
                    <>
                      <div className="text-right small">
                        <EstadoBadge estado={ev.estado} />
                        <div className="muted mt-sm">{ev.total_intentos} intento(s) · prom. {fmtNota(ev.promedio)}</div>
                      </div>
                      <button className="icon-btn danger" title="Eliminar" onClick={() => setBorrar(ev)}><Trash2 size={16} /></button>
                    </>
                  ) : (
                    <div className="text-right">
                      {mejor != null ? (
                        <><Badge tone="success">Rendida</Badge><div className="small strong mt-sm" style={{ color: `var(--${notaColor(mejor, ev.puntaje_total)})` }}>{fmtNota(mejor)} / {Number(ev.puntaje_total)}</div></>
                      ) : <EstadoBadge estado={ev.estado} />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Async>
      {form && <EvaluacionForm curso={curso} onClose={() => setForm(false)} onOk={() => { setForm(false); recargar(); }} />}
      {borrar && <Confirm mensaje={`Se eliminará "${borrar.titulo}" con sus preguntas, intentos y respuestas (ON DELETE CASCADE).`} enviando={enviando} onClose={() => setBorrar(null)}
        onConfirm={async () => { if (await ejecutar(() => api.eliminar(borrar.id), 'Evaluación eliminada')) { setBorrar(null); recargar(); } }} />}
    </>
  );
}
