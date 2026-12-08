import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, Inbox, AlertTriangle, Loader2 } from 'lucide-react';
import { iniciales, colorPorId } from '../utils/format';

export function Spinner({ label = 'Cargando…', inline = false }) {
  return (
    <div className={inline ? 'spinner-inline' : 'spinner-wrap'}>
      <Loader2 className="spin" size={inline ? 16 : 28} />
      {label && <span>{label}</span>}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="error-box">
      <AlertTriangle size={20} />
      <div>
        <strong>No se pudo cargar la información</strong>
        <p>{error?.message || String(error)}</p>
      </div>
      {onRetry && <button className="btn btn-sm" onClick={() => onRetry()}>Reintentar</button>}
    </div>
  );
}

/** Renderiza estados de carga/error de useApi */
export function Async({ state, children, label }) {
  if (state.loading && !state.data) return <Spinner label={label} />;
  if (state.error) return <ErrorBox error={state.error} onRetry={state.reload} />;
  if (!state.data) return null;
  return children(state.data);
}

export function Empty({ icon: Icon = Inbox, titulo, texto, children }) {
  return (
    <div className="empty">
      <Icon size={36} strokeWidth={1.5} />
      <h4>{titulo}</h4>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  );
}

export function Badge({ tone = 'neutral', children, className = '' }) {
  return <span className={`badge badge-${tone} ${className}`}>{children}</span>;
}

const TONOS = {
  ACTIVO: 'success', APROBADO: 'success', CALIFICADO: 'success', COMPLETADO: 'success', PRESENTE: 'success', ABIERTA: 'success',
  ENTREGADO: 'info', VIRTUAL: 'info', EN_PROGRESO: 'info', PROXIMA: 'info',
  TARDIO: 'warning', TARDANZA: 'warning', HIBRIDO: 'violet', JUSTIFICADO: 'violet', DEVUELTO: 'warning', PENDIENTE: 'warning',
  RETIRADO: 'neutral', CERRADA: 'neutral', PRESENCIAL: 'teal', EXPIRADO: 'neutral',
  DESAPROBADO: 'danger', FALTA: 'danger', VENCIDA: 'danger', 'SIN ENTREGAR': 'danger',
};
const ETIQUETAS = {
  EN_PROGRESO: 'En progreso', HIBRIDO: 'Híbrido', PROXIMA: 'Próxima', TARDIO: 'Tardío',
};
export function EstadoBadge({ estado }) {
  if (!estado) return null;
  const label = ETIQUETAS[estado] || estado.charAt(0) + estado.slice(1).toLowerCase().replace(/_/g, ' ');
  return <Badge tone={TONOS[estado] || 'neutral'}>{label}</Badge>;
}

export function Avatar({ usuario, size = 36 }) {
  if (!usuario) return null;
  const [a, b] = colorPorId(usuario.id);
  if (usuario.avatar_url) {
    return <img className="avatar" src={usuario.avatar_url} alt="" style={{ width: size, height: size }} />;
  }
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, ${a}, ${b})` }} aria-hidden>
      {iniciales(usuario.nombres, usuario.apellidos)}
    </span>
  );
}

export function Modal({ titulo, onClose, children, footer, ancho = 560 }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', h);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: ancho }} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-header">
          <h3>{titulo}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ titulo = 'Confirmar', mensaje, onConfirm, onClose, peligro = true, textoOk = 'Eliminar', enviando }) {
  return (
    <Modal
      titulo={titulo}
      onClose={onClose}
      ancho={440}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancelar</button>
          <button className={`btn ${peligro ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={enviando}>
            {enviando ? 'Procesando…' : textoOk}
          </button>
        </>
      }
    >
      <p className="muted">{mensaje}</p>
    </Modal>
  );
}

export function PageHeader({ titulo, subtitulo, children, migas }) {
  return (
    <div className="page-header">
      <div>
        {migas && (
          <nav className="breadcrumbs">
            {migas.map(([label, to], i) => (
              <span key={i}>
                {to ? <Link to={to}>{label}</Link> : label}
                {i < migas.length - 1 && <span className="sep">/</span>}
              </span>
            ))}
          </nav>
        )}
        <h1>{titulo}</h1>
        {subtitulo && <p className="muted">{subtitulo}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, valor, hint, tone = 'indigo', to }) {
  const inner = (
    <>
      <div className={`stat-icon tone-${tone}`}><Icon size={20} /></div>
      <div>
        <div className="stat-valor">{valor ?? '—'}</div>
        <div className="stat-label">{label}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </>
  );
  return to ? <Link to={to} className="card stat-card hoverable">{inner}</Link> : <div className="card stat-card">{inner}</div>;
}

export function Field({ label, children, hint, required }) {
  return (
    <label className="field">
      <span className="field-label">{label}{required && <em> *</em>}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Tabs({ tabs, activo, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={activo === t.id} className={`tab ${activo === t.id ? 'active' : ''}`} onClick={() => onChange(t.id)}>
          {t.icon && <t.icon size={15} />} {t.label}
          {t.count != null && <span className="tab-count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ valor = 0, tone = 'indigo', alto = 8 }) {
  return (
    <div className="progress" style={{ height: alto }}>
      <div className={`progress-fill tone-bg-${tone}`} style={{ width: `${Math.max(0, Math.min(100, valor))}%` }} />
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track"><span className="toggle-thumb" /></span>
      {label && <span>{label}</span>}
    </label>
  );
}
