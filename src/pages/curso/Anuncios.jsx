import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Megaphone, Pin, PinOff, Pencil, Trash2, Plus } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { anuncios as api } from '../../api';
import { Async, Empty, Modal, Field, Avatar, Badge, Confirm, Toggle } from '../../components/ui';
import { fmtFechaHora, fmtRelativo } from '../../utils/format';

function AnuncioForm({ anuncio, onClose, onSave, enviando }) {
  const [f, setF] = useState({ titulo: anuncio?.titulo || '', contenido: anuncio?.contenido || '', fijado: anuncio?.fijado || false });
  return (
    <Modal titulo={anuncio ? 'Editar anuncio' : 'Nuevo anuncio'} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-an" disabled={enviando}>{anuncio ? 'Guardar' : 'Publicar'}</button></>}>
      <form id="f-an" className="form" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <Field label="Título" required><input className="input" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} maxLength={200} required autoFocus /></Field>
        <Field label="Contenido" required><textarea className="textarea" rows={6} value={f.contenido} onChange={(e) => setF({ ...f, contenido: e.target.value })} required /></Field>
        <Toggle checked={f.fijado} onChange={(v) => setF({ ...f, fijado: v })} label="Fijar al inicio" />
        {!anuncio && <p className="muted small">Se enviará una notificación a todos los estudiantes activos del curso.</p>}
      </form>
    </Modal>
  );
}

export default function Anuncios() {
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
      {g && <div className="row between mb"><span /><button className="btn btn-primary" onClick={() => setForm({})}><Plus size={16} /> Nuevo anuncio</button></div>}
      <Async state={st}>
        {(lista) => lista.length === 0 ? <div className="card"><Empty icon={Megaphone} titulo="No hay anuncios" /></div> : (
          <div className="stack">
            {lista.map((a) => (
              <article key={a.id} className={`card anuncio ${a.fijado ? 'fijado' : ''}`}>
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <Avatar usuario={a.autor} size={40} />
                  <div className="grow">
                    <div className="row-wrap">
                      <h3>{a.titulo}</h3>
                      {a.fijado && <Badge tone="indigo"><Pin size={11} /> Fijado</Badge>}
                    </div>
                    <div className="small muted">{a.autor.nombre_completo} · <span title={fmtFechaHora(a.created_at)}>{fmtRelativo(a.created_at)}</span>{a.updated_at !== a.created_at && ' · editado'}</div>
                    <p className="mt-sm pre">{a.contenido}</p>
                  </div>
                  {g && (
                    <div className="row">
                      <button className="icon-btn" title={a.fijado ? 'Desfijar' : 'Fijar'} onClick={async () => { await ejecutar(() => api.actualizar(a.id, { fijado: !a.fijado })); recargar(); }}>
                        {a.fijado ? <PinOff size={16} /> : <Pin size={16} />}
                      </button>
                      <button className="icon-btn" title="Editar" onClick={() => setForm({ anuncio: a })}><Pencil size={16} /></button>
                      <button className="icon-btn danger" title="Eliminar" onClick={() => setBorrar(a)}><Trash2 size={16} /></button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </Async>
      {form && (
        <AnuncioForm anuncio={form.anuncio} enviando={enviando} onClose={() => setForm(null)}
          onSave={async (data) => {
            const ok = await ejecutar(() => (form.anuncio ? api.actualizar(form.anuncio.id, data) : api.crear(curso.id, data)), form.anuncio ? 'Anuncio actualizado' : 'Anuncio publicado');
            if (ok) { setForm(null); recargar(); }
          }} />
      )}
      {borrar && <Confirm mensaje={`¿Eliminar el anuncio "${borrar.titulo}"?`} enviando={enviando} onClose={() => setBorrar(null)}
        onConfirm={async () => { if (await ejecutar(() => api.eliminar(borrar.id), 'Anuncio eliminado')) { setBorrar(null); recargar(); } }} />}
    </>
  );
}
