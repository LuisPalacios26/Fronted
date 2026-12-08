import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { UserPlus, Search, Users, Mail } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { matriculas as api } from '../../api';
import { Async, Empty, Avatar, EstadoBadge, Modal, Badge, ProgressBar } from '../../components/ui';
import { fmtFecha } from '../../utils/format';

function AgregarModal({ curso, onClose, onOk }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => api.disponibles(curso.id), [curso.id]);
  const [q, setQ] = useState('');
  return (
    <Modal titulo="Matricular estudiante" onClose={onClose} ancho={520}>
      <div className="input-icon mb"><Search size={16} /><input className="input" placeholder="Buscar estudiante…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus /></div>
      <Async state={st}>
        {(lista) => {
          const f = lista.filter((u) => `${u.nombre_completo} ${u.codigo_universitario} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
          if (!f.length) return <Empty titulo="No hay estudiantes disponibles" />;
          return f.map((u) => (
            <div key={u.id} className="list-item" style={{ padding: '10px 4px' }}>
              <Avatar usuario={u} size={32} />
              <div className="grow"><div className="strong">{u.nombre_completo}</div><div className="small muted">{u.codigo_universitario} · {u.email}</div></div>
              <button className="btn btn-sm btn-primary" disabled={enviando} onClick={async () => { if (await ejecutar(() => api.matricular(curso.id, u.id), `${u.nombres} fue matriculado`)) onOk(); }}>Matricular</button>
            </div>
          ));
        }}
      </Async>
    </Modal>
  );
}

export default function Participantes() {
  const { curso, recargarCurso } = useOutletContext();
  const toast = useToast();
  const [ejecutar] = useAccion(toast);
  const st = useApi(() => api.porCurso(curso.id), [curso.id]);
  const [agregar, setAgregar] = useState(false);
  const [q, setQ] = useState('');
  const g = curso.puede_gestionar;
  const recargar = () => { st.reload({ silencioso: true }); recargarCurso(); };

  const cambiar = async (m, data, msg) => { if (await ejecutar(() => api.actualizar(m.id, data), msg)) recargar(); };

  return (
    <>
      <div className="toolbar">
        <div className="input-icon"><Search size={16} /><input className="input" placeholder="Buscar participante…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <span className="grow" />
        {g && <button className="btn btn-primary" onClick={() => setAgregar(true)}><UserPlus size={16} /> Matricular estudiante</button>}
      </div>
      <div className="card mb">
        <div className="list-item">
          <Avatar usuario={curso.docente} size={40} />
          <div className="grow"><div className="strong">{curso.docente.nombre_completo}</div><div className="small muted">{curso.docente.email}</div></div>
          <Badge tone="indigo">Docente</Badge>
        </div>
      </div>
      <Async state={st}>
        {(lista) => {
          const f = lista.filter((m) => `${m.estudiante.nombre_completo} ${m.estudiante.email}`.toLowerCase().includes(q.toLowerCase()));
          if (!f.length) return <div className="card"><Empty icon={Users} titulo="Sin participantes" /></div>;
          return (
            <div className="card table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Estudiante ({f.length})</th>{g && <th>Código</th>}<th>Estado</th>{g && <><th>Progreso</th><th>Matrícula</th><th className="center">Nota final</th></>}</tr>
                </thead>
                <tbody>
                  {f.map((m) => (
                    <tr key={m.id}>
                      <td><div className="cell-user"><Avatar usuario={m.estudiante} size={32} /><div><span className="strong">{m.estudiante.nombre_completo}</span><a className="small" href={`mailto:${m.estudiante.email}`}><Mail size={11} /> {m.estudiante.email}</a></div></div></td>
                      {g && <td>{m.estudiante.codigo_universitario}</td>}
                      <td>
                        {g ? (
                          <select className="select" style={{ width: 150, padding: '5px 8px' }} value={m.estado} onChange={(e) => cambiar(m, { estado: e.target.value }, 'Estado de matrícula actualizado')}>
                            {['ACTIVO', 'RETIRADO', 'APROBADO', 'DESAPROBADO'].map((e) => <option key={e}>{e}</option>)}
                          </select>
                        ) : <EstadoBadge estado={m.estado} />}
                      </td>
                      {g && (
                        <>
                          <td style={{ width: 140 }}><div className="small muted">{m.progreso}%</div><ProgressBar valor={m.progreso} alto={6} /></td>
                          <td className="nowrap small">{fmtFecha(m.fecha_matricula)}</td>
                          <td className="center">
                            <input className="input" type="number" min="0" max="20" step="0.01" defaultValue={m.nota_final ?? ''} style={{ width: 80, padding: '5px 8px', textAlign: 'center' }}
                              onBlur={(e) => { const v = e.target.value; if (String(m.nota_final ?? '') !== v) cambiar(m, { nota_final: v }, 'Nota final guardada'); }} />
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }}
      </Async>
      {agregar && <AgregarModal curso={curso} onClose={() => setAgregar(false)} onOk={() => { setAgregar(false); recargar(); }} />}
    </>
  );
}
