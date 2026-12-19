import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as authApi from "../api/auth";
import { setUnauthorizedHandler } from "../api/client";
import { APP_ROLE, OTHER_APP_MESSAGE } from "../config";
import { getToken, removeToken, setToken } from "./tokenStorage";
import { AuthContext } from "./context";


const hasRole = (user) => Array.isArray(user?.roles) && user.roles.includes(APP_ROLE);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(getToken() ? "loading" : "guest");

  // Bootstrap: validate the saved token with /auth/me
  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;
    authApi
      .getMe()
      .then((me) => {
        if (cancelled) return;
        if (!hasRole(me)) {
          removeToken();
          setStatus("guest");
          return;
        }
        setUser(me);
        setStatus("authenticated");
      })
      .catch(() => {
        if (cancelled) return;
        removeToken();
        setUser(null);
        setStatus("guest");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Global 401: session expired
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setStatus("guest");
      queryClient.clear();
      toast.error("Session expired. Please log in again.");
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  const finishAuth = useCallback((data) => {
    if (!hasRole(data.user)) {
      // Wrong app: the token is never stored
      throw new Error(OTHER_APP_MESSAGE);
    }
    setToken(data.token);
    setUser(data.user);
    setStatus("authenticated");
    return data.user;
  }, []);

  const login = useCallback(
    async (credentials) => finishAuth(await authApi.login(credentials)),
    [finishAuth],
  );

  const register = useCallback(
    async (userData) => finishAuth(await authApi.register(userData)),
    [finishAuth],
  );

  const logout = useCallback(() => {
    removeToken();
    setUser(null);
    setStatus("guest");
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
