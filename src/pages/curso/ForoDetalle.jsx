import { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, Unlock, Send, Reply, Pencil, Trash2, MessagesSquare } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { foros as api } from '../../api';
import { Async, Avatar, Badge, Empty, Confirm } from '../../components/ui';
import { fmtRelativo, fmtFechaHora } from '../../utils/format';

function Compositor({ placeholder, onEnviar, enviando, inicial = '', onCancelar, autoFocus }) {
  const [txt, setTxt] = useState(inicial);
  return (
    <form className="stack-sm" onSubmit={async (e) => { e.preventDefault(); if (await onEnviar(txt)) setTxt(''); }}>
      <textarea className="textarea" rows={3} placeholder={placeholder} value={txt} onChange={(e) => setTxt(e.target.value)} autoFocus={autoFocus} style={{ minHeight: 70 }} />
      <div className="row">
        <button className="btn btn-primary btn-sm" disabled={enviando || !txt.trim()}><Send size={14} /> Publicar</button>
        {onCancelar && <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelar}>Cancelar</button>}
      </div>
    </form>
  );
}

function Publicacion({ p, foro, yo, acciones }) {
  const [respondiendo, setRespondiendo] = useState(false);
  const [editando, setEditando] = useState(false);
  const puedeResponder = !foro.cerrado || foro.puede_gestionar;
  return (
    <div className="post">
      <Avatar usuario={p.usuario} size={36} />
      <div className="post-body">
        {editando ? (
          <Compositor inicial={p.contenido} enviando={acciones.enviando} autoFocus onCancelar={() => setEditando(false)}
            onEnviar={async (t) => { const ok = await acciones.editar(p.id, t); if (ok) setEditando(false); return ok; }} />
        ) : (
          <div className={`post-bubble ${p.es_docente ? 'docente' : ''}`}>
            <div className="post-meta">
              <strong>{p.usuario.nombre_completo}</strong>
              {p.es_docente && <Badge tone="indigo">Docente</Badge>}
              <span className="muted" title={fmtFechaHora(p.created_at)}>{fmtRelativo(p.created_at)}{p.updated_at !== p.created_at && ' · editado'}</span>
            </div>
            <p className="pre">{p.contenido}</p>
          </div>
        )}
        {!editando && (
          <div className="post-actions">
            {puedeResponder && <button className="link-btn" onClick={() => setRespondiendo((v) => !v)}><Reply size={13} /> Responder</button>}
            {p.usuario_id === yo.id && <button className="link-btn" onClick={() => setEditando(true)}><Pencil size={13} /> Editar</button>}
            {(p.usuario_id === yo.id || foro.puede_gestionar) && <button className="link-btn" style={{ color: 'var(--danger)' }} onClick={() => acciones.borrar(p)}><Trash2 size={13} /> Eliminar</button>}
          </div>
        )}
        {respondiendo && (
          <div className="mt-sm">
            <Compositor placeholder={`Responder a ${p.usuario.nombres}…`} enviando={acciones.enviando} autoFocus onCancelar={() => setRespondiendo(false)}
              onEnviar={async (t) => { const ok = await acciones.publicar(t, p.id); if (ok) setRespondiendo(false); return ok; }} />
          </div>
        )}
        {p.respuestas.length > 0 && (
          <div className="replies">
            {p.respuestas.map((r) => <Publicacion key={r.id} p={r} foro={foro} yo={yo} acciones={acciones} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ForoDetalle() {
  const { curso } = useOutletContext();
  const { foroId } = useParams();
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => api.obtener(foroId), [foroId]);
  const [borrar, setBorrar] = useState(null);
  const [borrarForo, setBorrarForo] = useState(false);
  const recargar = () => st.reload({ silencioso: true });

  const acciones = {
    enviando,
    publicar: async (txt, parentId = null) => { const ok = await ejecutar(() => api.publicar(foroId, txt, parentId), 'Mensaje publicado'); if (ok) recargar(); return !!ok; },
    editar: async (id, txt) => { const ok = await ejecutar(() => api.editarPublicacion(id, txt), 'Mensaje editado'); if (ok) recargar(); return !!ok; },
    borrar: (p) => setBorrar(p),
  };

  return (
    <Async state={st}>
      {(foro) => {
        const contar = (arr) => arr.reduce((s, p) => s + 1 + contar(p.respuestas), 0);
        return (
          <>
            <Link to=".." relative="path" className="row small mb"><ArrowLeft size={15} /> Volver a foros</Link>
            <div className="card card-body mb">
              <div className="row between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="row-wrap"><h2>{foro.titulo}</h2>{foro.cerrado && <Badge><Lock size={11} /> Cerrado</Badge>}</div>
                  {foro.descripcion && <p className="muted mt-sm">{foro.descripcion}</p>}
                  <p className="small muted mt-sm">{contar(foro.publicaciones)} mensaje(s)</p>
                </div>
                {curso.puede_gestionar && (
                  <div className="row">
                    <button className="btn btn-sm" onClick={async () => { await ejecutar(() => api.actualizar(foro.id, { cerrado: !foro.cerrado }), foro.cerrado ? 'Foro reabierto' : 'Foro cerrado'); recargar(); }}>
                      {foro.cerrado ? <><Unlock size={14} /> Reabrir</> : <><Lock size={14} /> Cerrar foro</>}
                    </button>
                    <button className="icon-btn danger" title="Eliminar foro" onClick={() => setBorrarForo(true)}><Trash2 size={16} /></button>
                  </div>
                )}
              </div>
            </div>

            {(!foro.cerrado || foro.puede_gestionar) ? (
              <div className="card card-body mb">
                <div className="post">
                  <Avatar usuario={usuario} size={36} />
                  <div className="post-body"><Compositor placeholder="Escribe un nuevo mensaje para el foro…" enviando={enviando} onEnviar={(t) => acciones.publicar(t)} /></div>
                </div>
              </div>
            ) : <div className="alert alert-warning mb"><Lock size={16} /><span>Este foro está cerrado: ya no admite nuevos mensajes.</span></div>}

            <div className="card card-body stack">
              {foro.publicaciones.length === 0 ? <Empty icon={MessagesSquare} titulo="Sé el primero en participar" /> :
                foro.publicaciones.map((p) => <Publicacion key={p.id} p={p} foro={foro} yo={usuario} acciones={acciones} />)}
            </div>

            {borrar && <Confirm mensaje="Se eliminará la publicación y todas sus respuestas (ON DELETE CASCADE sobre parent_id)." enviando={enviando} onClose={() => setBorrar(null)}
              onConfirm={async () => { if (await ejecutar(() => api.eliminarPublicacion(borrar.id), 'Publicación eliminada')) { setBorrar(null); recargar(); } }} />}
            {borrarForo && <Confirm mensaje={`Se eliminará el foro "${foro.titulo}" con todas sus publicaciones.`} enviando={enviando} onClose={() => setBorrarForo(false)}
              onConfirm={async () => { if (await ejecutar(() => api.eliminar(foro.id), 'Foro eliminado')) navigate('..', { relative: 'path' }); }} />}
          </>
        );
      }}
    </Async>
  );
}
