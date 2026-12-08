import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, Mail, Lock, BookOpen, Video, ClipboardCheck, MessagesSquare, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../api';
import { DEMO_PASSWORD } from '../api/seed';
import { Avatar, Field } from '../components/ui';

const ROL_LABEL = { ADMIN: 'Administrador', COORDINADOR: 'Coordinador', DOCENTE: 'Docente', ESTUDIANTE: 'Estudiante' };

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [demos, setDemos] = useState([]);

  useEffect(() => { auth.demoUsers().then(setDemos).catch(() => {}); }, []);

  const entrar = async (e, mail = email, pw = password) => {
    e?.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await login(mail, pw);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="brand">
          <span className="brand-logo"><GraduationCap size={22} /></span>
          <span><strong>EduPro</strong><small>Aula Virtual Universitaria</small></span>
        </div>
        <div>
          <h1>Tu universidad, en un solo lugar.</h1>
          <p>Accede a tus cursos, materiales, tareas, evaluaciones en línea, foros y clases en vivo desde cualquier dispositivo.</p>
        </div>
        <div className="login-feats">
          <div className="login-feat"><BookOpen size={18} /> Módulos y materiales</div>
          <div className="login-feat"><ClipboardCheck size={18} /> Tareas y exámenes</div>
          <div className="login-feat"><MessagesSquare size={18} /> Foros y anuncios</div>
          <div className="login-feat"><Video size={18} /> Clases en vivo</div>
        </div>
      </section>

      <section className="login-form-wrap">
        <div className="login-card">
          <h2>Iniciar sesión</h2>
          <p className="muted mt-sm">Ingresa con tu correo institucional.</p>

          <form className="form mt" onSubmit={entrar}>
            <Field label="Correo electrónico">
              <div className="input-icon">
                <Mail size={16} />
                <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="usuario@edupro.edu.pe" required />
              </div>
            </Field>
            <Field label="Contraseña">
              <div className="input-icon">
                <Lock size={16} />
                <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
              </div>
            </Field>
            {error && <div className="alert alert-danger">{error}</div>}
            <button className="btn btn-primary btn-lg btn-block" disabled={enviando}>
              <LogIn size={17} /> {enviando ? 'Ingresando…' : 'Ingresar'}
            </button>
          </form>

          <div className="divider">Acceso rápido de demostración</div>
          <div className="demo-users">
            {demos.map((u) => (
              <button key={u.id} type="button" className="demo-user" disabled={enviando} onClick={() => entrar(null, u.email, DEMO_PASSWORD)}>
                <Avatar usuario={u} size={30} />
                <span>
                  <strong className="ellipsis">{u.nombres} {u.apellidos.split(' ')[0]}</strong>
                  <small>{ROL_LABEL[u.rol]}</small>
                </span>
              </button>
            ))}
          </div>
          <p className="muted small mt">
            Datos simulados (sin backend). Contraseña de todos los usuarios demo: <span className="code-pill">{DEMO_PASSWORD}</span>
          </p>
        </div>
      </section>
    </div>
  );
}
