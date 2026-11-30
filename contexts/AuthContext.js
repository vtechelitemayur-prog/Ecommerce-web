"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { useCart } from "./CartContext";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { showToast } = useCart();
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Helper to store access token in memory & update user
  const setAuthData = useCallback((token, userData) => {
    setAccessToken(token);
    setUser(userData);
  }, []);

  // Attempt to restore session on initial load via HttpOnly refresh cookie
  const restoreSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (res.ok) {
        const data = await res.json();
        setAuthData(data.accessToken, data.user);

        if (data.success && data.accessToken) {
          setAuthData(data.accessToken, data.user);
        }
      } else {
        // No active session or expired
        setUser(null);
        setAccessToken(null);
      }
    } catch (err) {
      console.warn("Could not restore session:", err.message);
    } finally {
      setIsLoading(false);
    }
  }, [setAuthData]);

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
  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });
    } catch (e) {
      console.error("Logout network error:", e);
    } finally {
      setUser(null);
      setAccessToken(null);
      showToast("You have been signed out.", "info", "Signed Out");
    }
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
      if (res.status === 401) {
        const refreshRes = await fetch("/api/auth/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        });

        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          if (refreshData.success && refreshData.accessToken) {
            currentToken = refreshData.accessToken;
            setAuthData(refreshData.accessToken, refreshData.user);

            // Retry original request with fresh token
            const retryHeaders = new Headers(options.headers || {});
            retryHeaders.set("Authorization", `Bearer ${currentToken}`);
            res = await fetch(url, { ...options, headers: retryHeaders });
          }
        } else {
          // Refresh also failed - user must sign in again
          setUser(null);
          setAccessToken(null);
        }
      }

      return res;
    },
    [accessToken, setAuthData],
  );

  const value = {
    user,
    accessToken,
    isLoading,
    isAuthenticated: !!user,
    role: user?.role || null,
    isAdmin: user?.role === "admin",
    login,
    register,
    logout,
    restoreSession,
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
