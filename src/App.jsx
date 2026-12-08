import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Cursos from './pages/Cursos';
import Agenda from './pages/Agenda';
import Calificaciones from './pages/Calificaciones';
import Pendientes from './pages/Pendientes';
import Notificaciones from './pages/Notificaciones';
import Perfil from './pages/Perfil';
import CursoLayout from './pages/curso/CursoLayout';
import Contenido from './pages/curso/Contenido';
import Anuncios from './pages/curso/Anuncios';
import Tareas from './pages/curso/Tareas';
import TareaDetalle from './pages/curso/TareaDetalle';
import Evaluaciones from './pages/curso/Evaluaciones';
import EvaluacionDetalle from './pages/curso/EvaluacionDetalle';
import Foros from './pages/curso/Foros';
import ForoDetalle from './pages/curso/ForoDetalle';
import Sesiones from './pages/curso/Sesiones';
import Asistencia from './pages/curso/Asistencia';
import Participantes from './pages/curso/Participantes';
import NotasCurso from './pages/curso/NotasCurso';
import Usuarios from './pages/admin/Usuarios';
import Academico from './pages/admin/Academico';
import CursosAdmin from './pages/admin/CursosAdmin';
import Auditoria from './pages/admin/Auditoria';

function Privada({ children, roles }) {
  const { usuario, cargando } = useAuth();
  const location = useLocation();
  if (cargando) return <Spinner label="Iniciando EduPro…" />;
  if (!usuario) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { usuario, cargando } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={!cargando && usuario ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<Privada><Layout /></Privada>}>
        <Route index element={<Dashboard />} />
        <Route path="cursos" element={<Cursos />} />
        <Route path="cursos/:cursoId" element={<CursoLayout />}>
          <Route index element={<Navigate to="contenido" replace />} />
          <Route path="contenido" element={<Contenido />} />
          <Route path="anuncios" element={<Anuncios />} />
          <Route path="tareas" element={<Tareas />} />
          <Route path="tareas/:tareaId" element={<TareaDetalle />} />
          <Route path="evaluaciones" element={<Evaluaciones />} />
          <Route path="evaluaciones/:evalId" element={<EvaluacionDetalle />} />
          <Route path="foros" element={<Foros />} />
          <Route path="foros/:foroId" element={<ForoDetalle />} />
          <Route path="sesiones" element={<Sesiones />} />
          <Route path="asistencia" element={<Asistencia />} />
          <Route path="participantes" element={<Participantes />} />
          <Route path="notas" element={<NotasCurso />} />
        </Route>
        <Route path="agenda" element={<Agenda />} />
        <Route path="calificaciones" element={<Privada roles={['ESTUDIANTE']}><Calificaciones /></Privada>} />
        <Route path="pendientes" element={<Privada roles={['DOCENTE', 'ADMIN', 'COORDINADOR']}><Pendientes /></Privada>} />
        <Route path="notificaciones" element={<Notificaciones />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="admin/usuarios" element={<Privada roles={['ADMIN', 'COORDINADOR']}><Usuarios /></Privada>} />
        <Route path="admin/academico" element={<Privada roles={['ADMIN', 'COORDINADOR']}><Academico /></Privada>} />
        <Route path="admin/cursos" element={<Privada roles={['ADMIN', 'COORDINADOR']}><CursosAdmin /></Privada>} />
        <Route path="admin/auditoria" element={<Privada roles={['ADMIN']}><Auditoria /></Privada>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
