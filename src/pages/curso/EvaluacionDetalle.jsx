import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Repeat, Play, Send, CheckCircle2, XCircle, Eye, Timer, AlertTriangle, Award, Lock } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { evaluaciones as api } from '../../api';
import { Async, Modal, Badge, EstadoBadge, Avatar, Empty, Confirm, Spinner, Toggle } from '../../components/ui';
import { fmtFechaHora, fmtNota, notaColor, fmtRelativo } from '../../utils/format';
import { TIPO_EVAL } from './Evaluaciones';

const LETRAS = 'ABCDEFGHIJ';

function ScoreRing({ valor, max }) {
  const pct = Math.max(0, Math.min(100, (Number(valor) / Number(max)) * 100));
  const color = `var(--${notaColor(valor, max)})`;
  return (
    <div className="score-ring" style={{ background: `conic-gradient(${color} ${pct}%, #e9ebf3 0)` }}>
      <div className="score-ring-inner">
        <div><div style={{ fontSize: '1.7rem', fontWeight: 700, color }}>{fmtNota(valor)}</div><div className="small muted">de {Number(max)}</div></div>
      </div>
    </div>
  );
}

// --------------------------------------------------------------- revisión
function Revision({ intentoId, onClose }) {
  const st = useApi(() => api.revisarIntento(intentoId), [intentoId]);
  return (
    <Modal titulo="Revisión del intento" onClose={onClose} ancho={720}>
      <Async state={st}>
        {(r) => (
          <div className="stack">
            <div className="row between">
              <div className="cell-user"><Avatar usuario={r.intento.estudiante} size={36} /><div><strong>{r.intento.estudiante.nombre_completo}</strong><span className="small muted">Intento #{r.intento.numero_intento} · {fmtFechaHora(r.intento.fecha_fin)}</span></div></div>
              <div className="text-right"><div style={{ fontSize: '1.4rem', fontWeight: 700, color: `var(--${notaColor(r.intento.puntaje_obtenido, r.evaluacion.puntaje_total)})` }}>{fmtNota(r.intento.puntaje_obtenido)} / {Number(r.evaluacion.puntaje_total)}</div><EstadoBadge estado={r.intento.estado} /></div>
            </div>
            {!r.mostrar_correctas && <div className="alert alert-info"><Lock size={16} /><span>Las respuestas correctas se mostrarán cuando cierre la evaluación.</span></div>}
            {r.preguntas.map((p, i) => {
              const resp = p.respuesta;
              const ok = resp && Number(resp.puntaje_asignado) > 0;
              return (
                <div key={p.id} className="card question">
                  <div className="question-head">
                    <strong>{i + 1}. {p.enunciado}</strong>
                    <span className="nowrap">{ok ? <CheckCircle2 size={18} color="var(--success)" /> : <XCircle size={18} color="var(--danger)" />} <span className="small muted">{fmtNota(resp?.puntaje_asignado || 0)} / {fmtNota(p.puntaje)}</span></span>
                  </div>
                  {p.tipo === 'RESPUESTA_CORTA' ? (
                    <>
                      <div className={`option ${ok ? 'correct' : 'wrong'}`} style={{ cursor: 'default' }}>Tu respuesta: <strong>{resp?.respuesta_texto || '(sin respuesta)'}</strong></div>
                      {r.mostrar_correctas && !ok && <div className="small muted mt-sm">Respuesta esperada: <strong>{p.opciones.find((o) => o.es_correcta)?.texto}</strong></div>}
                    </>
                  ) : p.opciones.map((o, k) => {
                    const elegida = resp?.opcion_id === o.id;
                    const cls = r.mostrar_correctas ? (o.es_correcta ? 'correct' : elegida ? 'wrong' : '') : elegida ? (ok ? 'correct' : 'wrong') : '';
                    return <div key={o.id} className={`option ${cls}`} style={{ cursor: 'default' }}><span className="option-letter">{LETRAS[k]}</span><span className="grow">{o.texto}</span>{elegida && <Badge tone="neutral">Elegida</Badge>}</div>;
                  })}
                </div>
              );
            })}
          </div>
        )}
      </Async>
    </Modal>
  );
}

