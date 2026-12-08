import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FileText, PlayCircle, Link2, Presentation, FileArchive, AlignLeft, ChevronDown, ChevronRight, Check,
  Plus, Pencil, Trash2, Eye, EyeOff, ExternalLink, BookOpen,
} from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { contenido as api } from '../../api';
import { Async, Empty, Modal, Field, Badge, Confirm, ProgressBar, Toggle } from '../../components/ui';
import { fmtBytes, fmtFechaHora, parseTs, toTs } from '../../utils/format';

export const TIPO_MATERIAL = {
  PDF: [FileText, 'danger', 'PDF'],
  VIDEO: [PlayCircle, 'info', 'Video'],
  ENLACE: [Link2, 'teal', 'Enlace'],
  PRESENTACION: [Presentation, 'warning', 'Presentación'],
  ARCHIVO: [FileArchive, 'violet', 'Archivo'],
  TEXTO: [AlignLeft, 'indigo', 'Texto'],
};

function VerMaterial({ material, onClose, onCompletar, esEstudiante }) {
  const [Icon, tone, label] = TIPO_MATERIAL[material.tipo];
  return (
    <Modal titulo={material.titulo} onClose={onClose} ancho={680}
      footer={
        <>
          {material.url_recurso && <a className="btn" href={material.url_recurso} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Abrir recurso</a>}
          {esEstudiante && (
            <button className={`btn ${material.completado ? '' : 'btn-success'}`} onClick={() => onCompletar(material, !material.completado)}>
              <Check size={15} /> {material.completado ? 'Marcar como no visto' : 'Marcar como completado'}
            </button>
          )}
        </>
      }>
      <div className="row mb">
        <div className={`material-icon tone-${tone}`}><Icon size={18} /></div>
        <div><Badge tone={tone}>{label}</Badge> {material.tamano_bytes ? <span className="muted small">· {fmtBytes(material.tamano_bytes)}</span> : null}</div>
      </div>
      {material.descripcion && <p className="mb">{material.descripcion}</p>}
      {material.tipo === 'TEXTO' && <div className="card card-body pre">{material.contenido}</div>}
      {material.tipo === 'VIDEO' && (
        <div style={{ aspectRatio: '16/9', borderRadius: 12, background: '#151838', display: 'grid', placeItems: 'center', color: '#c7cbf0' }}>
          <div style={{ textAlign: 'center' }}><PlayCircle size={56} strokeWidth={1.2} /><p className="small mt-sm">Vista previa simulada del video</p></div>
        </div>
      )}
      {['PDF', 'PRESENTACION', 'ARCHIVO', 'ENLACE'].includes(material.tipo) && (
        <div className="alert alert-info"><ExternalLink size={16} /><span>Este recurso se abre en una pestaña nueva: <a href={material.url_recurso} target="_blank" rel="noreferrer" style={{ wordBreak: 'break-all' }}>{material.url_recurso}</a></span></div>
      )}
    </Modal>
  );
}

function ModuloForm({ modulo, onClose, onSave, enviando }) {
  const [f, setF] = useState({
    titulo: modulo?.titulo || '', descripcion: modulo?.descripcion || '', visible: modulo?.visible ?? true,
    fecha_publicacion: (modulo?.fecha_publicacion || toTs()).slice(0, 16),
  });
  return (
    <Modal titulo={modulo ? 'Editar módulo' : 'Nuevo módulo'} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-mod" disabled={enviando}>Guardar</button></>}>
      <form id="f-mod" className="form" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, fecha_publicacion: f.fecha_publicacion ? `${f.fecha_publicacion}:00` : null }); }}>
        <Field label="Título" required><input className="input" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} maxLength={200} required autoFocus /></Field>
        <Field label="Descripción"><textarea className="textarea" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Field>
        <Field label="Fecha de publicación" hint="Los estudiantes verán el módulo a partir de esta fecha"><input className="input" type="datetime-local" value={f.fecha_publicacion} onChange={(e) => setF({ ...f, fecha_publicacion: e.target.value })} /></Field>
        <Toggle checked={f.visible} onChange={(v) => setF({ ...f, visible: v })} label="Visible para estudiantes" />
      </form>
    </Modal>
  );
}

