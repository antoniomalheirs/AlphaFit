import { apiGet, apiPost, apiPut } from "@/lib/apiClient";

export type Me = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  emailVerified: string | null;
  // Gamification fields
  currentStreak?: number;
  longestStreak?: number;
  totalWorkouts?: number;
  lastTrainingDate?: string | null;
  // XP/Level fields
  xp?: number;
  level?: number;
  levelColor?: string;
  levelTitle?: string;
};

/**
 * Busca os dados do usuário autenticado.
 */
export async function getMe(): Promise<Me> {
  return apiGet<Me>("/api/me");
}

/**
 * Atualiza nome e imagem do perfil do usuário autenticado.
 */
export type UpdateMePayload = {
  name?: string;
  image?: string | null;
};

export async function updateMe(payload: UpdateMePayload): Promise<Me> {
  return apiPut<Me>("/api/me", payload);
}

/**
 * Dispara o e-mail de verificação de endereço de e-mail.
 */
export async function sendEmailVerification(): Promise<void> {
  await apiPost<void>("/api/me/email/verify", {});
}

/**
 * Troca a senha do usuário autenticado.
 */
export type ChangePasswordPayload = {
  currentPassword: string;
  newPassword: string;
};

export async function changePassword(payload: ChangePasswordPayload): Promise<void> {
  await apiPost<void>("/api/me/password", payload);
}


export type RegisterPayload = {
  name: string;
  email: string;
  password: string;
};

export async function register(payload: RegisterPayload): Promise<void> {
  // API retorna { userId }, mas aqui não precisamos do valor
  await apiPost<{ userId: string }>("/api/register", payload);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await apiPost<void>("/api/auth/password/forgot", { email });
}

export type ResetPasswordPayload = {
  token: string;
  email: string;
  password: string;
};

export async function resetPassword(payload: ResetPasswordPayload): Promise<void> {
  await apiPost<void>("/api/auth/password/reset", {
    token: payload.token,
    newPassword: payload.password,
  });
}