// --------------------------------------------------------------- rendir
function Rendir({ evaluacion, onTerminar, onSalir }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const [datos, setDatos] = useState(null);
  const [resp, setResp] = useState({});
  const [restante, setRestante] = useState(null);
  const [confirmar, setConfirmar] = useState(false);
  const enviado = useRef(false);
  const timers = useRef({});

  useEffect(() => {
    api.iniciarIntento(evaluacion.id).then((d) => {
      setDatos(d);
      setResp(Object.fromEntries(d.preguntas.filter((p) => p.respuesta).map((p) => [p.id, { opcion_id: p.respuesta.opcion_id, respuesta_texto: p.respuesta.respuesta_texto }])));
    }).catch((e) => { toast.error(e); onSalir(); });
  }, [evaluacion.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const finalizar = useCallback(async (auto = false) => {
    if (enviado.current || !datos) return;
    enviado.current = true;
    const r = await ejecutar(() => api.finalizar(datos.intento.id, resp), auto ? 'Tiempo agotado: tu intento se envió automáticamente' : 'Evaluación enviada');
    if (r) onTerminar(r);
    else enviado.current = false;
  }, [datos, resp, ejecutar, onTerminar]);

  useEffect(() => {
    if (!datos || !Number.isFinite(datos.limite)) return;
    const tick = () => {
      const s = Math.max(0, Math.floor((datos.limite - Date.now()) / 1000));
      setRestante(s);
      if (s === 0) finalizar(true);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [datos, finalizar]);

  const responder = (p, val) => {
    setResp((r) => ({ ...r, [p.id]: val }));
    clearTimeout(timers.current[p.id]);
    // autoguardado (debounce para respuestas de texto)
    timers.current[p.id] = setTimeout(() => api.responder(datos.intento.id, p.id, val).catch(() => {}), p.tipo === 'RESPUESTA_CORTA' ? 700 : 0);
  };

  if (!datos) return <Spinner label="Preparando tu evaluación…" />;
  const respondidas = datos.preguntas.filter((p) => resp[p.id] && (resp[p.id].opcion_id || resp[p.id].respuesta_texto)).length;
  const mm = restante != null ? `${String(Math.floor(restante / 60)).padStart(2, '0')}:${String(restante % 60).padStart(2, '0')}` : null;

  return (
    <div className="quiz-layout">
      <div className="stack">
        <div className="card card-body">
          <h2>{evaluacion.titulo}</h2>
          <p className="muted small mt-sm">Intento #{datos.intento.numero_intento} · Tus respuestas se guardan automáticamente.</p>
        </div>
        {datos.preguntas.map((p, i) => (
          <div key={p.id} id={`q-${p.id}`} className="card question">
            <div className="question-head">
              <strong>{i + 1}. {p.enunciado}</strong>
              <span className="small muted nowrap">{fmtNota(p.puntaje)} pts</span>
            </div>
            {p.tipo === 'RESPUESTA_CORTA' ? (
              <input className="input" placeholder="Escribe tu respuesta" value={resp[p.id]?.respuesta_texto || ''} onChange={(e) => responder(p, { opcion_id: null, respuesta_texto: e.target.value })} />
            ) : p.opciones.map((o, k) => {
              const sel = resp[p.id]?.opcion_id === o.id;
              return (
                <label key={o.id} className={`option ${sel ? 'selected' : ''}`}>
                  <input type="radio" name={`p-${p.id}`} checked={sel} onChange={() => responder(p, { opcion_id: o.id, respuesta_texto: null })} hidden />
                  <span className="option-letter">{LETRAS[k]}</span>
                  <span>{o.texto}</span>
                </label>
              );
            })}
          </div>
        ))}
      </div>
      <div className="quiz-side card card-body stack">
        {mm ? (
          <div className="text-right" style={{ textAlign: 'center' }}>
            <div className="small muted row" style={{ justifyContent: 'center' }}><Timer size={14} /> Tiempo restante</div>
            <div className={`timer ${restante < 60 ? 'low' : ''}`}>{mm}</div>
          </div>
        ) : <div className="small muted" style={{ textAlign: 'center' }}>Sin límite de tiempo</div>}
        <div>
          <div className="small muted mb" style={{ marginBottom: 8 }}>{respondidas} de {datos.preguntas.length} respondidas</div>
          <div className="q-nav">
            {datos.preguntas.map((p, i) => (
              <button key={p.id} className={resp[p.id] && (resp[p.id].opcion_id || resp[p.id].respuesta_texto) ? 'answered' : ''} onClick={() => document.getElementById(`q-${p.id}`)?.scrollIntoView({ behavior: 'smooth' })}>{i + 1}</button>
            ))}
          </div>
        </div>
        <button className="btn btn-primary btn-block" onClick={() => setConfirmar(true)} disabled={enviando}><Send size={15} /> Finalizar y enviar</button>
        <button className="btn btn-ghost btn-block btn-sm" onClick={onSalir}>Salir (el intento sigue en curso)</button>
      </div>
      {confirmar && (
        <Confirm titulo="Enviar evaluación" peligro={false} textoOk="Enviar" enviando={enviando}
          mensaje={respondidas < datos.preguntas.length ? `Tienes ${datos.preguntas.length - respondidas} pregunta(s) sin responder. ¿Deseas enviar de todos modos?` : '¿Confirmas el envío de tus respuestas? No podrás modificarlas.'}
          onClose={() => setConfirmar(false)} onConfirm={() => { setConfirmar(false); finalizar(false); }} />
      )}
    </div>
  );
}

// --------------------------------------------------------------- vistas
function VistaEstudiante({ ev, recargar }) {
  const [rindiendo, setRindiendo] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [revisar, setRevisar] = useState(null);
  const intentos = ev.mis_intentos || [];
  const completados = intentos.filter((i) => i.estado !== 'EN_PROGRESO');
  const enCurso = intentos.find((i) => i.estado === 'EN_PROGRESO');
  const quedan = ev.intentos_permitidos - intentos.length + (enCurso ? 1 : 0);
  const mejor = completados.length ? Math.max(...completados.map((i) => Number(i.puntaje_obtenido))) : null;

  if (rindiendo) {
    return <Rendir evaluacion={ev} onSalir={() => { setRindiendo(false); recargar(); }} onTerminar={(r) => { setRindiendo(false); setResultado(r); recargar(); }} />;
  }

  return (
    <div className="layout-main-side">
      <div className="stack">
        {resultado && (
          <div className="card card-body" style={{ textAlign: 'center' }}>
            <h3>¡Evaluación enviada!</h3>
            <div className="mt"><ScoreRing valor={resultado.puntaje_obtenido} max={ev.puntaje_total} /></div>
            <button className="btn mt" onClick={() => setRevisar(resultado.id)}><Eye size={15} /> Ver revisión</button>
          </div>
        )}
        <div className="card">
          <div className="card-header"><h3>Mis intentos</h3><span className="small muted">{completados.length} de {ev.intentos_permitidos}</span></div>
          {intentos.length === 0 ? <Empty titulo="Aún no has rendido esta evaluación" /> : (
            <table className="table">
              <thead><tr><th>#</th><th>Inicio</th><th>Fin</th><th>Estado</th><th className="center">Puntaje</th><th /></tr></thead>
              <tbody>
                {intentos.map((i) => (
                  <tr key={i.id}>
                    <td>{i.numero_intento}</td>
                    <td className="nowrap">{fmtFechaHora(i.fecha_inicio)}</td>
                    <td className="nowrap">{fmtFechaHora(i.fecha_fin)}</td>
                    <td><EstadoBadge estado={i.estado} /></td>
                    <td className="center">{i.puntaje_obtenido != null ? <span className={`badge badge-${notaColor(i.puntaje_obtenido, ev.puntaje_total)}`}>{fmtNota(i.puntaje_obtenido)}</span> : '—'}</td>
                    <td className="text-right">{i.estado !== 'EN_PROGRESO' && <button className="btn btn-sm" onClick={() => setRevisar(i.id)}><Eye size={14} /> Revisar</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <div className="card card-body stack">
        {mejor != null && <div style={{ textAlign: 'center' }}><div className="small muted mb" style={{ marginBottom: 8 }}>Mejor puntaje</div><ScoreRing valor={mejor} max={ev.puntaje_total} /></div>}
        {ev.estado === 'PROXIMA' && <div className="alert alert-info"><Clock size={16} /><span>Disponible desde el {fmtFechaHora(ev.fecha_inicio)} ({fmtRelativo(ev.fecha_inicio)}).</span></div>}
        {ev.estado === 'CERRADA' && <div className="alert alert-warning"><Lock size={16} /><span>La evaluación cerró el {fmtFechaHora(ev.fecha_fin)}.</span></div>}
        {ev.estado === 'ABIERTA' && (enCurso || quedan > 0) && (
          <>
            {!enCurso && <div className="alert alert-info"><AlertTriangle size={16} /><span>{ev.tiempo_limite_min ? `Tendrás ${ev.tiempo_limite_min} minutos desde que inicies.` : 'No tiene límite de tiempo.'} Te quedan {quedan} intento(s).</span></div>}
            <button className="btn btn-primary btn-lg btn-block" onClick={() => { setResultado(null); setRindiendo(true); }}>
              <Play size={17} /> {enCurso ? 'Continuar intento' : completados.length ? 'Nuevo intento' : 'Comenzar evaluación'}
            </button>
          </>
        )}
        {ev.estado === 'ABIERTA' && !enCurso && quedan <= 0 && <div className="alert alert-success"><Award size={16} /><span>Ya usaste todos tus intentos.</span></div>}
      </div>
      {revisar && <Revision intentoId={revisar} onClose={() => setRevisar(null)} />}
    </div>
  );
}

function VistaDocente({ ev, recargar }) {
  const toast = useToast();
  const [ejecutar] = useAccion(toast);
  const [tab, setTab] = useState('intentos');
  const [revisar, setRevisar] = useState(null);
  const comp = ev.intentos.filter((i) => i.estado !== 'EN_PROGRESO');
  const prom = comp.length ? comp.reduce((s, i) => s + Number(i.puntaje_obtenido), 0) / comp.length : null;
  const aprobados = comp.filter((i) => Number(i.puntaje_obtenido) >= ev.puntaje_total * 0.525).length;

  return (
    <div className="stack">
      <div className="grid grid-4">
        <div className="card stat-card"><div><div className="stat-valor">{comp.length}</div><div className="stat-label">Intentos completados</div></div></div>
        <div className="card stat-card"><div><div className="stat-valor">{fmtNota(prom)}</div><div className="stat-label">Promedio</div></div></div>
        <div className="card stat-card"><div><div className="stat-valor">{comp.length ? `${Math.round((aprobados / comp.length) * 100)}%` : '—'}</div><div className="stat-label">Aprobados (≥ 10.5)</div></div></div>
        <div className="card stat-card"><div><Toggle checked={ev.activo} onChange={async (v) => { await ejecutar(() => api.actualizar(ev.id, { activo: v }), v ? 'Evaluación visible' : 'Evaluación oculta'); recargar(); }} label="Visible para estudiantes" /></div></div>
      </div>
      <div className="card">
        <div className="card-header">
          <div className="row">
            <button className={`btn btn-sm ${tab === 'intentos' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('intentos')}>Intentos ({ev.intentos.length})</button>
            <button className={`btn btn-sm ${tab === 'preguntas' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('preguntas')}>Preguntas ({ev.preguntas.length})</button>
          </div>
        </div>
        {tab === 'intentos' ? (ev.intentos.length === 0 ? <Empty titulo="Aún no hay intentos" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Estudiante</th><th>#</th><th>Inicio</th><th>Duración</th><th>Estado</th><th className="center">Puntaje</th><th /></tr></thead>
              <tbody>
                {ev.intentos.map((i) => {
                  const dur = i.fecha_fin ? Math.round((new Date(i.fecha_fin) - new Date(i.fecha_inicio)) / 60000) : null;
                  return (
                    <tr key={i.id}>
                      <td><div className="cell-user"><Avatar usuario={i.estudiante} size={28} /><span className="strong">{i.estudiante.nombre_completo}</span></div></td>
                      <td>{i.numero_intento}</td>
                      <td className="nowrap">{fmtFechaHora(i.fecha_inicio)}</td>
                      <td>{dur != null ? `${dur} min` : '—'}</td>
                      <td><EstadoBadge estado={i.estado} /></td>
                      <td className="center">{i.puntaje_obtenido != null ? <span className={`badge badge-${notaColor(i.puntaje_obtenido, ev.puntaje_total)}`}>{fmtNota(i.puntaje_obtenido)}</span> : '—'}</td>
                      <td className="text-right">{i.estado !== 'EN_PROGRESO' && <button className="btn btn-sm" onClick={() => setRevisar(i.id)}><Eye size={14} /> Revisar</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )) : (
          <div className="card-body stack">
            {ev.preguntas.map((p, i) => (
              <div key={p.id}>
                <div className="row between"><strong>{i + 1}. {p.enunciado}</strong><Badge>{p.tipo.replace('_', ' ').toLowerCase()} · {fmtNota(p.puntaje)} pts</Badge></div>
                {p.opciones.map((o, k) => (
                  <div key={o.id} className={`option ${o.es_correcta ? 'correct' : ''}`} style={{ cursor: 'default', padding: '7px 12px' }}>
                    <span className="option-letter">{p.tipo === 'RESPUESTA_CORTA' ? '✓' : LETRAS[k]}</span>{o.texto}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      {revisar && <Revision intentoId={revisar} onClose={() => setRevisar(null)} />}
    </div>
  );
}

export default function EvaluacionDetalle() {
  const { curso } = useOutletContext();
  const { evalId } = useParams();
  const st = useApi(() => api.obtener(evalId), [evalId]);
  const recargar = () => st.reload({ silencioso: true });
  return (
    <Async state={st}>
      {(ev) => {
        const [tl, tt] = TIPO_EVAL[ev.tipo];
        return (
          <>
            <Link to=".." relative="path" className="row small mb"><ArrowLeft size={15} /> Volver a evaluaciones</Link>
            <div className="card card-body mb">
              <div className="row between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="row-wrap"><h2>{ev.titulo}</h2><Badge tone={tt}>{tl}</Badge><EstadoBadge estado={ev.estado} /></div>
                  {ev.descripcion && <p className="muted mt-sm">{ev.descripcion}</p>}
                </div>
              </div>
              <div className="row-wrap small muted mt" style={{ gap: 18 }}>
                <span>📅 {fmtFechaHora(ev.fecha_inicio)} → {fmtFechaHora(ev.fecha_fin)}</span>
                <span className="row" style={{ gap: 4 }}><Clock size={14} /> {ev.tiempo_limite_min ? `${ev.tiempo_limite_min} minutos` : 'Sin límite de tiempo'}</span>
                <span className="row" style={{ gap: 4 }}><Repeat size={14} /> {ev.intentos_permitidos} intento(s)</span>
                <span>{ev.total_preguntas} preguntas · {Number(ev.puntaje_total)} puntos</span>
              </div>
            </div>
            {curso.puede_gestionar ? <VistaDocente ev={ev} recargar={recargar} /> : <VistaEstudiante ev={ev} recargar={recargar} />}
          </>
        );
      }}
    </Async>
  );
}
