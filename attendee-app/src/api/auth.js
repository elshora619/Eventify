import api from "./client";
import { APP_ROLE } from "../config";

// These only talk to the API. AuthContext decides whether to store the token.
export const register = async (userData) => {
  const response = await api.post("/auth/register", {
    ...userData,
    role: APP_ROLE,
  });
  return response.data;
};

export const login = async (credentials) => {
  const response = await api.post("/auth/login", credentials);
  return response.data;
};

export const getMe = async () => {
  const response = await api.get("/auth/me");
  return response.data.user;
};
