import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import { loginUser, registerUser, type LoginPayload, type RegisterPayload } from '../api/auth.api';
import { configureApiClient } from '../api/client';
import type { User } from '../types/api';

const TOKEN_STORAGE_KEY = 'stagepass_auth_token';
const USER_STORAGE_KEY = 'stagepass_auth_user';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    const storedToken = readStoredToken();
    const storedUser = readStoredUser();
    return storedToken && storedUser ? storedToken : null;
  });

  const [user, setUser] = useState<User | null>(() => {
    const storedToken = readStoredToken();
    const storedUser = readStoredUser();
    return storedToken && storedUser ? storedUser : null;
  });

  const tokenRef = useRef<string | null>(token);
  tokenRef.current = token;

  const logout = useCallback(() => {
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors in restricted environments.
    }
  }, []);

  // Configure centralized API client token access and automatic 401 session reset.
  configureApiClient({
    getToken: () => tokenRef.current,
    onUnauthorized: logout
  });

  useEffect(() => {
    configureApiClient({
      getToken: () => tokenRef.current,
      onUnauthorized: logout
    });
  }, [logout]);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const result = await loginUser(payload);
    tokenRef.current = result.token;
    setToken(result.token);
    setUser(result.user);
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, result.token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(result.user));
    } catch {
      // Prototype reload persistence fallback.
    }
    return result.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<User> => {
    const result = await registerUser(payload);
    return result.user;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === 'ADMIN',
      login,
      register,
      logout
    }),
    [user, token, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
