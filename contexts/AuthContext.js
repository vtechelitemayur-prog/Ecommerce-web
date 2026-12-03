"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { useCart } from "./CartContext";
import { userHasAdminPermission } from "@/lib/admin-permissions";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { showToast } = useCart();
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const logoutRequestRef = useRef(null);
  const refreshRequestRef = useRef(null);

  // Helper to store access token in memory & update user
  const setAuthData = useCallback((token, userData) => {
    setAccessToken(token);
    setUser(userData);
  }, []);

  const refreshSession = useCallback(() => {
    if (refreshRequestRef.current) {
      return refreshRequestRef.current;
    }

    const performRefresh = async () => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const res = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
        });
        const data = await res.json();

        if (
          res.status === 409 &&
          data.code === "REFRESH_ALREADY_ROTATED" &&
          attempt === 0
        ) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          continue;
        }

        if (!res.ok || !data.success || !data.accessToken || !data.user) {
          return {
            success: false,
            status: res.status,
            error: data.error || "Could not restore the session",
          };
        }

        setAuthData(data.accessToken, data.user);
        return {
          success: true,
          accessToken: data.accessToken,
          user: data.user,
        };
      }

      return { success: false, error: "Could not restore the session" };
    };

    const request = (async () => {
      if (typeof navigator !== "undefined" && navigator.locks?.request) {
        return navigator.locks.request(
          "mayur-poshak-auth-refresh",
          performRefresh,
        );
      }

      return performRefresh();
    })();

    const sharedRequest = request.finally(() => {
      if (refreshRequestRef.current === sharedRequest) {
        refreshRequestRef.current = null;
      }
    });
    refreshRequestRef.current = sharedRequest;
    return sharedRequest;
  }, [setAuthData]);

  // Attempt to restore session on initial load via HttpOnly refresh cookie
  const restoreSession = useCallback(async () => {
    try {
      const result = await refreshSession();
      if (!result.success) {
        setUser(null);
        setAccessToken(null);
        return false;
      }
      return true;
    } catch (err) {
      console.warn("Could not restore session:", err.message);
      setUser(null);
      setAccessToken(null);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [refreshSession]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  /**
   * Login handler with portal-aware role policy check
   */
  const login = useCallback(
    async (email, password, options = { portal: "customer" }) => {
      try {
        const portal = options?.portal || "customer";
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, portal }),
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          const err = new Error(data.error || "Login failed");
          err.status = res.status;
          err.isAdminAccount = data.isAdminAccount;
          err.isCustomerAccount = data.isCustomerAccount;
          throw err;
        }

        setAuthData(data.accessToken, data.user);
        showToast(`Welcome back, ${data.user.name}!`, "success", "Signed In");
        return { success: true, user: data.user };
      } catch (error) {
        return {
          success: false,
          error: error.message,
          status: error.status,
          isAdminAccount: error.isAdminAccount,
          isCustomerAccount: error.isCustomerAccount,
        };
      }
    },
    [setAuthData, showToast],
  );

  /**
   * Register handler
   */
  const register = useCallback(
    async (name, email, password) => {
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || "Registration failed");
        }

        showToast(
          "Account created successfully. You can now sign in.",
          "success",
          "Welcome",
        );
        return { success: true, user: data.user };
      } catch (error) {
        return { success: false, error: error.message };
      }
    },
    [showToast],
  );

  /**
   * Logout handler
   */
  const logout = useCallback(() => {
    if (logoutRequestRef.current) {
      return logoutRequestRef.current;
    }

    setIsLoggingOut(true);
    setUser(null);
    setAccessToken(null);

    const request = (async () => {
      try {
        const res = await fetch("/api/auth/logout", { method: "POST" });
        if (!res.ok) {
          throw new Error(`Logout failed with status ${res.status}`);
        }
      } catch (error) {
        console.error("Logout request failed:", error);
      } finally {
        logoutRequestRef.current = null;
        setIsLoggingOut(false);
        showToast("You have been signed out.", "info", "Signed Out");
      }
    })();

    logoutRequestRef.current = request;
    return request;
  }, [showToast]);

  /**
   * Authenticated Fetch Wrapper
   * Automatically attaches Bearer token, and handles 401 with auto-refresh retry
   */
  const authFetch = useCallback(
    async (url, options = {}) => {
      let currentToken = accessToken;

      const headers = new Headers(options.headers || {});
      if (currentToken) {
        headers.set("Authorization", `Bearer ${currentToken}`);
      }

      let res = await fetch(url, { ...options, headers });

      // If access token expired, attempt one refresh rotation
      if (res.status === 401 && !logoutRequestRef.current) {
        const refreshResult = await refreshSession();
        if (refreshResult.success) {
          currentToken = refreshResult.accessToken;

          // Retry original request with fresh token
          const retryHeaders = new Headers(options.headers || {});
          retryHeaders.set("Authorization", `Bearer ${currentToken}`);
          res = await fetch(url, { ...options, headers: retryHeaders });
        } else {
          // Refresh also failed - user must sign in again
          setUser(null);
          setAccessToken(null);
        }
      }

      return res;
    },
    [accessToken, refreshSession],
  );

  const refreshCurrentUser = useCallback(async () => {
    const response = await authFetch("/api/auth/me");
    const data = await response.json();
    if (!response.ok || !data.success || !data.user) {
      throw new Error(data.error || "Could not refresh account permissions");
    }
    setUser(data.user);
    return data.user;
  }, [authFetch]);

  const hasPermission = useCallback(
    (permission) => userHasAdminPermission(user, permission),
    [user],
  );

  const value = {
    user,
    accessToken,
    isLoading,
    isLoggingOut,
    isAuthenticated: !!user,
    role: user?.role || null,
    isAdmin: user?.role === "admin",
    isSuperAdmin: user?.isSuperAdmin === true,
    hasPermission,
    login,
    register,
    logout,
    restoreSession,
    refreshCurrentUser,
    authFetch,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
