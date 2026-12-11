// src/app/(public)/page.tsx
import Link from "next/link";
import {
  Activity,
  MessageSquare,
  ArrowRight,
  Sparkles,
  ClipboardList,
} from "lucide-react";

export default function LandingPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      {/* Background decorations */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-60 -top-60 h-[600px] w-[600px] rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute -bottom-40 -right-60 h-[500px] w-[500px] rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute left-1/2 top-1/2 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/3 blur-3xl" />
      </div>

      {/* Content */}
      <div className="relative flex min-h-screen flex-col items-center px-6 py-8 sm:py-10">
        <header className="mb-16 flex w-full max-w-6xl items-center justify-between gap-4">
          <Link href="/" aria-label="AlphaFit, página inicial" className="inline-flex min-h-11 items-center gap-2 rounded-lg font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </span>
            AlphaFit
          </Link>
          <nav aria-label="Acesso à conta" className="flex items-center gap-2">
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              Entrar
            </Link>
          </nav>
        </header>

        {/* Hero Section */}
        <section className="w-full max-w-3xl space-y-8 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-2 text-xs font-semibold text-primary">
            <Sparkles className="h-4 w-4" />
            Plataforma de Personal Trainers
          </div>

          {/* Title */}
          <div className="space-y-4">
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl lg:text-7xl">
              <span className="bg-gradient-to-r from-primary via-primary/80 to-primary bg-clip-text text-transparent">
                AlphaFit
              </span>
            </h1>
            <p className="mx-auto max-w-xl text-lg text-muted-foreground sm:text-xl">
              Organize alunos e treinos, acompanhe a evolução e mantenha a comunicação em um só lugar.
            </p>
          </div>

          {/* CTA Buttons */}
          <div className="flex flex-col gap-4 sm:flex-row sm:justify-center">
            <Link
              href="/register"
              className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-8 py-4 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Começar grátis
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </section>

        {/* Features Grid */}
        <div className="mt-16 grid w-full max-w-5xl gap-4 sm:grid-cols-3">
          <div className="group rounded-2xl border border-border-subtle bg-surface/80 p-6 shadow-sm transition-all hover:border-primary/30 hover:shadow-md hover:-translate-y-1">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <ClipboardList className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-foreground">Treinos Personalizados</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Crie e acompanhe treinos específicos para cada aluno com biblioteca de exercícios.
            </p>
          </div>

          <div className="group rounded-2xl border border-border-subtle bg-surface/80 p-6 shadow-sm transition-all hover:border-primary/30 hover:shadow-md hover:-translate-y-1">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <Activity className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-foreground">Avaliações Físicas</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Registre medidas, acompanhe evolução e visualize gráficos de progresso.
            </p>
          </div>

          <div className="group rounded-2xl border border-border-subtle bg-surface/80 p-6 shadow-sm transition-all hover:border-primary/30 hover:shadow-md hover:-translate-y-1">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-foreground">Feedback Direto</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Converse com seus alunos e acompanhe o feedback sobre os treinos.
            </p>
          </div>
        </div>

        {/* Footer text */}
        <p className="mt-16 text-center text-xs text-muted-foreground/60">
          © {new Date().getFullYear()} AlphaFit.
        </p>
      </div>
    </main>
  );
}
