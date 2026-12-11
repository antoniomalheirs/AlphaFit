import bcrypt from "bcrypt";

const DEFAULT_ROUNDS = 12;

function getRounds() {
  const raw = process.env.BCRYPT_ROUNDS;
  const n = raw ? Number(raw) : NaN;
  if (!Number.isFinite(n) || n < 8 || n > 15) return DEFAULT_ROUNDS;
  return Math.floor(n);
}

export async function hashPassword(password: string): Promise<string> {
  if (!password.trim()) throw new Error("Password cannot be empty");
  if (new TextEncoder().encode(password).byteLength > 72) {
    throw new Error("Password cannot exceed 72 UTF-8 bytes");
  }
  return bcrypt.hash(password, getRounds());
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
