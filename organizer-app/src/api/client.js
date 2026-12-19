import axios from "axios";
import { API_BASE_URL } from "../config";
import { getToken, removeToken } from "../auth/tokenStorage";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// AuthContext registers a callback so a 401 can reset the auth state.
let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Only a 401 on a request that carried a token means the session expired.
    // Login/register failures send no token, so they are left alone.
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      removeToken();
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  },
);

export default api;
