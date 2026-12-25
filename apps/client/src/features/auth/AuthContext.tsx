import { createContext, useCallback, useContext, type ReactNode } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest, ApiError } from "../../lib/api.js";

import type {
  AuthUser,
  BusinessMembership,
  LoginInput,
  RegisterInput,
  CurrentUserResponse,
} from "./auth.types.js";

const AUTH_QUERY_KEY = ["auth", "me"] as const;

interface AuthContextValue {
  user: AuthUser | null;
  businesses: BusinessMembership[];
  isLoading: boolean;
  error: string | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

async function getCurrentUser(): Promise<CurrentUserResponse | null> {
  try {
    return await apiRequest<CurrentUserResponse>("/api/auth/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }

    throw error;
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();

  const authQuery = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: getCurrentUser,
    retry: false,
    staleTime: 30_000,
  });

  const refreshUser = useCallback(async () => {
    const result = await getCurrentUser();

    queryClient.setQueryData(AUTH_QUERY_KEY, result);
  }, [queryClient]);

  const login = useCallback(
    async (input: LoginInput) => {
      await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(input),
      });

      await refreshUser();
    },
    [refreshUser],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(input),
      });

      await refreshUser();
    },
    [refreshUser],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest("/api/auth/logout", {
        method: "POST",
      });
    } finally {
      queryClient.clear();
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
    }
  }, [queryClient]);

  const user = authQuery.data?.user ?? null;

  const businesses = authQuery.data?.businesses ?? [];

  const error =
    authQuery.error instanceof Error ? authQuery.error.message : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        businesses,
        isLoading: authQuery.isPending,
        error,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
