import { Link } from 'react-router-dom';
import { Award, BookOpen, TrendingUp } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { vistas } from '../api';
import { Async, PageHeader, StatCard, EstadoBadge, Empty } from '../components/ui';
import { fmtNota, notaColor } from '../utils/format';

const Nota = ({ v }) => <span className={`badge badge-${notaColor(v)}`} style={{ minWidth: 52, justifyContent: 'center' }}>{fmtNota(v)}</span>;

export default function Calificaciones() {
  const st = useApi(() => vistas.calificacionesEstudiante(), []);
  return (
    <>
      <PageHeader titulo="Mis calificaciones" subtitulo="Resumen por curso (vista vw_calificaciones_estudiante)" />
      <Async state={st}>
        {(filas) => {
          if (!filas.length) return <div className="card"><Empty icon={Award} titulo="Aún no tienes calificaciones" /></div>;
          const cerrados = filas.filter((f) => f.nota_final != null);
          const creditos = cerrados.reduce((s, f) => s + f.creditos, 0);
          const ponderado = creditos ? cerrados.reduce((s, f) => s + f.nota_final * f.creditos, 0) / creditos : null;
          const aprobados = filas.filter((f) => f.estado_matricula === 'APROBADO').reduce((s, f) => s + f.creditos, 0);
          const actuales = filas.filter((f) => f.periodo_actual && f.promedio_tareas != null);
          const promActual = actuales.length ? actuales.reduce((s, f) => s + f.promedio_tareas, 0) / actuales.length : null;
          const periodos = [...new Set(filas.map((f) => f.periodo))];
          return (
            <>
              <div className="grid grid-3 mb">
                <StatCard icon={TrendingUp} label="Promedio de tareas (periodo actual)" valor={fmtNota(promActual)} tone="indigo" />
                <StatCard icon={Award} label="Promedio ponderado acumulado" valor={fmtNota(ponderado)} tone="success" hint="Según notas finales y créditos" />
                <StatCard icon={BookOpen} label="Créditos aprobados" valor={aprobados} tone="teal" />
              </div>
              {periodos.map((p) => (
                <div className="card mb" key={p}>
                  <div className="card-header"><h3>Periodo {p}</h3></div>
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Asignatura</th><th className="center">Créditos</th><th>Estado</th>
                          <th className="center">Prom. tareas</th><th className="center">Prom. evaluaciones</th><th className="center">Nota final</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filas.filter((f) => f.periodo === p).map((f) => (
                          <tr key={f.curso_id}>
                            <td>
                              <Link to={`/cursos/${f.curso_id}`} className="strong">{f.asignatura}</Link>
                              <div className="small muted">{f.codigo_asignatura}</div>
                            </td>
                            <td className="center">{f.creditos}</td>
                            <td><EstadoBadge estado={f.estado_matricula} /></td>
                            <td className="center"><Nota v={f.promedio_tareas} /><div className="small muted">{f.tareas_calificadas} calificada(s)</div></td>
                            <td className="center"><Nota v={f.promedio_evaluaciones} /><div className="small muted">{f.evaluaciones_rendidas} rendida(s)</div></td>
                            <td className="center">{f.nota_final != null ? <Nota v={f.nota_final} /> : <span className="muted small">En curso</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </>
          );
        }}
      </Async>
    </>
  );
}
