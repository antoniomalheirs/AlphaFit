// src/lib/formatters.ts
export function formatDate(dateIso: string | Date | null | undefined) {
  if (!dateIso) return "-";
  const d = typeof dateIso === 'string' ? new Date(dateIso) : dateIso;
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("pt-BR");
}

export function formatNumber(n: number | null | undefined, digits = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return "-";
  return n.toFixed(digits).replace(".", ",");
}