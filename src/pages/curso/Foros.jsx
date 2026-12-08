import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { MessagesSquare, Plus, Lock } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { foros as api } from '../../api';
import { Async, Empty, Modal, Field, Badge } from '../../components/ui';
import { fmtRelativo } from '../../utils/format';

export default function Foros() {
  const { curso } = useOutletContext();
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => api.porCurso(curso.id), [curso.id]);
  const [form, setForm] = useState(null);

  const crear = async (e) => {
    e.preventDefault();
    if (await ejecutar(() => api.crear(curso.id, form), 'Foro creado')) { setForm(null); st.reload({ silencioso: true }); }
  };

  return (
    <>
      {curso.puede_gestionar && <div className="row between mb"><span /><button className="btn btn-primary" onClick={() => setForm({ titulo: '', descripcion: '' })}><Plus size={16} /> Nuevo foro</button></div>}
      <Async state={st}>
        {(lista) => lista.length === 0 ? <div className="card"><Empty icon={MessagesSquare} titulo="No hay foros" /></div> : (
          <div className="card">
            {lista.map((f) => (
              <Link key={f.id} to={`${f.id}`} className="list-item">
                <div className="list-icon tone-teal"><MessagesSquare size={19} /></div>
                <div className="grow">
                  <div className="row-wrap"><span className="strong">{f.titulo}</span>{f.cerrado && <Badge><Lock size={11} /> Cerrado</Badge>}</div>
                  {f.descripcion && <div className="small muted ellipsis">{f.descripcion}</div>}
                </div>
                <div className="text-right small">
                  <div className="strong">{f.total_publicaciones} {f.total_publicaciones === 1 ? 'mensaje' : 'mensajes'}</div>
                  {f.ultima_publicacion && <div className="muted">Último: {f.ultima_publicacion.usuario.nombres}, {fmtRelativo(f.ultima_publicacion.created_at)}</div>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </Async>
      {form && (
        <Modal titulo="Nuevo foro" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancelar</button><button className="btn btn-primary" form="f-foro" disabled={enviando}>Crear</button></>}>
          <form id="f-foro" className="form" onSubmit={crear}>
            <Field label="Título" required><input className="input" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} required maxLength={200} autoFocus /></Field>
            <Field label="Descripción"><textarea className="textarea" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></Field>
          </form>
        </Modal>
      )}
    </>
  );
}
