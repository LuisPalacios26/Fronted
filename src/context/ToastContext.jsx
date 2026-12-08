import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const cerrar = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback((tipo, mensaje) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, tipo, mensaje }]);
    setTimeout(() => cerrar(id), 4200);
  }, [cerrar]);

  const api = {
    ok: (m) => push('success', m),
    error: (e) => push('error', typeof e === 'string' ? e : e?.message || 'Ocurrió un error'),
    info: (m) => push('info', m),
  };

  const Icon = { success: CheckCircle2, error: AlertCircle, info: Info };
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => {
          const I = Icon[t.tipo];
          return (
            <div key={t.id} className={`toast toast-${t.tipo}`}>
              <I size={18} />
              <span>{t.mensaje}</span>
              <button className="icon-btn" onClick={() => cerrar(t.id)} aria-label="Cerrar"><X size={14} /></button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
