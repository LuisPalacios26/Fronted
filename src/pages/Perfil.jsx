import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, KeyRound, RotateCcw, Database } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAccion } from '../hooks/useApi';
import { auth, usuarios, sistema } from '../api';
import { PageHeader, Avatar, Field, Badge, Confirm } from '../components/ui';
import { fmtFechaHora, fmtFecha } from '../utils/format';

export default function Perfil() {
  const { usuario, refrescar, esAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [ejecutar, enviando] = useAccion(toast);
  const [telefono, setTelefono] = useState(usuario.telefono || '');
  const [avatar, setAvatar] = useState(usuario.avatar_url || '');
  const [pw, setPw] = useState({ actual: '', nueva: '', repetir: '' });
  const [reset, setReset] = useState(false);

  const guardar = async (e) => {
    e.preventDefault();
    if (await ejecutar(() => usuarios.actualizar(usuario.id, { telefono, avatar_url: avatar || null }), 'Perfil actualizado')) refrescar();
  };

  const cambiarPw = async (e) => {
    e.preventDefault();
    if (pw.nueva !== pw.repetir) return toast.error('Las contraseñas no coinciden');
    if (await ejecutar(() => auth.cambiarPassword(pw.actual, pw.nueva), 'Contraseña actualizada')) setPw({ actual: '', nueva: '', repetir: '' });
  };

  const reiniciar = async () => {
    await sistema.reiniciar();
    toast.info('Datos de demostración restablecidos');
    navigate('/login');
    window.location.reload();
  };

  return (
    <>
      <PageHeader titulo="Mi perfil" subtitulo="Información de tu cuenta institucional" />
      <div className="layout-main-side">
        <div className="stack">
          <div className="card card-body">
            <div className="row" style={{ gap: 18 }}>
              <Avatar usuario={{ ...usuario, avatar_url: avatar || null }} size={72} />
              <div>
                <h2>{usuario.nombre_completo}</h2>
                <div className="row-wrap mt-sm"><Badge tone="indigo">{usuario.rol}</Badge>{usuario.activo ? <Badge tone="success">Activo</Badge> : <Badge tone="danger">Inactivo</Badge>}</div>
              </div>
            </div>
            <dl className="kv mt">
              <dt>Correo</dt><dd>{usuario.email}</dd>
              <dt>Código universitario</dt><dd>{usuario.codigo_universitario || '—'}</dd>
              <dt>DNI</dt><dd>{usuario.dni || '—'}</dd>
              <dt>UUID</dt><dd className="small" style={{ fontFamily: 'monospace' }}>{usuario.uuid}</dd>
              <dt>Último acceso</dt><dd>{fmtFechaHora(usuario.ultimo_acceso)}</dd>
              <dt>Miembro desde</dt><dd>{fmtFecha(usuario.created_at)}</dd>
            </dl>
          </div>

          <form className="card" onSubmit={guardar}>
            <div className="card-header"><h3>Datos de contacto</h3></div>
            <div className="card-body form">
              <div className="form-grid">
                <Field label="Teléfono"><input className="input" value={telefono} onChange={(e) => setTelefono(e.target.value)} /></Field>
                <Field label="URL de foto de perfil" hint="Opcional. Deja vacío para usar tus iniciales."><input className="input" value={avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="https://…" /></Field>
              </div>
              <div><button className="btn btn-primary" disabled={enviando}><Save size={16} /> Guardar cambios</button></div>
            </div>
          </form>
        </div>

        <div className="stack">
          <form className="card" onSubmit={cambiarPw}>
            <div className="card-header"><h3><KeyRound size={18} /> Cambiar contraseña</h3></div>
            <div className="card-body form">
              <Field label="Contraseña actual"><input className="input" type="password" value={pw.actual} onChange={(e) => setPw({ ...pw, actual: e.target.value })} required /></Field>
              <Field label="Nueva contraseña" hint="Mínimo 6 caracteres"><input className="input" type="password" value={pw.nueva} onChange={(e) => setPw({ ...pw, nueva: e.target.value })} required /></Field>
              <Field label="Repetir contraseña"><input className="input" type="password" value={pw.repetir} onChange={(e) => setPw({ ...pw, repetir: e.target.value })} required /></Field>
              <button className="btn" disabled={enviando}>Actualizar contraseña</button>
            </div>
          </form>
          <div className="card card-body">
            <h3 className="row"><Database size={18} /> Datos de demostración</h3>
            <p className="muted small mt-sm">La aplicación usa una API simulada que guarda los cambios en el almacenamiento local del navegador. Puedes restablecer los datos iniciales en cualquier momento.</p>
            <button className="btn mt" onClick={() => setReset(true)}><RotateCcw size={16} /> Restablecer datos</button>
            {esAdmin && <p className="muted small mt-sm">Como administrador también puedes revisar la auditoría de cambios.</p>}
          </div>
        </div>
      </div>
      {reset && <Confirm titulo="Restablecer datos" mensaje="Se perderán todos los cambios realizados y se cerrará tu sesión. ¿Continuar?" textoOk="Restablecer" onConfirm={reiniciar} onClose={() => setReset(false)} />}
    </>
  );
}
