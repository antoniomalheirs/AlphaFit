// src/features/auth/roles.ts

export type Role = "PROVIDER" | "CLIENT" | "ADMIN";

export function isProvider(role?: Role | null) {
  return role === "PROVIDER";
}

export function isClient(role?: Role | null) {
  return role === "CLIENT";
}

export function isAdmin(role?: Role | null) {
  return role === "ADMIN";
}
