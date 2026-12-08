import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard, BookOpen, CalendarDays, Award, ClipboardCheck, Bell, User, LogOut, Users,
  Building2, Layers, History, Menu, GraduationCap, CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { notificaciones as apiNotif } from '../api';
import { Avatar } from './ui';
import { fmtRelativo } from '../utils/format';

const NAV = {
  ESTUDIANTE: [
    ['/', 'Inicio', LayoutDashboard],
    ['/cursos', 'Mis cursos', BookOpen],
    ['/agenda', 'Agenda', CalendarDays],
    ['/calificaciones', 'Calificaciones', Award],
  ],
  DOCENTE: [
    ['/', 'Inicio', LayoutDashboard],
    ['/cursos', 'Mis cursos', BookOpen],
    ['/pendientes', 'Por calificar', ClipboardCheck],
    ['/agenda', 'Agenda', CalendarDays],
  ],
  COORDINADOR: [
    ['/', 'Panel', LayoutDashboard],
    ['/admin/cursos', 'Cursos', Layers],
    ['/admin/academico', 'Estructura académica', Building2],
    ['/admin/usuarios', 'Usuarios', Users],
    ['/pendientes', 'Entregas pendientes', ClipboardCheck],
  ],
  ADMIN: [
    ['/', 'Panel', LayoutDashboard],
    ['/admin/usuarios', 'Usuarios', Users],
    ['/admin/academico', 'Estructura académica', Building2],
    ['/admin/cursos', 'Cursos', Layers],
    ['/admin/auditoria', 'Auditoría', History],
  ],
};

const ROL_LABEL = { ADMIN: 'Administrador', COORDINADOR: 'Coordinador(a)', DOCENTE: 'Docente', ESTUDIANTE: 'Estudiante' };

function Campana() {
  const [abierto, setAbierto] = useState(false);
  const [lista, setLista] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const ref = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  const cargar = () => apiNotif.listar().then((l) => { setLista(l); setNoLeidas(l.filter((n) => !n.leida).length); }).catch(() => {});

  useEffect(() => { cargar(); }, [location.pathname]);
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setAbierto(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const abrir = async (n) => {
    setAbierto(false);
    if (!n.leida) await apiNotif.marcarLeida(n.id);
    if (n.enlace) navigate(n.enlace);
    cargar();
  };

  return (
    <div className="dropdown" ref={ref}>
      <button className="icon-btn bell" onClick={() => setAbierto((v) => !v)} aria-label="Notificaciones">
        <Bell size={20} />
        {noLeidas > 0 && <span className="bell-dot">{noLeidas > 9 ? '9+' : noLeidas}</span>}
      </button>
      {abierto && (
        <div className="dropdown-menu notif-menu">
          <div className="dropdown-head">
            <strong>Notificaciones</strong>
            {noLeidas > 0 && (
              <button className="link-btn" onClick={async () => { await apiNotif.marcarTodas(); cargar(); }}>
                <CheckCheck size={14} /> Marcar todas
              </button>
            )}
          </div>
          <div className="notif-scroll">
            {lista.length === 0 && <p className="muted pad">No tienes notificaciones.</p>}
            {lista.slice(0, 8).map((n) => (
              <button key={n.id} className={`notif-item ${n.leida ? '' : 'unread'}`} onClick={() => abrir(n)}>
                <span className="notif-title">{n.titulo}</span>
                <span className="notif-msg">{n.mensaje}</span>
                <span className="notif-time">{fmtRelativo(n.created_at)}</span>
              </button>
            ))}
          </div>
          <Link to="/notificaciones" className="dropdown-foot" onClick={() => setAbierto(false)}>Ver todas</Link>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { usuario, logout } = useAuth();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const userRef = useRef(null);

  useEffect(() => { setMenuAbierto(false); setUserMenu(false); }, [location.pathname]);
  useEffect(() => {
    const h = (e) => userRef.current && !userRef.current.contains(e.target) && setUserMenu(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const salir = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className={`app-shell ${menuAbierto ? 'menu-open' : ''}`}>
      <aside className="sidebar">
        <Link to="/" className="brand">
          <span className="brand-logo"><GraduationCap size={22} /></span>
          <span>
            <strong>EduPro</strong>
            <small>Aula Virtual</small>
          </span>
        </Link>
        <nav className="nav">
          {NAV[usuario.rol].map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className="nav-link">
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="nav-sep" />
        <nav className="nav">
          <NavLink to="/notificaciones" className="nav-link"><Bell size={18} /> Notificaciones</NavLink>
          <NavLink to="/perfil" className="nav-link"><User size={18} /> Mi perfil</NavLink>
        </nav>
        <div className="sidebar-foot">
          <span className="muted small">Periodo 2026-II</span>
        </div>
      </aside>
      <div className="backdrop-mobile" onClick={() => setMenuAbierto(false)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn hamburger" onClick={() => setMenuAbierto(true)} aria-label="Abrir menú"><Menu size={20} /></button>
          <div className="topbar-spacer" />
          <Campana />
          <div className="dropdown" ref={userRef}>
            <button className="user-chip" onClick={() => setUserMenu((v) => !v)}>
              <Avatar usuario={usuario} size={34} />
              <span className="user-chip-text">
                <strong>{usuario.nombres} {usuario.apellidos.split(' ')[0]}</strong>
                <small>{ROL_LABEL[usuario.rol]}</small>
              </span>
            </button>
            {userMenu && (
              <div className="dropdown-menu user-menu">
                <div className="dropdown-head column">
                  <strong>{usuario.nombre_completo}</strong>
                  <span className="muted small">{usuario.email}</span>
                </div>
                <Link to="/perfil" className="menu-item"><User size={16} /> Mi perfil</Link>
                <button className="menu-item danger" onClick={salir}><LogOut size={16} /> Cerrar sesión</button>
              </div>
            )}
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
