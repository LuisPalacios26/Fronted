import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Video, Plus, ExternalLink, PlayCircle, Trash2, Clock, Pencil } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { sesiones as api } from '../../api';
import { Async, Empty, Modal, Field, Badge, Confirm } from '../../components/ui';
import { fmtFechaHora, fmtRelativo, parseTs, rel, fmtHora, toTs } from '../../utils/format';

const PLATAFORMAS = ['ZOOM', 'MEET', 'TEAMS', 'JITSI'];

function estadoSesion(s) {
  const ini = parseTs(s.fecha_inicio);
  const fin = new Date(ini.getTime() + s.duracion_min * 60000);
  const ahora = new Date();
  if (ahora >= ini && ahora <= fin) return 'EN VIVO';
  if (ahora < ini) return 'PROGRAMADA';
  return 'FINALIZADA';
}

function SesionForm({ sesion, onClose, onSave, enviando }) {
  const [f, setF] = useState({
    titulo: sesion?.titulo || '', plataforma: sesion?.plataforma || 'ZOOM', enlace_reunion: sesion?.enlace_reunion || '',
    fecha_inicio: (sesion?.fecha_inicio || rel(1, 19, 0)).slice(0, 16), duracion_min: sesion?.duracion_min || 90, grabacion_url: sesion?.grabacion_url || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal titulo={sesion ? 'Editar clase en vivo' : 'Programar clase en vivo'} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-ses" disabled={enviando}>Guardar</button></>}>
      <form id="f-ses" className="form" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, fecha_inicio: `${f.fecha_inicio}:00`, duracion_min: Number(f.duracion_min), grabacion_url: f.grabacion_url || null }); }}>
        <Field label="Título" required><input className="input" value={f.titulo} onChange={set('titulo')} required maxLength={200} autoFocus /></Field>
        <div className="form-grid">
          <Field label="Plataforma"><select className="select" value={f.plataforma} onChange={set('plataforma')}>{PLATAFORMAS.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Duración (min)"><input className="input" type="number" min="1" value={f.duracion_min} onChange={set('duracion_min')} /></Field>
          <div className="full"><Field label="Enlace de la reunión" required><input className="input" type="url" value={f.enlace_reunion} onChange={set('enlace_reunion')} placeholder="https://" required /></Field></div>
          <Field label="Fecha y hora" required><input className="input" type="datetime-local" value={f.fecha_inicio} onChange={set('fecha_inicio')} /></Field>
          <Field label="URL de grabación" hint="Agrégala después de la clase"><input className="input" type="url" value={f.grabacion_url} onChange={set('grabacion_url')} /></Field>
        </div>
      </form>
    </Modal>
  );
}

export default function Sesiones() {
  const { curso } = useOutletContext();
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => api.porCurso(curso.id), [curso.id]);
  const [form, setForm] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const g = curso.puede_gestionar;
  const recargar = () => st.reload({ silencioso: true });

  const Item = ({ s }) => {
    const est = estadoSesion(s);
    const d = parseTs(s.fecha_inicio);
    return (
      <div className="list-item">
        <div className="date-box"><div className="m">{d.toLocaleDateString('es-PE', { month: 'short' }).replace('.', '')}</div><div className="d">{d.getDate()}</div></div>
        <div className="grow">
          <div className="row-wrap">
            <span className="strong">{s.titulo}</span>
            <Badge tone={est === 'EN VIVO' ? 'danger' : est === 'PROGRAMADA' ? 'info' : 'neutral'}>{est === 'EN VIVO' ? '● En vivo' : est.charAt(0) + est.slice(1).toLowerCase()}</Badge>
            <Badge>{s.plataforma}</Badge>
          </div>
          <div className="small muted row" style={{ gap: 4 }}><Clock size={13} /> {fmtFechaHora(s.fecha_inicio)} – {fmtHora(toTs(new Date(d.getTime() + s.duracion_min * 60000)))} · {s.duracion_min} min · {fmtRelativo(s.fecha_inicio)}</div>
        </div>
        {est !== 'FINALIZADA' && <a className={`btn btn-sm ${est === 'EN VIVO' ? 'btn-danger' : 'btn-primary'}`} href={s.enlace_reunion} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Unirse</a>}
        {est === 'FINALIZADA' && (s.grabacion_url ? <a className="btn btn-sm" href={s.grabacion_url} target="_blank" rel="noreferrer"><PlayCircle size={14} /> Grabación</a> : <span className="small muted">Sin grabación</span>)}
        {g && <><button className="icon-btn" title="Editar" onClick={() => setForm({ sesion: s })}><Pencil size={16} /></button><button className="icon-btn danger" title="Eliminar" onClick={() => setBorrar(s)}><Trash2 size={16} /></button></>}
      </div>
    );
  };

  return (
    <>
      {g && <div className="row between mb"><span /><button className="btn btn-primary" onClick={() => setForm({})}><Plus size={16} /> Programar clase</button></div>}
      <Async state={st}>
        {(lista) => {
          if (!lista.length) return <div className="card"><Empty icon={Video} titulo="No hay clases en vivo programadas" /></div>;
          const prox = lista.filter((s) => estadoSesion(s) !== 'FINALIZADA').reverse();
          const pasadas = lista.filter((s) => estadoSesion(s) === 'FINALIZADA');
          return (
            <>
              <div className="section-title" style={{ marginTop: 0 }}><h2>Próximas</h2></div>
              <div className="card">{prox.length ? prox.map((s) => <Item key={s.id} s={s} />) : <Empty titulo="No hay clases próximas" />}</div>
              <div className="section-title"><h2>Anteriores</h2></div>
              <div className="card">{pasadas.length ? pasadas.map((s) => <Item key={s.id} s={s} />) : <Empty titulo="Aún no hay clases anteriores" />}</div>
            </>
          );
        }}
      </Async>
      {form && <SesionForm sesion={form.sesion} enviando={enviando} onClose={() => setForm(null)}
        onSave={async (data) => { if (await ejecutar(() => (form.sesion ? api.actualizar(form.sesion.id, data) : api.crear(curso.id, data)), 'Clase guardada')) { setForm(null); recargar(); } }} />}
      {borrar && <Confirm mensaje={`¿Eliminar la clase "${borrar.titulo}"?`} enviando={enviando} onClose={() => setBorrar(null)}
        onConfirm={async () => { if (await ejecutar(() => api.eliminar(borrar.id), 'Clase eliminada')) { setBorrar(null); recargar(); } }} />}
    </>
  );
}
