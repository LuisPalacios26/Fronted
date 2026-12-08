import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Ejecuta una llamada a la API simulada y expone { data, loading, error, reload, setData }.
 * `deps` controla cuándo se vuelve a ejecutar.
 */
export function useApi(fn, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const vivo = useRef(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const reload = useCallback(async ({ silencioso = false } = {}) => {
    if (!silencioso) setLoading(true);
    setError(null);
    try {
      const r = await fnRef.current();
      if (vivo.current) setData(r);
      return r;
    } catch (e) {
      if (vivo.current) setError(e);
    } finally {
      if (vivo.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    vivo.current = true;
    reload();
    return () => { vivo.current = false; };
  }, [reload]);

  return { data, loading, error, reload, setData };
}

/** Envuelve una acción (mutación) con estado de "enviando" y manejo de errores. */
export function useAccion(toast) {
  const [enviando, setEnviando] = useState(false);
  const ejecutar = useCallback(async (fn, mensajeOk) => {
    setEnviando(true);
    try {
      const r = await fn();
      if (mensajeOk) toast.ok(mensajeOk);
      return r ?? true;
    } catch (e) {
      toast.error(e);
      return null;
    } finally {
      setEnviando(false);
    }
  }, [toast]);
  return [ejecutar, enviando];
}
