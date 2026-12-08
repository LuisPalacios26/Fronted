import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { CalendarCheck, Save, CheckCheck } from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { asistencias as api, matriculas } from '../../api';
import { Async, Empty, Avatar, EstadoBadge, ProgressBar, Spinner } from '../../components/ui';
import { fmtFecha, toDateStr } from '../../utils/format';

const ESTADOS = ['PRESENTE', 'TARDANZA', 'FALTA', 'JUSTIFICADO'];
const CORTO = { PRESENTE: 'P', TARDANZA: 'T', FALTA: 'F', JUSTIFICADO: 'J' };
const asistio = (e) => ['PRESENTE', 'TARDANZA', 'JUSTIFICADO'].includes(e);

function VistaEstudiante({ curso }) {
  const st = useApi(() => api.porCurso(curso.id), [curso.id]);
  return (
    <Async state={st}>
      {({ registros }) => {
        if (!registros.length) return <div className="card"><Empty icon={CalendarCheck} titulo="Aún no hay asistencias registradas" /></div>;
        const cuenta = Object.fromEntries(ESTADOS.map((e) => [e, registros.filter((r) => r.estado === e).length]));
        const pct = Math.round((registros.filter((r) => asistio(r.estado)).length / registros.length) * 100);
        return (
          <div className="layout-main-side">
            <div className="card">
              <div className="card-header"><h3>Mi registro de asistencia</h3></div>
              <table className="table">
                <thead><tr><th>Fecha</th><th>Estado</th><th>Observación</th></tr></thead>
                <tbody>
                  {[...registros].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((r) => (
                    <tr key={r.id}><td>{fmtFecha(r.fecha)}</td><td><EstadoBadge estado={r.estado} /></td><td className="muted">{r.observacion || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card card-body stack">
              <div>
                <div className="row between"><strong>Asistencia</strong><span className="stat-valor" style={{ fontSize: '1.3rem', color: pct >= 70 ? 'var(--success)' : 'var(--danger)' }}>{pct}%</span></div>
                <ProgressBar valor={pct} tone={pct >= 70 ? 'success' : 'danger'} />
                {pct < 70 && <p className="small mt-sm" style={{ color: 'var(--danger)' }}>Atención: tu asistencia está por debajo del 70% requerido.</p>}
              </div>
              {ESTADOS.map((e) => <div key={e} className="row between"><span className="row"><span className={`asis-dot ${e}`}>{CORTO[e]}</span> {e.charAt(0) + e.slice(1).toLowerCase()}</span><strong>{cuenta[e]}</strong></div>)}
            </div>
          </div>
        );
      }}
    </Async>
  );
}

function VistaDocente({ curso }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const st = useApi(() => api.porCurso(curso.id), [curso.id]);
  const est = useApi(() => matriculas.porCurso(curso.id), [curso.id]);
  const [fecha, setFecha] = useState(toDateStr());
  const [hoja, setHoja] = useState({});

  const alumnos = useMemo(() => (est.data || []).filter((m) => m.estado === 'ACTIVO').map((m) => m.estudiante), [est.data]);

  useEffect(() => {
    if (!st.data) return;
    const previos = st.data.registros.filter((r) => r.fecha === fecha);
    setHoja(Object.fromEntries(alumnos.map((a) => {
      const r = previos.find((x) => x.estudiante_id === a.id);
      return [a.id, { estado: r?.estado || null, observacion: r?.observacion || '' }];
    })));
  }, [fecha, st.data, alumnos]);

  if (!st.data || !est.data) return <Spinner />;
  const yaRegistrada = st.data.fechas.includes(fecha);
  const completos = Object.values(hoja).every((h) => h.estado);

  const guardar = async () => {
    const registros = Object.entries(hoja).filter(([, h]) => h.estado).map(([id, h]) => ({ estudiante_id: Number(id), estado: h.estado, observacion: h.observacion }));
    if (await ejecutar(() => api.registrar(curso.id, fecha, registros), `Asistencia del ${fmtFecha(fecha)} guardada`)) st.reload({ silencioso: true });
  };

  const fechas = st.data.fechas.slice(0, 10).reverse();
  const porAlumno = (id) => st.data.registros.filter((r) => r.estudiante_id === id);

  return (
    <div className="stack">
      <div className="card">
        <div className="card-header">
          <div className="row-wrap">
            <h3>Tomar asistencia</h3>
            <input type="date" className="input" style={{ width: 170 }} value={fecha} max={toDateStr()} onChange={(e) => setFecha(e.target.value)} />
            {yaRegistrada && <span className="badge badge-info">Registrada · puedes editarla</span>}
          </div>
          <div className="row">
            <button className="btn btn-sm" onClick={() => setHoja(Object.fromEntries(Object.entries(hoja).map(([k, h]) => [k, { ...h, estado: 'PRESENTE' }])))}><CheckCheck size={14} /> Todos presentes</button>
            <button className="btn btn-sm btn-primary" onClick={guardar} disabled={enviando || !Object.values(hoja).some((h) => h.estado)}><Save size={14} /> Guardar</button>
          </div>
        </div>
        {alumnos.length === 0 ? <Empty titulo="No hay estudiantes activos" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Estudiante</th><th>Estado</th><th>Observación</th></tr></thead>
              <tbody>
                {alumnos.map((a) => (
                  <tr key={a.id}>
                    <td><div className="cell-user"><Avatar usuario={a} size={30} /><div><span className="strong">{a.nombre_completo}</span><span className="small muted">{a.codigo_universitario}</span></div></div></td>
                    <td>
                      <div className="asis-btns">
                        {ESTADOS.map((e) => (
                          <button key={e} type="button" className={hoja[a.id]?.estado === e ? `on-${e}` : ''} onClick={() => setHoja({ ...hoja, [a.id]: { ...hoja[a.id], estado: e } })}>
                            {e.charAt(0) + e.slice(1).toLowerCase()}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td><input className="input" style={{ padding: '6px 10px' }} placeholder="Opcional" value={hoja[a.id]?.observacion || ''} onChange={(ev) => setHoja({ ...hoja, [a.id]: { ...hoja[a.id], observacion: ev.target.value } })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!completos && alumnos.length > 0 && <p className="small muted pad">Los estudiantes sin estado seleccionado no se registrarán.</p>}
      </div>

      <div className="card">
        <div className="card-header"><h3>Resumen (últimas {fechas.length} sesiones)</h3></div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Estudiante</th>{fechas.map((f) => <th key={f} className="center" style={{ cursor: 'pointer' }} onClick={() => setFecha(f)}>{f.slice(8)}/{f.slice(5, 7)}</th>)}<th className="center">% Asist.</th></tr>
            </thead>
            <tbody>
              {alumnos.map((a) => {
                const regs = porAlumno(a.id);
                const pct = regs.length ? Math.round((regs.filter((r) => asistio(r.estado)).length / regs.length) * 100) : null;
                return (
                  <tr key={a.id}>
                    <td className="nowrap">{a.apellidos}, {a.nombres}</td>
                    {fechas.map((f) => {
                      const r = regs.find((x) => x.fecha === f);
                      return <td key={f} className="center"><span className={`asis-dot ${r?.estado || 'NONE'}`} title={r?.observacion || r?.estado || 'Sin registro'}>{r ? CORTO[r.estado] : '·'}</span></td>;
                    })}
                    <td className="center"><span className={`badge badge-${pct == null ? 'neutral' : pct >= 70 ? 'success' : 'danger'}`}>{pct == null ? '—' : `${pct}%`}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function Asistencia() {
  const { curso } = useOutletContext();
  return curso.puede_gestionar ? <VistaDocente curso={curso} /> : <VistaEstudiante curso={curso} />;
}
