import { useState } from 'react';
import { NavLink, Outlet, useParams, Link } from 'react-router-dom';
import {
  BookOpen, Megaphone, ClipboardList, FileQuestion, MessagesSquare, Video, CalendarCheck, Users, Award,
  User, CalendarDays, MonitorSmartphone, FileText, Settings, KeyRound,
} from 'lucide-react';
import { useApi, useAccion } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { cursos as apiCursos } from '../../api';
import { Async, Modal, Field, Toggle } from '../../components/ui';
import { gradientePorId, fmtFecha } from '../../utils/format';

function EditarCurso({ curso, onClose, onOk }) {
  const toast = useToast();
  const [ejecutar, enviando] = useAccion(toast);
  const [f, setF] = useState({
    modalidad: curso.modalidad, cupo_maximo: curso.cupo_maximo, codigo_acceso: curso.codigo_acceso || '',
    silabo_url: curso.silabo_url || '', imagen_portada: curso.imagen_portada || '', activo: curso.activo,
  });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const guardar = async (e) => {
    e.preventDefault();
    if (await ejecutar(() => apiCursos.actualizar(curso.id, { ...f, codigo_acceso: f.codigo_acceso || null, silabo_url: f.silabo_url || null, imagen_portada: f.imagen_portada || null }), 'Curso actualizado')) onOk();
  };
  return (
    <Modal titulo="Configuración del curso" onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-curso" disabled={enviando}>Guardar</button></>}>
      <form id="f-curso" className="form" onSubmit={guardar}>
        <div className="form-grid">
          <Field label="Modalidad">
            <select className="select" value={f.modalidad} onChange={set('modalidad')}>
              <option>PRESENCIAL</option><option>VIRTUAL</option><option>HIBRIDO</option>
            </select>
          </Field>
          <Field label="Cupo máximo"><input className="input" type="number" min="1" value={f.cupo_maximo} onChange={set('cupo_maximo')} /></Field>
          <Field label="Código de acceso" hint="Los estudiantes lo usan para unirse"><input className="input" value={f.codigo_acceso} onChange={set('codigo_acceso')} maxLength={30} /></Field>
          <Field label="URL del sílabo"><input className="input" value={f.silabo_url} onChange={set('silabo_url')} /></Field>
          <div className="full"><Field label="Imagen de portada (URL)" hint="Opcional; si está vacío se usa un degradado."><input className="input" value={f.imagen_portada} onChange={set('imagen_portada')} /></Field></div>
        </div>
        <Toggle checked={f.activo} onChange={set('activo')} label="Curso activo" />
      </form>
    </Modal>
  );
}

export default function CursoLayout() {
  const { cursoId } = useParams();
  const st = useApi(() => apiCursos.obtener(cursoId), [cursoId]);
  const [editar, setEditar] = useState(false);

  return (
    <Async state={st} label="Cargando aula virtual…">
      {(curso) => {
        const g = curso.puede_gestionar;
        const tabs = [
          ['contenido', 'Contenido', BookOpen],
          ['anuncios', 'Anuncios', Megaphone],
          ['tareas', 'Tareas', ClipboardList],
          ['evaluaciones', 'Evaluaciones', FileQuestion],
          ['foros', 'Foros', MessagesSquare],
          ['sesiones', 'Clases en vivo', Video],
          ['asistencia', 'Asistencia', CalendarCheck],
          ['participantes', 'Participantes', Users],
          ['notas', g ? 'Libro de notas' : 'Mis notas', Award],
        ];
        const fondo = curso.imagen_portada
          ? `linear-gradient(90deg, rgba(20,24,60,.85), rgba(20,24,60,.35)), url(${curso.imagen_portada}) center/cover`
          : gradientePorId(curso.id);
        return (
          <>
            <div className="course-hero" style={{ background: fondo }}>
              <nav className="breadcrumbs" style={{ position: 'relative', zIndex: 1 }}>
                <Link to="/cursos">Cursos</Link><span className="sep">/</span>{curso.asignatura.codigo}
              </nav>
              <div className="row between" style={{ alignItems: 'flex-start', position: 'relative', zIndex: 1 }}>
                <div>
                  <h1>{curso.asignatura.nombre}</h1>
                  <div className="row-wrap mt-sm">
                    <span className="hero-badge">Sección {curso.codigo_seccion}</span>
                    <span className="hero-badge">{curso.periodo.codigo}</span>
                    <span className="hero-badge">{curso.modalidad}</span>
                    {!curso.activo && <span className="hero-badge">Inactivo</span>}
                  </div>
                </div>
                {g && (
                  <div className="row-wrap">
                    {curso.codigo_acceso && <span className="hero-badge" title="Código de acceso"><KeyRound size={12} /> {curso.codigo_acceso}</span>}
                    <button className="btn btn-sm" onClick={() => setEditar(true)}><Settings size={15} /> Configurar</button>
                  </div>
                )}
              </div>
              <div className="hero-meta">
                <span><User size={15} /> {curso.docente.nombre_completo}</span>
                <span><Users size={15} /> {curso.estudiantes_matriculados} / {curso.cupo_maximo} estudiantes</span>
                <span><MonitorSmartphone size={15} /> {curso.asignatura.creditos} créditos · {curso.asignatura.horas_teoria}h T / {curso.asignatura.horas_practica}h P</span>
                <span><CalendarDays size={15} /> {fmtFecha(curso.periodo.fecha_inicio)} – {fmtFecha(curso.periodo.fecha_fin)}</span>
                {curso.silabo_url && <a href={curso.silabo_url} target="_blank" rel="noreferrer" style={{ color: '#fff' }}><FileText size={15} /> Sílabo</a>}
              </div>
            </div>

            <div className="tabs">
              {tabs.map(([to, label, Icon]) => (
                <NavLink key={to} to={to} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`} style={{ textDecoration: 'none' }}>
                  <Icon size={15} /> {label}
                </NavLink>
              ))}
            </div>

            <Outlet context={{ curso, recargarCurso: () => st.reload({ silencioso: true }) }} />
            {editar && <EditarCurso curso={curso} onClose={() => setEditar(false)} onOk={() => { setEditar(false); st.reload({ silencioso: true }); }} />}
          </>
        );
      }}
    </Async>
  );
}
