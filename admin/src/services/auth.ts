import { api, clearToken, saveToken } from "./api";
import type { AdminProfile } from "../types";

interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  admin: AdminProfile;
}

export async function login(email: string, password: string) {
  const result = await api<LoginResponse>("/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  saveToken(result.accessToken);
  return result.admin;
}

export async function getAdminProfile() {
  return api<AdminProfile>("/admin/auth/me");
}

export function logout() {
  clearToken();
}
