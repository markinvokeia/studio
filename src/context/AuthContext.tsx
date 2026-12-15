'use client';

import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { API_ROUTES } from '@/constants/routes';
import { AuthUser, Sede } from '@/lib/types';
import api, { type ApiRequestError } from '@/services/api';
import { getAuthToken } from '@/services/auth-token';
import { onSessionExpired, rememberReturnTo } from '@/services/session-events';

export type ActiveSede = {
  id: string;
  name: string;
};

interface AuthContextType {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<void>;
  /**
   * Inicia sesión con un token ya emitido, sin email/password. Lo usa el portal
   * del paciente, donde el JWT llega de `/api/auth/patient/verify-code`.
   */
  loginWithToken: (token: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
  activeCashSession: any | null;
  checkActiveSession: () => Promise<void>;
  refreshUser: () => Promise<void>;
  permissionCodes: string[];
  roleNames: string[];
  sedes: Sede[];
  activeSede: ActiveSede | null;
  setActiveSede: (sedeId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const getPermissionCodes = (userData: AuthUser | null): string[] => {
  if (!userData?.roles_and_permissions) return [];
  return userData.roles_and_permissions.flatMap(role =>
    role.permissions.map(p => p.code)
  );
};

const getRoleNames = (userData: AuthUser | null): string[] => {
  if (!userData?.roles_and_permissions) return [];
  return userData.roles_and_permissions.map(r => r.role_name);
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCashSession, setActiveCashSession] = useState<any | null>(null);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [activeSedeId, setActiveSedeId] = useState<string | null>(null);

  // Si el último /auth/me falló porque el backend rechazó el token (no por la red).
  const authRejectedRef = useRef(false);

  const fetchAuthUser = async (): Promise<AuthUser | null> => {
    authRejectedRef.current = false;
    try {
      const data = await api.get(API_ROUTES.AUTH_ME);
      return data as AuthUser;
    } catch (error) {
      console.error('Failed to fetch auth user:', error);
      const apiError = error as ApiRequestError;
      // /auth/me solo pide un token válido: 401/403 = el backend rechazó el token.
      authRejectedRef.current =
        apiError?.isHttpError === true && (apiError.status === 401 || apiError.status === 403);
      return null;
    }
  };

  const clearSession = () => {
    setUser(null);
    setActiveCashSession(null);
    setSedes([]);
    setActiveSedeId(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  };

  // Token vencido o inválido en cualquier llamada (U4): se cierra la sesión sin pedir logout al backend
  // (el token ya no sirve) y PrivateRoute lleva al login. Se recuerda la ruta para volver después.
  useEffect(
    () =>
      onSessionExpired(() => {
        const { pathname, search } = window.location;
        if (!/\/(login|patient-login|reset-password|set-first-password)(\/|$)/.test(pathname)) {
          rememberReturnTo(pathname + search);
        }
        clearSession();
      }),
    [],
  );

  // Memoizados: este provider se vuelve a renderizar con cada consulta de la
  // sesión de caja (p. ej. al volver a la pestaña). Si estos valores fueran
  // objetos nuevos en cada render, cualquier efecto que dependa de ellos se
  // volvería a ejecutar y reiniciaría formularios abiertos (Cobro rápido).
  const permissionCodes = useMemo(() => getPermissionCodes(user), [user]);
  const roleNames = useMemo(() => getRoleNames(user), [user]);

  const activeSedeName = activeSedeId ? sedes.find(s => s.id === activeSedeId)?.name || '' : '';
  const activeSede: ActiveSede | null = useMemo(
    () => (activeSedeId ? { id: activeSedeId, name: activeSedeName } : null),
    [activeSedeId, activeSedeName],
  );

  const loadSedes = async () => {
    try {
      const data = await api.get(API_ROUTES.SEDES, { page: '1', limit: '200' });
      const raw = Array.isArray(data) ? data : (data.sedes || data.data || []);
      setSedes(raw.filter((s: any) => s.is_active !== false).map((s: any) => ({
        id: String(s.id),
        clinic_id: String(s.clinic_id),
        name: s.name || '',
        is_active: s.is_active !== undefined ? s.is_active : true,
      })));
    } catch (error) {
      console.error('Failed to fetch sedes:', error);
      setSedes([]);
    }
  };

  const loadActiveSede = async () => {
    try {
      const data = await api.get(API_ROUTES.USER_ACTIVE_SEDE);
      const row = Array.isArray(data) ? data[0] : data;
      const id = row?.active_sede_id;
      setActiveSedeId(id ? String(id) : null);
    } catch (error) {
      console.error('Failed to fetch active sede:', error);
      setActiveSedeId(null);
    }
  };

  const setActiveSede = async (sedeId: string) => {
    await api.post(API_ROUTES.USER_ACTIVE_SEDE, { sede_id: Number(sedeId) });
    setActiveSedeId(sedeId);
  };

  const checkActiveSession = async () => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      const currentUser = JSON.parse(storedUser);
      const token = localStorage.getItem('token');
      if (currentUser && token) {
        try {
          const data = await api.get(API_ROUTES.CASHIER.SESSIONS_ACTIVE, { user_id: currentUser.id });
          if (data.code === 200) {
            setActiveCashSession(data);
          } else if (data.code === 404) {
            setActiveCashSession(null);
          } else {
            setActiveCashSession(null);
          }
        } catch (error: any) {
          console.error("Failed to check active session:", error);
          setActiveCashSession(null);
        }
      }
    } else {
      setActiveCashSession(null);
    }
  };

  const refreshUser = async () => {
    const authUser = await fetchAuthUser();
    if (authUser) {
      const basicUser = {
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
      };
      setUser(authUser);
      localStorage.setItem('user', JSON.stringify(basicUser));
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('token');
      if (token) {
        const authUser = await fetchAuthUser();
        if (authUser) {
          const basicUser = {
            id: authUser.id,
            name: authUser.name,
            email: authUser.email,
          };
          setUser(authUser);
          localStorage.setItem('user', JSON.stringify(basicUser));
          await loadSedes();
          await loadActiveSede();
        } else if (authRejectedRef.current) {
          // Solo si el backend rechazó el token. Antes se borraba ante cualquier error (también un corte
          // de red o una navegación a mitad del pedido) y la persona quedaba deslogueada sin motivo.
          localStorage.removeItem('token');
        }
      }
      await checkActiveSession();
      setIsLoading(false);
    };

    initAuth();
  }, []);

