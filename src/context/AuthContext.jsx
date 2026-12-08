import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(auth.hasSession());

  useEffect(() => {
    if (!auth.hasSession()) return;
    auth.me()
      .then(setUsuario)
      .catch(() => auth.logout())
      .finally(() => setCargando(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const { usuario: u } = await auth.login(email, password);
    setUsuario(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    await auth.logout();
    setUsuario(null);
  }, []);

  const refrescar = useCallback(async () => setUsuario(await auth.me()), []);

  const value = {
    usuario, cargando, login, logout, refrescar,
    rol: usuario?.rol,
    esEstudiante: usuario?.rol === 'ESTUDIANTE',
    esDocente: usuario?.rol === 'DOCENTE',
    esAdmin: usuario?.rol === 'ADMIN',
    esGestor: ['ADMIN', 'COORDINADOR'].includes(usuario?.rol),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
