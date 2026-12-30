import { API_BASE_URL } from "@/config/api";

const TOKEN_STORAGE_KEY = "auth_token";
const USER_STORAGE_KEY = "usuario";

export interface StoredRol {
  id_rol: number;
  nombre_rol?: string;
  nombre?: string;
}

export interface StoredUsuario {
  id_usuarios: number;
  documento: string;
  nombre?: string;
  apellido?: string;
  correo_electronico?: string;
  id_estado?: number;
  roles?: StoredRol[];
  es_super_admin?: boolean;
  permisos?: string[];
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser(): StoredUsuario | null {
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUsuario;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, usuario: StoredUsuario): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(usuario));
}

export function updateStoredUserPermisos(
  permisos: string[],
  roles?: StoredRol[],
  esSuperAdmin?: boolean
): void {
  const current = getStoredUser();
  if (!current) return;
  const updated: StoredUsuario = {
    ...current,
    permisos,
    ...(Array.isArray(roles) ? { roles } : {}),
    ...(typeof esSuperAdmin === "boolean" ? { es_super_admin: esSuperAdmin } : {}),
  };
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export function hasValidSession(): boolean {
  return Boolean(getAuthToken() && getStoredUser());
}

export function isSuperAdminUser(usuario?: StoredUsuario | null): boolean {
  if (usuario?.es_super_admin === true) {
    return true;
  }
  const roles = Array.isArray(usuario?.roles) ? usuario.roles : [];
  return roles.some((rol) => {
    const nombre = String(rol?.nombre_rol || rol?.nombre || "").toLowerCase().trim();
    return (
      nombre.includes("super administrador") ||
      nombre.includes("superadministrador") ||
      nombre === "super admin"
    );
  });
}

let interceptorInstalled = false;

/**
 * Envuelve window.fetch una sola vez para adjuntar automáticamente
 * `Authorization: Bearer <token>` a todas las peticiones dirigidas al API
 * y limpiar la sesión si el backend responde 401.
 */
export function installAuthFetchInterceptor(): void {
  if (interceptorInstalled || typeof window === "undefined") {
    return;
  }
  interceptorInstalled = true;

  const originalFetch = window.fetch.bind(window);
  let normalizedApiBase = API_BASE_URL;
  while (normalizedApiBase.endsWith("/")) {
    normalizedApiBase = normalizedApiBase.slice(0, -1);
  }

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    const isApiRequest =
      url.startsWith(`${normalizedApiBase}/`) ||
      url === normalizedApiBase ||
      url.startsWith("/api/");

    const isLoginEndpoint = url.includes("/api/auth/login");

    let response: Response;
    if (isApiRequest && !isLoginEndpoint) {
      const token = getAuthToken();
      if (token) {
        const headers = new Headers(
          init?.headers || (input instanceof Request ? input.headers : undefined)
        );
        if (!headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${token}`);
        }
        response = await originalFetch(input, { ...init, headers });
      } else {
        response = await originalFetch(input, init);
      }
    } else {
      response = await originalFetch(input, init);
    }

    if (isApiRequest && !isLoginEndpoint && response.status === 401) {
      clearAuthSession();
      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }

    return response;
  };
}