function MaterialForm({ onClose, onSave, enviando }) {
  const [f, setF] = useState({ titulo: '', descripcion: '', tipo: 'PDF', url_recurso: '', contenido: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal titulo="Agregar material" onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-mat" disabled={enviando}>Agregar</button></>}>
      <form id="f-mat" className="form" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, url_recurso: f.tipo === 'TEXTO' ? null : f.url_recurso, contenido: f.tipo === 'TEXTO' ? f.contenido : null }); }}>
        <div className="form-grid">
          <Field label="Tipo" required>
            <select className="select" value={f.tipo} onChange={set('tipo')}>
              {Object.entries(TIPO_MATERIAL).map(([k, [, , l]]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Título" required><input className="input" value={f.titulo} onChange={set('titulo')} required maxLength={200} /></Field>
        </div>
        <Field label="Descripción"><input className="input" value={f.descripcion} onChange={set('descripcion')} /></Field>
        {f.tipo === 'TEXTO'
          ? <Field label="Contenido" required><textarea className="textarea" rows={6} value={f.contenido} onChange={set('contenido')} /></Field>
          : <Field label="URL del recurso" required hint="Simulado: pega cualquier enlace (Drive, YouTube, repositorio…)"><input className="input" type="url" value={f.url_recurso} onChange={set('url_recurso')} placeholder="https://" /></Field>}
      </form>
    </Modal>
  );
}

export default function Contenido() {
  const { curso, recargarCurso } = useOutletContext();
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => api.modulos(curso.id), [curso.id]);
  const [cerrados, setCerrados] = useState({});
  const [ver, setVer] = useState(null);
  const [modForm, setModForm] = useState(null); // {modulo?}
  const [matForm, setMatForm] = useState(null); // moduloId
  const [borrar, setBorrar] = useState(null); // {tipo, item}
  const g = curso.puede_gestionar;
  const esEstudiante = !!curso.mi_matricula && !g;

  const recargar = () => { st.reload({ silencioso: true }); if (esEstudiante) recargarCurso(); };

  const completar = async (mat, valor) => {
    st.setData((mods) => mods.map((m) => ({ ...m, materiales: m.materiales.map((x) => (x.id === mat.id ? { ...x, completado: valor } : x)) })));
    if (ver?.id === mat.id) setVer({ ...mat, completado: valor });
    await ejecutar(() => api.marcarProgreso(mat.id, valor));
    recargarCurso();
  };

  const abrir = (mat) => {
    setVer(mat);
    if (esEstudiante && !mat.completado && mat.tipo === 'TEXTO') completar(mat, true);
  };

  return (
    <Async state={st}>
      {(modulos) => {
        const total = modulos.reduce((s, m) => s + m.materiales.length, 0);
        const hechos = modulos.reduce((s, m) => s + m.materiales.filter((x) => x.completado).length, 0);
        return (
          <div className="stack">
            {esEstudiante && total > 0 && (
              <div className="card card-body">
                <div className="row between mb" style={{ marginBottom: 8 }}><strong>Tu progreso en el curso</strong><span className="muted small">{hechos} de {total} materiales completados</span></div>
                <ProgressBar valor={(hechos / total) * 100} tone={hechos === total ? 'success' : 'indigo'} alto={10} />
              </div>
            )}
            {g && (
              <div className="row between">
                <span className="muted small">{modulos.length} módulo(s) · {total} material(es)</span>
                <button className="btn btn-primary" onClick={() => setModForm({})}><Plus size={16} /> Nuevo módulo</button>
              </div>
            )}
            {modulos.length === 0 && <div className="card"><Empty icon={BookOpen} titulo="Aún no hay contenido publicado" texto={g ? 'Crea el primer módulo del curso.' : 'Tu docente publicará los módulos pronto.'} /></div>}
            {modulos.map((m) => {
              const abierto = !cerrados[m.id];
              const pend = !m.visible || (m.fecha_publicacion && parseTs(m.fecha_publicacion) > new Date());
              const hechosM = m.materiales.filter((x) => x.completado).length;
              return (
                <div key={m.id} className="card modulo">
                  <div className="modulo-head" onClick={() => setCerrados({ ...cerrados, [m.id]: abierto })}>
                    {abierto ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                    <span className="modulo-num">{m.orden}</span>
                    <div className="grow">
                      <div className="row-wrap"><h3>{m.titulo}</h3>{pend && <Badge tone="warning">{m.visible ? `Se publica ${fmtFechaHora(m.fecha_publicacion)}` : 'Oculto'}</Badge>}</div>
                      {m.descripcion && <div className="small muted">{m.descripcion}</div>}
                    </div>
                    {esEstudiante && m.materiales.length > 0 && <span className={`badge ${hechosM === m.materiales.length ? 'badge-success' : 'badge-neutral'}`}>{hechosM}/{m.materiales.length}</span>}
                    {g && (
                      <div className="row" onClick={(e) => e.stopPropagation()}>
                        <button className="icon-btn" title="Agregar material" onClick={() => setMatForm(m.id)}><Plus size={17} /></button>
                        <button className="icon-btn" title="Editar módulo" onClick={() => setModForm({ modulo: m })}><Pencil size={16} /></button>
                        <button className="icon-btn danger" title="Eliminar módulo" onClick={() => setBorrar({ tipo: 'modulo', item: m })}><Trash2 size={16} /></button>
                      </div>
                    )}
                  </div>
                  {abierto && (
                    <div className="modulo-body">
                      {m.materiales.length === 0 && <p className="muted small pad">Sin materiales.</p>}
                      {m.materiales.map((x) => {
                        const [Icon, tone, label] = TIPO_MATERIAL[x.tipo];
                        return (
                          <div key={x.id} className="material" style={{ opacity: x.visible ? 1 : 0.55 }}>
                            <div className={`material-icon tone-${tone}`}><Icon size={18} /></div>
                            <div className="grow" style={{ cursor: 'pointer' }} onClick={() => abrir(x)}>
                              <div className="strong">{x.titulo}</div>
                              <div className="small muted">{label}{x.tamano_bytes ? ` · ${fmtBytes(x.tamano_bytes)}` : ''}{x.descripcion ? ` · ${x.descripcion}` : ''}{g && x.vistos != null ? ` · ${x.vistos} estudiante(s) lo completaron` : ''}</div>
                            </div>
                            {esEstudiante && (
                              <button className={`check-circle ${x.completado ? 'done' : ''}`} title={x.completado ? 'Completado' : 'Marcar como completado'} onClick={() => completar(x, !x.completado)}>
                                <Check size={14} strokeWidth={3} />
                              </button>
                            )}
                            {g && (
                              <div className="row">
                                <button className="icon-btn" title={x.visible ? 'Ocultar' : 'Mostrar'} onClick={async () => { await ejecutar(() => api.actualizarMaterial(x.id, { visible: !x.visible })); recargar(); }}>
                                  {x.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                                </button>
                                <button className="icon-btn danger" title="Eliminar" onClick={() => setBorrar({ tipo: 'material', item: x })}><Trash2 size={16} /></button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {ver && <VerMaterial material={ver} esEstudiante={esEstudiante} onClose={() => setVer(null)} onCompletar={completar} />}
            {modForm && (
              <ModuloForm modulo={modForm.modulo} enviando={enviando} onClose={() => setModForm(null)}
                onSave={async (data) => {
                  const ok = await ejecutar(() => (modForm.modulo ? api.actualizarModulo(modForm.modulo.id, data) : api.crearModulo(curso.id, data)), 'Módulo guardado');
                  if (ok) { setModForm(null); recargar(); }
                }} />
            )}
            {matForm && (
              <MaterialForm enviando={enviando} onClose={() => setMatForm(null)}
                onSave={async (data) => {
                  if (await ejecutar(() => api.crearMaterial(matForm, data), 'Material agregado')) { setMatForm(null); recargar(); }
                }} />
            )}
            {borrar && (
              <Confirm enviando={enviando}
                mensaje={borrar.tipo === 'modulo' ? `Se eliminará el módulo "${borrar.item.titulo}" con todos sus materiales (ON DELETE CASCADE). Las tareas y evaluaciones vinculadas quedarán sin módulo.` : `Se eliminará el material "${borrar.item.titulo}".`}
                onClose={() => setBorrar(null)}
                onConfirm={async () => {
                  const fn = borrar.tipo === 'modulo' ? () => api.eliminarModulo(borrar.item.id) : () => api.eliminarMaterial(borrar.item.id);
                  if (await ejecutar(fn, 'Eliminado correctamente')) { setBorrar(null); recargar(); }
                }} />
            )}
          </div>
        );
      }}
    </Async>
  );
}