  useEffect(() => {
    const handleFocus = () => {
      checkActiveSession();
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  const login = async (email: string, password: string) => {
    const data = await api.post(API_ROUTES.LOGIN, { email, password });
    const { user: loggedInUser, token } = data;

    localStorage.setItem('token', token);

    const authUser = await fetchAuthUser();
    if (authUser) {
      const basicUser = {
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
      };
      setUser(authUser);
      localStorage.setItem('user', JSON.stringify(basicUser));
    } else {
      setUser(loggedInUser);
      localStorage.setItem('user', JSON.stringify(loggedInUser));
    }

    await loadSedes();
    await loadActiveSede();
    await checkActiveSession();
  };

  const loginWithToken = async (token: string) => {
    localStorage.setItem('token', token);

    const authUser = await fetchAuthUser();
    if (!authUser) {
      localStorage.removeItem('token');
      throw new Error('No se pudo cargar la sesión del usuario.');
    }

    const basicUser = {
      id: authUser.id,
      name: authUser.name,
      email: authUser.email,
    };
    setUser(authUser);
    localStorage.setItem('user', JSON.stringify(basicUser));

    await checkActiveSession();
  };

  // La sesión local se borra en el acto: antes se esperaba la respuesta del servidor y, mientras tanto
  // (o para siempre, si el pedido no terminaba), el token quedaba en localStorage con la pantalla ya en el
  // login. El aviso al servidor (revocar el token) sale con el token capturado antes de borrarlo.
  const logout = async () => {
    const token = getAuthToken();
    clearSession();
    if (!token) return;
    try {
      await api.post(API_ROUTES.LOGOUT, {}, undefined, undefined, { token, timeoutMs: 15_000 });
    } catch (error) {
      console.error("Logout request failed:", error);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      loginWithToken,
      logout,
      isLoading,
      activeCashSession,
      checkActiveSession,
      refreshUser,
      permissionCodes,
      roleNames,
      sedes,
      activeSede,
      setActiveSede,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
