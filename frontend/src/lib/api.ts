import axios, { type InternalAxiosRequestConfig } from "axios";

const baseURL = import.meta.env.VITE_API_URL ?? "/api/v1";
export const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";
const refreshClient = axios.create({ baseURL, withCredentials: true });

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

let accessToken: string | null = null;
let refreshRequest: Promise<string> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.config || error.response?.status !== 401) {
      return Promise.reject(error);
    }
    const original = error.config as InternalAxiosRequestConfig & { _retried?: boolean };
    if (original._retried || original.url?.includes("/auth/refresh")) {
      return Promise.reject(error);
    }
    original._retried = true;

    try {
      if (!refreshRequest) {
        refreshRequest = refreshClient
          .post<{ access_token: string }>("/auth/refresh")
          .then(({ data }) => {
            if (!data.access_token) throw new Error("Refresh response did not include an access token.");
            accessToken = data.access_token;
            return data.access_token;
          })
          .finally(() => {
            refreshRequest = null;
          });
      }
      const refreshedAccessToken = await refreshRequest;
      original.headers.Authorization = `Bearer ${refreshedAccessToken}`;
      return api(original);
    } catch (refreshError) {
      accessToken = null;
      window.location.assign("/login");
      return Promise.reject(refreshError);
    }
  },
);
