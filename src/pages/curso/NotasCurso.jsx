import { Link, useOutletContext } from 'react-router-dom';
import { Award, Download } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { vistas, tareas, evaluaciones } from '../../api';
import { Async, Empty, Avatar, EstadoBadge, Spinner } from '../../components/ui';
import { fmtNota, notaColor } from '../../utils/format';

const Celda = ({ v, max = 20 }) => (v == null ? <span className="muted">—</span> : <span className={`badge badge-${notaColor(v, max)}`}>{fmtNota(v)}</span>);

function LibroDocente({ curso }) {
  const st = useApi(() => vistas.libroCalificaciones(curso.id), [curso.id]);

  const exportar = (d) => {
    const cab = ['Codigo', 'Estudiante', ...d.tareas.map((t) => t.titulo), ...d.evaluaciones.map((e) => e.titulo), 'Promedio', 'Nota final', 'Estado'];
    const filas = d.filas.map((f) => [f.estudiante.codigo_universitario, f.estudiante.nombre_completo, ...f.tareas, ...f.evaluaciones, f.promedio, f.matricula.nota_final, f.matricula.estado]);
    const csv = [cab, ...filas].map((r) => r.map((c) => `"${c ?? ''}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `notas_${curso.asignatura.codigo}_${curso.codigo_seccion}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Async state={st}>
      {(d) => d.filas.length === 0 ? <div className="card"><Empty icon={Award} titulo="Sin estudiantes" /></div> : (
        <div className="card">
          <div className="card-header">
            <h3>Libro de calificaciones</h3>
            <button className="btn btn-sm" onClick={() => exportar(d)}><Download size={14} /> Exportar CSV</button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Estudiante</th>
                  {d.tareas.map((t) => <th key={`t${t.id}`} className="center" title={t.titulo}><Link to={`../tareas/${t.id}`} relative="path">T: {t.titulo.slice(0, 18)}{t.titulo.length > 18 ? '…' : ''}</Link></th>)}
                  {d.evaluaciones.map((e) => <th key={`e${e.id}`} className="center" title={e.titulo}><Link to={`../evaluaciones/${e.id}`} relative="path">E: {e.titulo.slice(0, 18)}{e.titulo.length > 18 ? '…' : ''}</Link></th>)}
                  <th className="center">Promedio</th><th className="center">Nota final</th><th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {d.filas.map((f) => (
                  <tr key={f.estudiante.id}>
                    <td className="nowrap"><div className="cell-user"><Avatar usuario={f.estudiante} size={28} /><span>{f.estudiante.apellidos}, {f.estudiante.nombres}</span></div></td>
                    {f.tareas.map((n, i) => <td key={`t${i}`} className="center"><Celda v={n} max={d.tareas[i].puntaje_maximo} /></td>)}
                    {f.evaluaciones.map((n, i) => <td key={`e${i}`} className="center"><Celda v={n} max={d.evaluaciones[i].puntaje_total} /></td>)}
                    <td className="center strong"><Celda v={f.promedio} /></td>
                    <td className="center"><Celda v={f.matricula.nota_final} /></td>
                    <td><EstadoBadge estado={f.matricula.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted pad">La nota final y el estado de matrícula se editan en la pestaña Participantes.</p>
        </div>
      )}
    </Async>
  );
}

function MisNotas({ curso }) {
  const t = useApi(() => tareas.porCurso(curso.id), [curso.id]);
  const e = useApi(() => evaluaciones.porCurso(curso.id), [curso.id]);
  if (!t.data || !e.data) return <Spinner />;
  const notasT = t.data.filter((x) => x.mi_entrega?.calificacion != null).map((x) => Number(x.mi_entrega.calificacion));
  const filasE = e.data.map((ev) => {
    const c = (ev.mis_intentos || []).filter((i) => i.estado !== 'EN_PROGRESO');
    return { ev, mejor: c.length ? Math.max(...c.map((i) => Number(i.puntaje_obtenido))) : null };
  });
  const todas = [...notasT, ...filasE.filter((f) => f.mejor != null).map((f) => f.mejor)];
  const prom = todas.length ? todas.reduce((s, x) => s + x, 0) / todas.length : null;
  return (
    <div className="layout-main-side">
      <div className="stack">
        <div className="card">
          <div className="card-header"><h3>Tareas</h3></div>
          <table className="table">
            <thead><tr><th>Tarea</th><th>Estado</th><th className="center">Nota</th><th>Retroalimentación</th></tr></thead>
            <tbody>
              {t.data.map((x) => (
                <tr key={x.id}>
                  <td><Link to={`../tareas/${x.id}`} relative="path">{x.titulo}</Link></td>
                  <td>{x.mi_entrega ? <EstadoBadge estado={x.mi_entrega.estado} /> : <span className="muted small">Sin entrega</span>}</td>
                  <td className="center"><Celda v={x.mi_entrega?.calificacion} max={x.puntaje_maximo} /></td>
                  <td className="small muted">{x.mi_entrega?.retroalimentacion || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-header"><h3>Evaluaciones</h3></div>
          <table className="table">
            <thead><tr><th>Evaluación</th><th>Tipo</th><th className="center">Mejor puntaje</th></tr></thead>
            <tbody>
              {filasE.map(({ ev, mejor }) => (
                <tr key={ev.id}><td><Link to={`../evaluaciones/${ev.id}`} relative="path">{ev.titulo}</Link></td><td>{ev.tipo}</td><td className="center"><Celda v={mejor} max={ev.puntaje_total} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card card-body" style={{ textAlign: 'center' }}>
        <div className="small muted">Promedio parcial del curso</div>
        <div className="stat-valor" style={{ fontSize: '2.4rem', color: `var(--${notaColor(prom)})` }}>{fmtNota(prom)}</div>
        <div className="small muted">{todas.length} nota(s) registrada(s)</div>
        {curso.mi_matricula?.nota_final != null && <div className="mt"><div className="small muted">Nota final</div><div className="stat-valor">{fmtNota(curso.mi_matricula.nota_final)}</div><EstadoBadge estado={curso.mi_matricula.estado} /></div>}
      </div>
    </div>
  );
}

export default function NotasCurso() {
  const { curso } = useOutletContext();
  return curso.puede_gestionar ? <LibroDocente curso={curso} /> : <MisNotas curso={curso} />;
}
