import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { vistas } from '../api';
import { Async, PageHeader, EstadoBadge, Empty } from '../components/ui';
import { fmtFechaHora, fmtRelativo } from '../utils/format';

export default function Pendientes() {
  const st = useApi(() => vistas.entregasPendientes(), []);
  const [curso, setCurso] = useState('');
  const cursos = useMemo(() => [...new Map((st.data || []).map((e) => [e.curso_id, `${e.asignatura} (${e.codigo_seccion})`])).entries()], [st.data]);

  return (
    <>
      <PageHeader titulo="Entregas por calificar" subtitulo="Vista vw_entregas_pendientes_calificar — entregas en estado ENTREGADO o TARDÍO" />
      <div className="toolbar">
        <select className="select" value={curso} onChange={(e) => setCurso(e.target.value)}>
          <option value="">Todos los cursos</option>
          {cursos.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
      </div>
      <Async state={st}>
        {(lista) => {
          const filas = lista.filter((e) => !curso || e.curso_id === Number(curso));
          if (!filas.length) return <div className="card"><Empty icon={ClipboardCheck} titulo="¡Todo calificado!" texto="No hay entregas pendientes de revisión." /></div>;
          return (
            <div className="card table-wrap">
              <table className="table">
                <thead><tr><th>Estudiante</th><th>Tarea</th><th>Curso</th><th>Entregado</th><th>Estado</th><th /></tr></thead>
                <tbody>
                  {filas.map((e) => (
                    <tr key={e.entrega_id}>
                      <td><div className="strong">{e.estudiante}</div><div className="small muted">{e.codigo_universitario}</div></td>
                      <td>{e.tarea}</td>
                      <td>{e.asignatura} <span className="muted small">({e.codigo_seccion})</span></td>
                      <td className="nowrap">{fmtFechaHora(e.fecha_entrega)}<div className="small muted">{fmtRelativo(e.fecha_entrega)}</div></td>
                      <td><EstadoBadge estado={e.estado} /></td>
                      <td className="text-right"><Link className="btn btn-sm btn-primary" to={`/cursos/${e.curso_id}/tareas/${e.tarea_id}?entrega=${e.entrega_id}`}>Calificar</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }}
      </Async>
    </>
  );
}
