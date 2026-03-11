"use client";

import { useEffect, useMemo, useState } from "react";
import { io, Socket } from "socket.io-client";

type CommandResult = { commandId: string; status: string; message?: string };
type AuthResponse = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string; role: "STREAMER" | "OPERATOR" | "ADMIN" };
};
type StreamerProfile = { id: string; displayName: string; platform: string; agentBindingToken?: string };
type RemoteSession = { id: string; status: string; operator?: { id: string; name: string; email: string } };
type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: "STREAMER" | "OPERATOR" | "ADMIN";
  createdAt: string;
  lastLoginAt?: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export default function HomePage() {
  const [results, setResults] = useState<CommandResult[]>([]);
  const [connected, setConnected] = useState(false);
  const [token, setToken] = useState<string>("");
  const [refreshToken, setRefreshToken] = useState<string>("");
  const [streamerId, setStreamerId] = useState<string>("demo-streamer");
  const [email, setEmail] = useState("streamer@example.com");
  const [password, setPassword] = useState("Password123");
  const [name, setName] = useState("Demo User");
  const [role, setRole] = useState<"STREAMER" | "OPERATOR">("OPERATOR");
  const [userRole, setUserRole] = useState<string>("");
  const [myProfile, setMyProfile] = useState<StreamerProfile | null>(null);
  const [pendingSessions, setPendingSessions] = useState<RemoteSession[]>([]);
  const [operatorUserId, setOperatorUserId] = useState("");
  const [error, setError] = useState("");
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [googleIdToken, setGoogleIdToken] = useState("");
  const [twitchCode, setTwitchCode] = useState("");
  const [twitchRedirectUri, setTwitchRedirectUri] = useState("http://localhost:3000");
  const [kickCode, setKickCode] = useState("");
  const [kickRedirectUri, setKickRedirectUri] = useState("http://localhost:3000");

  useEffect(() => {
    const saved = window.localStorage.getItem("src_token");
    const savedRefresh = window.localStorage.getItem("src_refresh");
    const savedRole = window.localStorage.getItem("src_role");
    if (saved) {
      setToken(saved);
    }

    if (savedRefresh) {
      setRefreshToken(savedRefresh);
    }

    if (savedRole) {
      setUserRole(savedRole);
    }
  }, []);

  const authHeader = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const socket = useMemo<Socket | null>(
    () =>
      token
        ? io(`${process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:4000"}/realtime`, {
            transports: ["websocket"],
            auth: {
              token
            }
          })
        : null,
    [token]
  );

  useEffect(() => {
    if (!token) {
      return;
    }

    if (!socket) {
      return;
    }

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("command:result", (payload: CommandResult) => {
      setResults((prev) => [payload, ...prev].slice(0, 20));
    });

    socket.emit("session:join", { streamerId });

    return () => {
      socket.disconnect();
    };
  }, [socket, streamerId, token]);

  const callApi = async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {})
      }
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(payload?.message ?? `API error ${response.status}`);
    }

    return (await response.json()) as T;
  };

  const register = async () => {
    setError("");
    try {
      const result = await callApi<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          password,
          role
        })
      });
      setToken(result.accessToken);
      setRefreshToken(result.refreshToken);
      setUserRole(result.user.role);
      window.localStorage.setItem("src_token", result.accessToken);
      window.localStorage.setItem("src_refresh", result.refreshToken);
      window.localStorage.setItem("src_role", result.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Register failed");
    }
  };

  const login = async () => {
    setError("");
    try {
      const result = await callApi<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      setToken(result.accessToken);
      setRefreshToken(result.refreshToken);
      setUserRole(result.user.role);
      window.localStorage.setItem("src_token", result.accessToken);
      window.localStorage.setItem("src_refresh", result.refreshToken);
      window.localStorage.setItem("src_role", result.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    }
  };

  const oauthGoogle = async () => {
    setError("");
    try {
      const result = await callApi<AuthResponse>("/auth/oauth", {
        method: "POST",
        body: JSON.stringify({ provider: "GOOGLE", idToken: googleIdToken })
      });
      setToken(result.accessToken);
      setRefreshToken(result.refreshToken);
      setUserRole(result.user.role);
      window.localStorage.setItem("src_token", result.accessToken);
      window.localStorage.setItem("src_refresh", result.refreshToken);
      window.localStorage.setItem("src_role", result.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OAuth Google failed");
    }
  };

  const oauthTwitch = async () => {
    setError("");
    try {
      const result = await callApi<AuthResponse>("/auth/oauth", {
        method: "POST",
        body: JSON.stringify({
          provider: "TWITCH",
          code: twitchCode,
          redirectUri: twitchRedirectUri
        })
      });
      setToken(result.accessToken);
      setRefreshToken(result.refreshToken);
      setUserRole(result.user.role);
      window.localStorage.setItem("src_token", result.accessToken);
      window.localStorage.setItem("src_refresh", result.refreshToken);
      window.localStorage.setItem("src_role", result.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OAuth Twitch failed");
    }
  };

  const oauthKick = async () => {
    setError("");
    try {
      const result = await callApi<AuthResponse>("/auth/oauth", {
        method: "POST",
        body: JSON.stringify({
          provider: "KICK",
          code: kickCode,
          redirectUri: kickRedirectUri
        })
      });
      setToken(result.accessToken);
      setRefreshToken(result.refreshToken);
      setUserRole(result.user.role);
      window.localStorage.setItem("src_token", result.accessToken);
      window.localStorage.setItem("src_refresh", result.refreshToken);
      window.localStorage.setItem("src_role", result.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OAuth Kick failed");
    }
  };

  const loadMyProfile = async () => {
    if (!token) return;
    const profile = await callApi<StreamerProfile>("/streamers/my-profile", { headers: authHeader });
    setMyProfile(profile);
    setStreamerId(profile.id);
  };

  const rotateAgentToken = async () => {
    if (!token) return;
    const profile = await callApi<StreamerProfile>("/streamers/my-profile/rotate-agent-token", {
      method: "POST",
      headers: authHeader
    });
    setMyProfile((prev) => (prev ? { ...prev, agentBindingToken: profile.agentBindingToken } : prev));
  };

  const requestSession = async () => {
    await callApi("/sessions/request", {
      method: "POST",
      headers: authHeader,
      body: JSON.stringify({ streamerId })
    });
  };

  const loadPendingSessions = async () => {
    const items = await callApi<RemoteSession[]>(`/sessions/streamer/${streamerId}/pending`, {
      headers: authHeader
    });
    setPendingSessions(items);
  };

  const approveSession = async (sessionId: string) => {
    await callApi(`/sessions/${sessionId}/approve`, {
      method: "POST",
      headers: authHeader
    });
    await loadPendingSessions();
  };

  const grantBasicPermissions = async () => {
    await callApi(`/permissions/${streamerId}/grant`, {
      method: "POST",
      headers: authHeader,
      body: JSON.stringify({
        operatorUserId,
        permissions: {
          "scene.change": true,
          "audio.mute": true,
          "audio.unmute": true,
          "overlay.toggle": true
        }
      })
    });
  };

  const refreshSession = async () => {
    if (!refreshToken) {
      return;
    }

    const result = await callApi<AuthResponse>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken })
    });

    setToken(result.accessToken);
    setRefreshToken(result.refreshToken);
    setUserRole(result.user.role);
    window.localStorage.setItem("src_token", result.accessToken);
    window.localStorage.setItem("src_refresh", result.refreshToken);
    window.localStorage.setItem("src_role", result.user.role);
  };

  const logoutEverywhere = async () => {
    if (refreshToken) {
      await callApi<{ ok: true }>("/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refreshToken })
      });
    }

    setToken("");
    setRefreshToken("");
    setUserRole("");
    window.localStorage.removeItem("src_token");
    window.localStorage.removeItem("src_refresh");
    window.localStorage.removeItem("src_role");
  };

  const loadUsers = async () => {
    const users = await callApi<AdminUser[]>("/users", { headers: authHeader });
    setAdminUsers(users);
  };

  const setUserRoleAdmin = async (userId: string, newRole: "STREAMER" | "OPERATOR" | "ADMIN") => {
    await callApi(`/users/${userId}/role`, {
      method: "POST",
      headers: authHeader,
      body: JSON.stringify({ role: newRole })
    });
    await loadUsers();
  };

  const run = (commandType: string, payload: Record<string, unknown>) => {
    if (!socket) {
      return;
    }

    socket.emit("command:execute", {
      streamerId,
      commandType,
      payload
    });
  };

  return (
    <main className="mx-auto min-h-screen max-w-5xl p-6">
      <div className="rounded-2xl bg-white/90 p-6 shadow-xl backdrop-blur">
        <h1 className="text-2xl font-semibold">Panel de Operador</h1>
        <p className="mt-1 text-sm text-slate-500">Auth: {token ? "logueado" : "no logueado"} {userRole ? `(${userRole})` : ""}</p>
        <p className="mt-2 text-sm text-slate-600">Estado websocket: {connected ? "conectado" : "desconectado"}</p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <input className="rounded border p-2" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre" />
          <select className="rounded border p-2" value={role} onChange={(e) => setRole(e.target.value as "STREAMER" | "OPERATOR")}>
            <option value="OPERATOR">Operator</option>
            <option value="STREAMER">Streamer</option>
          </select>
          <input className="rounded border p-2" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
          <input className="rounded border p-2" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
          <button className="rounded-lg bg-brand-500 px-4 py-2 text-white" onClick={register}>Registrar</button>
          <button className="rounded-lg bg-slate-800 px-4 py-2 text-white" onClick={login}>Login</button>
          <button className="rounded-lg bg-slate-500 px-4 py-2 text-white" onClick={refreshSession}>Refresh token</button>
          <button className="rounded-lg bg-slate-500 px-4 py-2 text-white" onClick={logoutEverywhere}>Logout</button>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <input className="rounded border p-2" value={googleIdToken} onChange={(e) => setGoogleIdToken(e.target.value)} placeholder="Google ID token" />
          <button className="rounded-lg bg-slate-700 px-4 py-2 text-white" onClick={oauthGoogle}>OAuth Google</button>
          <input className="rounded border p-2" value={twitchCode} onChange={(e) => setTwitchCode(e.target.value)} placeholder="Twitch auth code" />
          <input className="rounded border p-2" value={twitchRedirectUri} onChange={(e) => setTwitchRedirectUri(e.target.value)} placeholder="Twitch redirect URI" />
          <button className="rounded-lg bg-slate-700 px-4 py-2 text-white" onClick={oauthTwitch}>OAuth Twitch</button>
          <input className="rounded border p-2" value={kickCode} onChange={(e) => setKickCode(e.target.value)} placeholder="Kick auth code" />
          <input className="rounded border p-2" value={kickRedirectUri} onChange={(e) => setKickRedirectUri(e.target.value)} placeholder="Kick redirect URI" />
          <button className="rounded-lg bg-slate-700 px-4 py-2 text-white" onClick={oauthKick}>OAuth Kick</button>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <input className="rounded border p-2" value={streamerId} onChange={(e) => setStreamerId(e.target.value)} placeholder="Streamer Profile ID" />
          <input className="rounded border p-2" value={operatorUserId} onChange={(e) => setOperatorUserId(e.target.value)} placeholder="Operator User ID" />
          <button className="rounded-lg bg-slate-700 px-4 py-2 text-white" onClick={loadMyProfile}>Cargar mi perfil streamer</button>
          <button className="rounded-lg bg-slate-700 px-4 py-2 text-white" onClick={rotateAgentToken}>Rotar token agente</button>
          <button className="rounded-lg bg-slate-700 px-4 py-2 text-white" onClick={grantBasicPermissions}>Dar permisos basicos</button>
          <button className="rounded-lg bg-slate-700 px-4 py-2 text-white" onClick={requestSession}>Solicitar sesion</button>
          <button className="rounded-lg bg-slate-700 px-4 py-2 text-white" onClick={loadPendingSessions}>Ver solicitudes pendientes</button>
        </div>

        {myProfile ? (
          <p className="mt-2 text-xs text-slate-600">
            Streamer ID: {myProfile.id} | Agent token: {myProfile.agentBindingToken ?? "hidden"}
          </p>
        ) : null}
        {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}

        {pendingSessions.length > 0 ? (
          <div className="mt-4 rounded border bg-slate-50 p-3">
            <h2 className="text-sm font-semibold">Solicitudes pendientes</h2>
            <ul className="mt-2 space-y-2 text-xs">
              {pendingSessions.map((session) => (
                <li key={session.id} className="flex items-center justify-between rounded border bg-white p-2">
                  <span>{session.operator?.name} ({session.operator?.email})</span>
                  <button className="rounded bg-brand-500 px-3 py-1 text-white" onClick={() => approveSession(session.id)}>
                    Aprobar
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {userRole === "ADMIN" ? (
          <div className="mt-4 rounded border bg-slate-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Admin RBAC</h2>
              <button className="rounded bg-slate-700 px-3 py-1 text-white" onClick={loadUsers}>Cargar usuarios</button>
            </div>
            <ul className="space-y-2 text-xs">
              {adminUsers.map((u) => (
                <li key={u.id} className="flex items-center justify-between rounded border bg-white p-2">
                  <span>{u.name} ({u.email}) - {u.role}</span>
                  <div className="flex gap-2">
                    <button className="rounded bg-slate-600 px-2 py-1 text-white" onClick={() => setUserRoleAdmin(u.id, "OPERATOR")}>Operator</button>
                    <button className="rounded bg-slate-600 px-2 py-1 text-white" onClick={() => setUserRoleAdmin(u.id, "STREAMER")}>Streamer</button>
                    <button className="rounded bg-slate-800 px-2 py-1 text-white" onClick={() => setUserRoleAdmin(u.id, "ADMIN")}>Admin</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <button className="rounded-lg bg-brand-500 px-4 py-2 text-white" onClick={() => run("scene.change", { scene: "Starting Soon" })}>
            Cambiar escena
          </button>
          <button className="rounded-lg bg-slate-800 px-4 py-2 text-white" onClick={() => run("audio.mute", { source: "Mic/Aux" })}>
            Mutear mic
          </button>
          <button className="rounded-lg bg-slate-600 px-4 py-2 text-white" onClick={() => run("overlay.toggle", { source: "LowerThird", enabled: true })}>
            Activar overlay
          </button>
        </div>
        <div className="mt-8">
          <h2 className="text-lg font-medium">Resultados</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {results.map((r) => (
              <li key={r.commandId} className="rounded border bg-slate-50 p-2">
                {r.commandId} - {r.status} {r.message ? `- ${r.message}` : ""}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}
