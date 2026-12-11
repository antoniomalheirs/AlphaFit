// src/components/ExercisesSummary.tsx
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { BookOpen, Lock, Globe, User, ArrowUpRight, Dumbbell } from "lucide-react";
import type { Role } from "@/features/auth/roles";

interface ExercisesSummaryProps {
  userId: string;
  role: Role;
}

export default async function ExercisesSummary({
  userId,
  role,
}: ExercisesSummaryProps) {
  if (!userId) return null;

  const visibleWhere =
    role === "ADMIN"
      ? { OR: [{ ownerId: userId }, { isPublic: true }] }
      : { OR: [{ ownerId: userId }, { isPublic: true }] };

  const [ownedCount, publicCount, totalVisible] = await Promise.all([
    prisma.exerciseTemplate.count({
      where: { ownerId: userId },
    }),
    prisma.exerciseTemplate.count({
      where: { isPublic: true },
    }),
    prisma.exerciseTemplate.count({
      where: visibleWhere,
    }),
  ]);

  const totalExercises = totalVisible ?? 0;

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Dumbbell className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Biblioteca de exercícios
            </p>
            <p className="text-xs text-muted-foreground">
              Seus exercícios cadastrados
            </p>
          </div>
        </div>

        <Link
          href="/exercises"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-muted/50 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
        >
          Abrir biblioteca
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
        {/* Total */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <BookOpen className="h-4 w-4" />
            <span className="text-xs">Total</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground">{totalExercises}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">exercícios disponíveis</p>
        </div>

        {/* Access type */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Lock className="h-4 w-4" />
            <span className="text-xs">Acesso</span>
          </div>
          <p className="mt-2 text-lg font-bold text-foreground">
            {role === "ADMIN" ? "Admin" : "Treinador"}
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">nível de permissão</p>
        </div>

        {/* Public */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Globe className="h-4 w-4" />
            <span className="text-xs">Públicos</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-primary">{publicCount}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">globais disponíveis</p>
        </div>

        {/* Private */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <User className="h-4 w-4" />
            <span className="text-xs">Seus</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground">{ownedCount}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">personalizados</p>
        </div>
      </div>

      {/* CTA */}
      <div className="border-t border-border-subtle/60 px-5 py-4">
        <div className="flex items-center justify-between rounded-xl bg-primary/5 px-4 py-3">
          <p className="text-xs text-muted-foreground">
            Gerencie todos os seus exercícios em um só lugar
          </p>
          <Link
            href="/exercises"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Dumbbell className="h-4 w-4" />
            Acessar biblioteca
          </Link>
        </div>
      </div>
    </section>
  );
}
