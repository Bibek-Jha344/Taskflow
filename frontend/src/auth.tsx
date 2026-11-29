import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import axios from "axios";
import { api, setAccessToken, useMocks } from "./lib/api";

export type UserRole = "admin" | "member";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  initials: string;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  authError: string;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (token: string, password: string) => Promise<void>;
  acceptInvite: (token: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

interface ApiAuthResponse {
  access_token: string;
  user: {
    id: number;
    name: string;
    email: string;
    role: UserRole;
  };
}

const demoAdmin: User = {
  id: "usr-1",
  name: "Bibek Jha",
  email: "aarav@taskflow.in",
  role: "admin",
  initials: "BJ",
};

const AuthContext = createContext<AuthContextValue | null>(null);
let sessionRestore: Promise<ApiAuthResponse> | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    if (!useMocks) return null;
    if (window.localStorage.getItem("taskflow-demo-logged-out") === "true") return null;
    const stored = window.localStorage.getItem("taskflow-demo-user");
    if (!stored) return demoAdmin;
    try {
      const savedUser = JSON.parse(stored) as User;
      if ([demoAdmin.email, "olivia@acme.co"].includes(savedUser.email.trim().toLowerCase())) {
        window.localStorage.setItem("taskflow-demo-user", JSON.stringify(demoAdmin));
        return demoAdmin;
      }
      return savedUser;
    } catch {
      window.localStorage.removeItem("taskflow-demo-user");
      return demoAdmin;
    }
  });
  const [isLoading, setIsLoading] = useState(!useMocks);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    if (useMocks) return;
    if (!sessionRestore) {
      sessionRestore = api.post<ApiAuthResponse>("/auth/refresh")
        .then(({ data }) => data)
        .finally(() => { sessionRestore = null; });
    }
    void sessionRestore
      .then((data) => {
        setAccessToken(data.access_token);
        setUser(mapApiUser(data.user));
      })
      .catch((error: unknown) => {
        if (axios.isAxiosError(error) && error.response?.status !== 401) {
          setAuthError("Could not restore your session. Check your connection and sign in again.");
        }
      })
      .finally(() => setIsLoading(false));
  }, []);

  async function login(email: string, password: string) {
    if (!email.trim() || password.length < 8) {
      throw new Error("Enter a valid email and a password of at least 8 characters.");
    }
    if (!useMocks) {
      const { data } = await api.post<ApiAuthResponse>("/auth/login", { email, password });
      setAccessToken(data.access_token);
      setUser(mapApiUser(data.user));
      setAuthError("");
      return;
    }
    const name = email.trim().split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    const nextUser: User = {
      id: email.trim().toLowerCase() === demoAdmin.email ? demoAdmin.id : `usr-${Date.now()}`,
      email: email.trim(),
      name: email.trim().toLowerCase() === demoAdmin.email ? demoAdmin.name : name,
      role: email.trim().toLowerCase() === demoAdmin.email ? "admin" : "member",
      initials: name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
    };
    setUser(nextUser);
    window.localStorage.setItem("taskflow-demo-user", JSON.stringify(nextUser));
    window.localStorage.removeItem("taskflow-demo-logged-out");
  }

  async function signup(name: string, email: string, password: string) {
    if (!name.trim() || !email.trim() || password.length < 8) {
      throw new Error("Complete all fields and choose a password of at least 8 characters.");
    }
    if (!useMocks) {
      const { data } = await api.post<ApiAuthResponse>("/auth/signup", { name, email, password });
      setAccessToken(data.access_token);
      setUser(mapApiUser(data.user));
      setAuthError("");
      return;
    }
    const nextUser: User = {
      id: `usr-${Date.now()}`,
      name: name.trim(),
      email: email.trim(),
      role: "member",
      initials: name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
    };
    setUser(nextUser);
    window.localStorage.setItem("taskflow-demo-user", JSON.stringify(nextUser));
    window.localStorage.removeItem("taskflow-demo-logged-out");
  }

  async function completeCredentialFlow(path: string, token: string, password: string) {
    if (useMocks) throw new Error("Account activation requires the connected API.");
    if (!token || password.length < 8) throw new Error("Use a valid link and a password of at least 8 characters.");
    const { data } = await api.post<ApiAuthResponse>(path, { token, password });
    setAccessToken(data.access_token);
    setUser(mapApiUser(data.user));
    setAuthError("");
  }

  function resetPassword(token: string, password: string) {
    return completeCredentialFlow("/auth/password-reset/confirm", token, password);
  }

  function acceptInvite(token: string, password: string) {
    return completeCredentialFlow("/auth/accept-invite", token, password);
  }

  async function logout() {
    if (!useMocks) {
      await api.post("/auth/logout");
      setAccessToken(null);
      setUser(null);
      return;
    }
    setUser(null);
    window.localStorage.removeItem("taskflow-demo-user");
    window.localStorage.setItem("taskflow-demo-logged-out", "true");
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, authError, login, signup, resetPassword, acceptInvite, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

function mapApiUser(user: ApiAuthResponse["user"]): User {
  return {
    id: String(user.id),
    name: user.name,
    email: user.email,
    role: user.role,
    initials: user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
  };
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
