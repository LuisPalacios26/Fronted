import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, ClipboardList, FileQuestion, Megaphone, MessagesSquare, Award, Video, Info } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useApi, useAccion } from '../hooks/useApi';
import { notificaciones as api } from '../api';
import { Async, PageHeader, Empty, Tabs } from '../components/ui';
import { fmtRelativo, fmtFechaHora } from '../utils/format';

const ICONOS = {
  TAREA: [ClipboardList, 'warning'], EVALUACION: [FileQuestion, 'violet'], ANUNCIO: [Megaphone, 'info'],
  FORO: [MessagesSquare, 'teal'], CALIFICACION: [Award, 'success'], SESION: [Video, 'info'], SISTEMA: [Info, 'indigo'],
};

export default function Notificaciones() {
  const toast = useToast();
  const navigate = useNavigate();
  const st = useApi(() => api.listar(), []);
  const [filtro, setFiltro] = useState('todas');
  const [ejecutar] = useAccion(toast);

  const abrir = async (n) => {
    if (!n.leida) await api.marcarLeida(n.id);
    if (n.enlace) navigate(n.enlace);
    else st.reload({ silencioso: true });
  };

  return (
    <>
      <PageHeader titulo="Notificaciones" subtitulo="Avisos de tus cursos y del sistema">
        <button className="btn" onClick={async () => { await ejecutar(() => api.marcarTodas(), 'Notificaciones marcadas como leídas'); st.reload({ silencioso: true }); }}>
          <CheckCheck size={16} /> Marcar todas como leídas
        </button>
      </PageHeader>
      <Async state={st}>
        {(lista) => {
          const filas = filtro === 'no' ? lista.filter((n) => !n.leida) : lista;
          return (
            <>
              <Tabs activo={filtro} onChange={setFiltro} tabs={[{ id: 'todas', label: 'Todas', count: lista.length }, { id: 'no', label: 'No leídas', count: lista.filter((n) => !n.leida).length }]} />
              <div className="card">
                {filas.length === 0 && <Empty icon={Bell} titulo="Sin notificaciones" />}
                {filas.map((n) => {
                  const [I, tone] = ICONOS[n.tipo] || ICONOS.SISTEMA;
                  return (
                    <div key={n.id} className="list-item" style={{ background: n.leida ? undefined : 'var(--primary-50)', cursor: 'pointer' }} onClick={() => abrir(n)}>
                      <div className={`list-icon tone-${tone}`}><I size={18} /></div>
                      <div className="grow">
                        <div className={n.leida ? '' : 'strong'}>{n.titulo}</div>
                        <div className="small muted">{n.mensaje}</div>
                      </div>
                      <div className="text-right small muted nowrap" title={fmtFechaHora(n.created_at)}>{fmtRelativo(n.created_at)}</div>
                      <button className="icon-btn danger" aria-label="Eliminar" onClick={async (e) => { e.stopPropagation(); await ejecutar(() => api.eliminar(n.id)); st.reload({ silencioso: true }); }}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          );
        }}
      </Async>
    </>
  );
}
