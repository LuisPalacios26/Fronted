import { Link } from 'react-router-dom';
import {
  BookOpen, ClipboardList, FileQuestion, Award, CalendarCheck, Users, ClipboardCheck, Video,
  GraduationCap, Building2, Layers, School, ArrowRight, CalendarDays,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { cursos as apiCursos, dashboard, vistas } from '../api';
import { Async, StatCard, Empty, Spinner, EstadoBadge } from '../components/ui';
import { CourseCard, AgendaItem } from '../components/CourseCard';
import { fmtNota, fmtFecha, fmtRelativo, rel, toDateStr } from '../utils/format';

function saludo() {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

function Proximos({ dias = 14, max = 6 }) {
  const st = useApi(() => dashboard.agenda({ desde: rel(-1, 0, 0), hasta: rel(dias) }), []);
  return (
    <div className="card">
      <div className="card-header">
        <h3><CalendarDays size={18} /> Próximas actividades</h3>
        <Link to="/agenda" className="small">Ver agenda</Link>
      </div>
      <Async state={st}>
        {(items) => {
          const lista = items.filter((i) => !i.completado).slice(0, max);
          return lista.length ? lista.map((i) => <AgendaItem key={`${i.tipo}-${i.id}`} item={i} />) : <Empty icon={CalendarCheck} titulo="¡Todo al día!" texto="No tienes actividades pendientes en los próximos días." />;
        }}
      </Async>
    </div>
  );
}

function MisCursosGrid() {
  const st = useApi(() => apiCursos.misCursos(), []);
  return (
    <Async state={st}>
      {(lista) => {
        const actuales = lista.filter((c) => c.periodo.es_actual && (!c.mi_matricula || c.mi_matricula.estado === 'ACTIVO'));
        return actuales.length ? (
          <div className="grid grid-cards">{actuales.slice(0, 6).map((c) => <CourseCard key={c.id} curso={c} />)}</div>
        ) : <div className="card"><Empty icon={BookOpen} titulo="Sin cursos en el periodo actual" /></div>;
      }}
    </Async>
  );
}

function DashEstudiante({ usuario }) {
  const st = useApi(() => dashboard.resumen(), []);
  return (
    <>
      <Async state={st}>
        {(r) => (
          <div className="grid grid-4">
            <StatCard icon={BookOpen} label="Cursos activos" valor={r.cursos_activos} to="/cursos" />
            <StatCard icon={ClipboardList} label="Tareas pendientes" valor={r.tareas_pendientes} tone="warning" to="/agenda" />
            <StatCard icon={FileQuestion} label="Evaluaciones abiertas" valor={r.evaluaciones_abiertas} tone="violet" to="/agenda" />
            <StatCard icon={Award} label="Promedio de tareas" valor={fmtNota(r.promedio_general)} hint={r.asistencia_pct != null ? `Asistencia: ${r.asistencia_pct}%` : null} tone="success" to="/calificaciones" />
          </div>
        )}
      </Async>
      <div className="layout-main-side mt">
        <div>
          <div className="section-title" style={{ marginTop: 6 }}><h2>Mis cursos del periodo</h2><Link to="/cursos" className="small">Ver todos <ArrowRight size={13} /></Link></div>
          <MisCursosGrid />
        </div>
        <div style={{ marginTop: 6 }}><Proximos /></div>
      </div>
    </>
  );
}

function DashDocente() {
  const st = useApi(() => dashboard.resumen(), []);
  const pend = useApi(() => vistas.entregasPendientes(), []);
  return (
    <>
      <Async state={st}>
        {(r) => (
          <div className="grid grid-4">
            <StatCard icon={BookOpen} label="Cursos este periodo" valor={r.cursos_activos} to="/cursos" />
            <StatCard icon={Users} label="Estudiantes" valor={r.estudiantes} tone="teal" />
            <StatCard icon={ClipboardCheck} label="Entregas por calificar" valor={r.por_calificar} tone="warning" to="/pendientes" />
            <StatCard icon={Video} label="Clases en los próximos 7 días" valor={r.sesiones_semana} tone="info" to="/agenda" />
          </div>
        )}
      </Async>
      <div className="layout-main-side mt">
        <div>
          <div className="section-title" style={{ marginTop: 6 }}><h2>Mis cursos del periodo</h2><Link to="/cursos" className="small">Ver todos <ArrowRight size={13} /></Link></div>
          <MisCursosGrid />
        </div>
        <div className="stack" style={{ marginTop: 6 }}>
          <Proximos max={5} />
          <div className="card">
            <div className="card-header"><h3><ClipboardCheck size={18} /> Por calificar</h3><Link to="/pendientes" className="small">Ver todo</Link></div>
            <Async state={pend}>
              {(l) => l.length ? l.slice(0, 5).map((e) => (
                <Link key={e.entrega_id} to={`/cursos/${e.curso_id}/tareas/${e.tarea_id}`} className="list-item">
                  <div className="grow">
                    <div className="strong ellipsis">{e.estudiante}</div>
                    <div className="small muted ellipsis">{e.tarea}</div>
                  </div>
                  <div className="text-right"><EstadoBadge estado={e.estado} /><div className="small muted">{fmtRelativo(e.fecha_entrega)}</div></div>
                </Link>
              )) : <Empty icon={ClipboardCheck} titulo="Nada pendiente" texto="Todas las entregas están calificadas." />}
            </Async>
          </div>
        </div>
      </div>
    </>
  );
}

function DashGestion() {
  const st = useApi(() => dashboard.resumen(), []);
  return (
    <Async state={st}>
      {(r) => {
        const maxMat = Math.max(1, ...r.por_facultad.map((f) => f.matriculas));
        const totalMod = Math.max(1, r.por_modalidad.reduce((s, m) => s + m.total, 0));
        return (
          <>
            {r.periodo_actual && (
              <div className="alert alert-info mb">
                <CalendarDays size={18} />
                <span>Periodo vigente: <strong>{r.periodo_actual.nombre}</strong> ({fmtFecha(r.periodo_actual.fecha_inicio)} – {fmtFecha(r.periodo_actual.fecha_fin)})</span>
              </div>
            )}
            <div className="grid grid-4">
              <StatCard icon={GraduationCap} label="Estudiantes activos" valor={r.estudiantes} to="/admin/usuarios" />
              <StatCard icon={Users} label="Docentes" valor={r.docentes} tone="teal" to="/admin/usuarios" />
              <StatCard icon={Layers} label="Cursos del periodo" valor={r.cursos_periodo} tone="violet" to="/admin/cursos" />
              <StatCard icon={ClipboardCheck} label="Matrículas activas" valor={r.matriculas_activas} tone="success" />
            </div>
            <div className="grid grid-2 mt">
              <div className="card">
                <div className="card-header"><h3><Building2 size={18} /> Matrículas por facultad</h3></div>
                <div className="card-body">
                  {r.por_facultad.map((f) => (
                    <div className="hbar" key={f.facultad} title={f.nombre}>
                      <span className="strong">{f.facultad} <span className="muted small">({f.cursos} cursos)</span></span>
                      <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(f.matriculas / maxMat) * 100}%` }} /></div>
                      <span className="text-right strong">{f.matriculas}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card">
                <div className="card-header"><h3><School size={18} /> Cursos por modalidad</h3></div>
                <div className="card-body">
                  {r.por_modalidad.map((m, i) => (
                    <div className="hbar" key={m.modalidad}>
                      <span className="strong">{m.modalidad.charAt(0) + m.modalidad.slice(1).toLowerCase()}</span>
                      <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(m.total / totalMod) * 100}%`, background: ['#0f766e', '#1d63c9', '#7c3aed'][i] }} /></div>
                      <span className="text-right strong">{m.total}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-4 mt">
              <StatCard icon={Building2} label="Facultades" valor={r.facultades} tone="info" to="/admin/academico" />
              <StatCard icon={School} label="Carreras" valor={r.carreras} tone="info" to="/admin/academico" />
              <StatCard icon={BookOpen} label="Asignaturas" valor={r.asignaturas} tone="info" to="/admin/academico" />
              <StatCard icon={ClipboardList} label="Entregas sin calificar" valor={r.entregas_pendientes} tone="warning" to="/pendientes" />
            </div>
          </>
        );
      }}
    </Async>
  );
}

export default function Dashboard() {
  const { usuario } = useAuth();
  if (!usuario) return <Spinner />;
  return (
    <>
      <div className="page-header">
        <div>
          <h1>{saludo()}, {usuario.nombres} 👋</h1>
          <p className="muted">{new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {toDateStr() && 'Semestre 2026-II'}</p>
        </div>
      </div>
      {usuario.rol === 'ESTUDIANTE' && <DashEstudiante usuario={usuario} />}
      {usuario.rol === 'DOCENTE' && <DashDocente />}
      {['ADMIN', 'COORDINADOR'].includes(usuario.rol) && <DashGestion />}
    </>
  );
}
