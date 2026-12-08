import { Link } from 'react-router-dom';
import { Users, User, ClipboardList, FileQuestion, Video } from 'lucide-react';
import { Badge, EstadoBadge, ProgressBar } from './ui';
import { gradientePorId, fmtFechaHora, fmtRelativo, parseTs } from '../utils/format';

export function CourseCard({ curso }) {
  return (
    <Link to={`/cursos/${curso.id}`} className="card course-card hoverable">
      <div className="course-cover" style={{ background: gradientePorId(curso.id) }}>
        <div className="row between">
          <span className="code">{curso.asignatura.codigo} · Sección {curso.codigo_seccion}</span>
          <span className="hero-badge">{curso.periodo.codigo}</span>
        </div>
        <h3>{curso.asignatura.nombre}</h3>
      </div>
      <div className="course-body">
        <div className="course-meta"><User size={15} /> {curso.docente.nombres} {curso.docente.apellidos}</div>
        <div className="row between">
          <div className="course-meta"><Users size={15} /> {curso.estudiantes_matriculados} / {curso.cupo_maximo}</div>
          <div className="row-wrap">
            <EstadoBadge estado={curso.modalidad} />
            {curso.mi_matricula && curso.mi_matricula.estado !== 'ACTIVO' && <EstadoBadge estado={curso.mi_matricula.estado} />}
            {!curso.activo && <Badge>Inactivo</Badge>}
          </div>
        </div>
        {curso.mi_progreso != null && curso.mi_matricula?.estado === 'ACTIVO' && (
          <div>
            <div className="row between small muted"><span>Progreso de materiales</span><strong>{curso.mi_progreso}%</strong></div>
            <ProgressBar valor={curso.mi_progreso} tone={curso.mi_progreso >= 70 ? 'success' : 'indigo'} />
          </div>
        )}
      </div>
    </Link>
  );
}

export const AGENDA_ICON = {
  TAREA: [ClipboardList, 'warning', 'Tarea'],
  EVALUACION: [FileQuestion, 'violet', 'Evaluación'],
  SESION: [Video, 'info', 'Clase en vivo'],
};

export function AgendaItem({ item }) {
  const [Icon, tone, label] = AGENDA_ICON[item.tipo];
  const vencida = item.tipo !== 'SESION' && parseTs(item.fecha) < new Date();
  return (
    <Link to={item.enlace} className="list-item">
      <div className={`list-icon tone-${tone}`}><Icon size={19} /></div>
      <div className="grow">
        <div className="strong ellipsis">{item.titulo}</div>
        <div className="small muted ellipsis">{label} · {item.curso}</div>
      </div>
      <div className="text-right">
        <div className="small strong nowrap">{fmtFechaHora(item.fecha)}</div>
        <div className="small">
          {item.completado ? <Badge tone="success">Completado</Badge> : vencida ? <Badge tone="danger">Vencida</Badge> : <span className="muted">{item.tipo === 'SESION' ? 'Inicia' : 'Vence'} {fmtRelativo(item.fecha)}</span>}
        </div>
      </div>
    </Link>
  );
}
