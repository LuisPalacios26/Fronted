import { useEffect, useState } from 'react';
import { useOutletContext, useParams, useSearchParams, Link } from 'react-router-dom';
import { Clock, Upload, Link2, FileText, Send, Award, Paperclip, Pencil, Undo2, ArrowLeft, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { tareas as api, entregas as apiEnt } from '../../api';
import { Async, Modal, Field, Badge, EstadoBadge, Avatar, Empty } from '../../components/ui';
import { fmtFechaHora, fmtRelativo, parseTs, fmtNota, notaColor } from '../../utils/format';
import { estadoTareaEstudiante, TareaForm } from './Tareas';

function Info({ t }) {
  const vencida = parseTs(t.fecha_limite) < new Date();
  return (
    <div className="card card-body">
      <dl className="kv">
        <dt>Apertura</dt><dd>{fmtFechaHora(t.fecha_apertura)}</dd>
        <dt>Fecha límite</dt><dd>{fmtFechaHora(t.fecha_limite)} <span className={`small ${vencida ? '' : 'muted'}`} style={vencida ? { color: 'var(--danger)' } : {}}>({fmtRelativo(t.fecha_limite)})</span></dd>
        <dt>Puntaje máximo</dt><dd>{Number(t.puntaje_maximo)}</dd>
        <dt>Peso</dt><dd>{t.peso_porcentual != null ? `${Number(t.peso_porcentual)}%` : '—'}</dd>
        <dt>Tipo de entrega</dt><dd>{t.tipo_entrega}</dd>
        <dt>Entregas tardías</dt><dd>{t.permite_entrega_tardia ? 'Permitidas' : 'No permitidas'}</dd>
        {t.modulo && <><dt>Módulo</dt><dd>{t.modulo}</dd></>}
      </dl>
    </div>
  );
}

function VerEntrega({ e }) {
  return (
    <div className="stack-sm">
      {e.archivo_url && <a href={e.archivo_url} target="_blank" rel="noreferrer" className="row"><Paperclip size={15} /> {decodeURIComponent(e.archivo_url.split('/').pop())}</a>}
      {e.enlace_url && <a href={e.enlace_url} target="_blank" rel="noreferrer" className="row" style={{ wordBreak: 'break-all' }}><Link2 size={15} /> {e.enlace_url}</a>}
      {e.contenido_texto && <div className="card card-body pre small" style={{ background: 'var(--surface-2)' }}>{e.contenido_texto}</div>}
    </div>
  );
}

function PanelEstudiante({ t, recargar }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const e = t.mi_entrega;
  const [editando, setEditando] = useState(!e);
  const [archivo, setArchivo] = useState(null);
  const [texto, setTexto] = useState(e?.contenido_texto || '');
  const [enlace, setEnlace] = useState(e?.enlace_url || '');
  const ahora = new Date();
  const abierta = parseTs(t.fecha_apertura) <= ahora;
  const vencida = parseTs(t.fecha_limite) < ahora;
  const puedeEntregar = abierta && (!vencida || t.permite_entrega_tardia) && e?.estado !== 'CALIFICADO';
  const tipo = t.tipo_entrega;

  const enviar = async (ev) => {
    ev.preventDefault();
    const data = {
      // Subida simulada: se genera una URL ficticia con el nombre del archivo
      archivo_url: archivo ? `https://recursos.edupro.edu.pe/entregas/t${t.id}/${Date.now()}-${encodeURIComponent(archivo.name)}` : (e?.archivo_url || null),
      contenido_texto: texto || null,
      enlace_url: enlace || null,
    };
    if (await ejecutar(() => apiEnt.entregar(t.id, data), vencida ? 'Entrega registrada como TARDÍA' : '¡Entrega enviada!')) {
      setEditando(false);
      setArchivo(null);
      recargar();
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <h3>Mi entrega</h3>
        <EstadoBadge estado={estadoTareaEstudiante(t)} />
      </div>
      <div className="card-body stack">
        {e?.estado === 'CALIFICADO' && (
          <div className="card card-body" style={{ background: 'var(--success-50)', borderColor: '#bfe5cc' }}>
            <div className="row between">
              <span className="row strong"><Award size={18} /> Calificación</span>
              <span style={{ fontSize: '1.6rem', fontWeight: 700, color: `var(--${notaColor(e.calificacion, t.puntaje_maximo)})` }}>{fmtNota(e.calificacion)} <span className="small muted">/ {Number(t.puntaje_maximo)}</span></span>
            </div>
            {e.retroalimentacion && <p className="mt-sm"><strong>Retroalimentación:</strong> {e.retroalimentacion}</p>}
            <p className="small muted mt-sm">Calificado {fmtRelativo(e.fecha_calificacion)}</p>
          </div>
        )}
        {e?.estado === 'DEVUELTO' && (
          <div className="alert alert-warning"><Undo2 size={16} /><span>Tu docente devolvió la entrega para corrección.{e.retroalimentacion && <> Comentario: <em>{e.retroalimentacion}</em></>}</span></div>
        )}
        {e && !editando && (
          <>
            <p className="small muted">Enviado el {fmtFechaHora(e.fecha_entrega)}</p>
            <VerEntrega e={e} />
            {puedeEntregar && <button className="btn" onClick={() => setEditando(true)}><Pencil size={15} /> Editar entrega</button>}
          </>
        )}
        {!abierta && <div className="alert alert-info"><Clock size={16} /><span>La tarea se abrirá el {fmtFechaHora(t.fecha_apertura)}.</span></div>}
        {abierta && !e && vencida && !t.permite_entrega_tardia && <div className="alert alert-danger"><AlertTriangle size={16} /><span>La fecha límite venció y esta tarea no admite entregas tardías.</span></div>}
        {editando && puedeEntregar && (
          <form className="form" onSubmit={enviar}>
            {vencida && <div className="alert alert-warning"><AlertTriangle size={16} /><span>La fecha límite ya pasó: tu entrega quedará registrada como <strong>TARDÍA</strong>.</span></div>}
            {['ARCHIVO', 'MIXTO'].includes(tipo) && (
              <Field label="Archivo" hint="Simulado: el archivo no se sube a ningún servidor.">
                <label className="btn" style={{ justifyContent: 'flex-start' }}>
                  <Upload size={16} /> {archivo ? archivo.name : e?.archivo_url ? 'Reemplazar archivo…' : 'Seleccionar archivo…'}
                  <input type="file" hidden onChange={(ev) => setArchivo(ev.target.files[0] || null)} />
                </label>
              </Field>
            )}
            {['TEXTO', 'MIXTO', 'ARCHIVO'].includes(tipo) && (
              <Field label={tipo === 'TEXTO' ? 'Tu respuesta' : 'Comentario (opcional)'}><textarea className="textarea" rows={tipo === 'TEXTO' ? 8 : 3} value={texto} onChange={(ev) => setTexto(ev.target.value)} /></Field>
            )}
            {['ENLACE', 'MIXTO'].includes(tipo) && (
              <Field label="Enlace"><input className="input" type="url" placeholder="https://" value={enlace} onChange={(ev) => setEnlace(ev.target.value)} /></Field>
            )}
            <div className="row">
              <button className="btn btn-primary" disabled={enviando}><Send size={15} /> {e ? 'Reenviar' : 'Enviar entrega'}</button>
              {e && <button type="button" className="btn btn-ghost" onClick={() => setEditando(false)}>Cancelar</button>}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function CalificarModal({ tarea, fila, onClose, onOk }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const e = fila.entrega;
  const [nota, setNota] = useState(e.calificacion ?? '');
  const [retro, setRetro] = useState(e.retroalimentacion || '');
  const tarde = parseTs(e.fecha_entrega) > parseTs(tarea.fecha_limite);
  const accion = async (devolver) => {
    if (await ejecutar(() => apiEnt.calificar(e.id, { calificacion: nota, retroalimentacion: retro, devolver }), devolver ? 'Entrega devuelta al estudiante' : 'Calificación guardada')) onOk();
  };
  return (
    <Modal titulo="Calificar entrega" onClose={onClose} ancho={620}
      footer={
        <>
          <button className="btn" onClick={() => accion(true)} disabled={enviando}><Undo2 size={15} /> Devolver</button>
          <button className="btn btn-primary" onClick={() => accion(false)} disabled={enviando || nota === ''}><CheckCircle2 size={15} /> Guardar calificación</button>
        </>
      }>
      <div className="row mb">
        <Avatar usuario={fila.estudiante} size={42} />
        <div className="grow">
          <div className="strong">{fila.estudiante.nombre_completo}</div>
          <div className="small muted">{fila.estudiante.codigo_universitario} · Entregado {fmtFechaHora(e.fecha_entrega)} {tarde && <Badge tone="warning">Tardío</Badge>}</div>
        </div>
        <EstadoBadge estado={e.estado} />
      </div>
      <VerEntrega e={e} />
      <div className="form-grid mt">
        <Field label={`Calificación (0 – ${Number(tarea.puntaje_maximo)})`} required>
          <input className="input" type="number" min="0" max={tarea.puntaje_maximo} step="0.5" value={nota} onChange={(ev) => setNota(ev.target.value)} autoFocus />
        </Field>
        <div className="full"><Field label="Retroalimentación"><textarea className="textarea" value={retro} onChange={(ev) => setRetro(ev.target.value)} placeholder="Comentarios para el estudiante…" /></Field></div>
      </div>
    </Modal>
  );
}

function PanelDocente({ t, recargarTarea }) {
  const [params, setParams] = useSearchParams();
  const st = useApi(() => apiEnt.porTarea(t.id), [t.id]);
  const [sel, setSel] = useState(null);
  const [filtro, setFiltro] = useState('');

  useEffect(() => {
    const id = Number(params.get('entrega'));
    if (id && st.data) {
      const f = st.data.find((x) => x.entrega?.id === id);
      if (f) setSel(f);
    }
  }, [params, st.data]);

  const cerrar = () => { setSel(null); if (params.get('entrega')) setParams({}, { replace: true }); };

  return (
    <div className="card">
      <div className="card-header">
        <h3>Entregas de estudiantes</h3>
        <select className="select" style={{ width: 'auto' }} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="">Todas</option><option value="pend">Por calificar</option><option value="CALIFICADO">Calificadas</option><option value="sin">Sin entregar</option>
        </select>
      </div>
      <Async state={st}>
        {(filas) => {
          const lista = filas.filter((f) => !filtro || (filtro === 'sin' ? !f.entrega : filtro === 'pend' ? ['ENTREGADO', 'TARDIO'].includes(f.entrega?.estado) : f.entrega?.estado === filtro));
          if (!lista.length) return <Empty titulo="Sin resultados" />;
          return (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Estudiante</th><th>Estado</th><th>Fecha de entrega</th><th className="center">Nota</th><th /></tr></thead>
                <tbody>
                  {lista.map((f) => (
                    <tr key={f.estudiante.id}>
                      <td><div className="cell-user"><Avatar usuario={f.estudiante} size={30} /><div><span className="strong">{f.estudiante.nombre_completo}</span><span className="small muted">{f.estudiante.codigo_universitario}</span></div></div></td>
                      <td>{f.entrega ? <EstadoBadge estado={f.entrega.estado} /> : <EstadoBadge estado="SIN ENTREGAR" />}</td>
                      <td className="nowrap">{f.entrega ? fmtFechaHora(f.entrega.fecha_entrega) : '—'}</td>
                      <td className="center">{f.entrega?.calificacion != null ? <span className={`badge badge-${notaColor(f.entrega.calificacion, t.puntaje_maximo)}`}>{fmtNota(f.entrega.calificacion)}</span> : '—'}</td>
                      <td className="text-right">{f.entrega && <button className={`btn btn-sm ${['ENTREGADO', 'TARDIO'].includes(f.entrega.estado) ? 'btn-primary' : ''}`} onClick={() => setSel(f)}>{f.entrega.estado === 'CALIFICADO' ? 'Revisar' : 'Calificar'}</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }}
      </Async>
      {sel && <CalificarModal tarea={t} fila={sel} onClose={cerrar} onOk={() => { cerrar(); st.reload({ silencioso: true }); recargarTarea(); }} />}
    </div>
  );
}

export default function TareaDetalle() {
  const { curso } = useOutletContext();
  const { tareaId } = useParams();
  const st = useApi(() => api.obtener(tareaId), [tareaId]);
  const [editar, setEditar] = useState(false);
  const recargar = () => st.reload({ silencioso: true });

  return (
    <Async state={st}>
      {(t) => (
        <>
          <div className="row between mb">
            <Link to=".." relative="path" className="row small"><ArrowLeft size={15} /> Volver a tareas</Link>
            {curso.puede_gestionar && <button className="btn btn-sm" onClick={() => setEditar(true)}><Pencil size={14} /> Editar tarea</button>}
          </div>
          <div className="layout-main-side">
            <div className="stack">
              <div className="card card-body">
                <div className="row-wrap"><h2>{t.titulo}</h2>{!t.activo && <Badge>Oculta</Badge>}</div>
                <div className="row-wrap small muted mt-sm"><FileText size={14} /> Instrucciones</div>
                <p className="mt-sm pre">{t.instrucciones}</p>
              </div>
              {curso.puede_gestionar ? <PanelDocente t={t} recargarTarea={recargar} /> : <PanelEstudiante t={t} recargar={recargar} />}
            </div>
            <div className="stack">
              <Info t={t} />
              {curso.puede_gestionar && (
                <div className="card card-body">
                  <div className="grid grid-2" style={{ gap: 10 }}>
                    <div><div className="stat-valor">{t.total_entregas}<span className="small muted">/{t.total_estudiantes}</span></div><div className="small muted">Entregas</div></div>
                    <div><div className="stat-valor" style={{ color: 'var(--warning)' }}>{t.por_calificar}</div><div className="small muted">Por calificar</div></div>
                  </div>
                </div>
              )}
            </div>
          </div>
          {editar && <TareaForm curso={curso} tarea={t} onClose={() => setEditar(false)} onOk={() => { setEditar(false); recargar(); }} />}
        </>
      )}
    </Async>
  );
}
