export type PasswordCheckResult = {
  valid: boolean;
  reasons: string[];
};

const MIN_LENGTH = 8;
const MAX_UTF8_BYTES = 72;

export function validatePasswordStrength(password: string): PasswordCheckResult {
  const reasons: string[] = [];

  if (!password || password.length < MIN_LENGTH) {
    reasons.push(`A senha deve ter pelo menos ${MIN_LENGTH} caracteres.`);
  }

  if (new TextEncoder().encode(password).byteLength > MAX_UTF8_BYTES) {
    reasons.push(`A senha deve ter no máximo ${MAX_UTF8_BYTES} bytes em UTF-8.`);
  }

  if (!/[A-Za-z]/.test(password)) {
    reasons.push("Inclua pelo menos uma letra (a-z ou A-Z).");
  }

  if (!/[0-9]/.test(password)) {
    reasons.push("Inclua pelo menos um número.");
  }

  if (!/[!@#$%^&*()_+\-=[\]{};':\\\"|,.<>/?]/.test(password)) {
    reasons.push("Inclua pelo menos um caractere especial.");
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

export function validatePassword(password: string): {
  ok: boolean;
  message?: string;
  reasons?: string[];
} {
  const { valid, reasons } = validatePasswordStrength(password);

  return {
    ok: valid,
    message: reasons[0] ?? undefined,
    reasons,
  };
}

export const PASSWORD_POLICY_HINT =
  "Mínimo de 8 caracteres, com letra, número e caractere especial; máximo de 72 bytes em UTF-8.";
