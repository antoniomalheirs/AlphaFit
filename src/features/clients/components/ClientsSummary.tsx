"use client";

import Link from "next/link";
import Image from "next/image";
import { FormEvent, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

import type { ClientWithStats as Client } from "@/features/clients/types";
import { Textarea } from "@/components/ui/textarea"; // <-- NOVO IMPORT
import { createClient } from "@/features/clients/api";
import { useClients } from "@/features/clients/useClients";
import { EmptyState, ErrorState, SkeletonCardGrid } from "@/components/states/AsyncStates";
// Importando o formatador padronizado
import { formatDate } from "@/lib/formatters";
import { useOnlineStatus } from "@/hooks/useOffline";

type QuickClientForm = {
  name: string;
  email: string;
  phone: string;
  notes: string;
};

function getInitials(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(" ");
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function ClientsSummary() {
  const { clients: list, loading, error, refresh } = useClients({ limit: 5 });
  const isOnline = useOnlineStatus();
  const errorMessage =
    error instanceof Error ? error.message : error ? "Erro ao carregar alunos." : null;

  // estado do modal de novo cliente rápido
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [quickForm, setQuickForm] = useState<QuickClientForm>({
    name: "",
    email: "",
    phone: "",
    notes: "",
  });

  function formatProgress(c: Client) {
    const total = c.taskStats?.total ?? 0;
    const done = c.taskStats?.done ?? 0;
    if (total === 0) return "Sem tarefas";
    return `${done}/${total} concluída${total === 1 ? "" : "s"}`;
  }

  function formatSetsProgress(c: Client) {
    const setsTotal = c.taskStats?.setsTotal ?? 0;
    const setsDone = c.taskStats?.setsDone ?? 0;
    if (!setsTotal) return "Sem séries para o dia de hoje";
    return `${setsDone}/${setsTotal} séries ao longo do dia`;
  }

  function progressPercent(c: Client) {
    const total = c.taskStats?.total ?? 0;
    const done = c.taskStats?.done ?? 0;
    if (!total) return 0;
    return Math.round((done / total) * 100);
  }

  function setsPercent(c: Client) {
    const setsTotal = c.taskStats?.setsTotal ?? 0;
    const setsDone = c.taskStats?.setsDone ?? 0;
    if (!setsTotal) return 0;
    return Math.round((setsDone / setsTotal) * 100);
  }

  function riskLabel(c: Client) {
    const total = c.taskStats?.total ?? 0;
    const done = c.taskStats?.done ?? 0;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);

    if (!c.active) return "Risco: aluno inativo";
    if (total === 0) return "Atenção: sem treinos atribuídos";
    if (pct < 30) return "Baixo engajamento";
    if (pct < 70) return "Engajamento moderado";
    return "Bom engajamento";
  }

  function riskChipClass(c: Client) {
    const total = c.taskStats?.total ?? 0;
    const done = c.taskStats?.done ?? 0;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);

    if (!c.active) {
      return "inline-flex w-fit items-center rounded-full border border-red-500/40 bg-red-500/10 px-1.5 py-[2px] text-[9px] font-medium text-red-300";
    }
    if (total === 0 || pct < 30) {
      return "inline-flex w-fit items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 py-[2px] text-[9px] font-medium text-amber-300";
    }
    if (pct < 70) {
      return "inline-flex w-fit items-center rounded-full border border-sky-500/40 bg-sky-500/10 px-1.5 py-[2px] text-[9px] font-medium text-sky-300";
    }
    return "inline-flex w-fit items-center rounded-full border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-[2px] text-[9px] font-medium text-emerald-300";
  }

  const safeList = Array.isArray(list) ? list : [];
  const hasClients = safeList.length > 0;

  const totalClients = safeList.length;
  const activeClients = safeList.filter((c) => c.active).length;
  const inactiveClients = totalClients - activeClients;
  const avgCompletion = hasClients
    ? Math.round(
      safeList.reduce((sum, c) => sum + progressPercent(c), 0) /
      safeList.length
    )
    : 0;

  const topClientId: number | null = hasClients
    ? safeList.reduce((bestId: number | null, client) => {
      const best =
        bestId === null
          ? -1
          : progressPercent(
            safeList.find((c) => c.id === bestId) as Client,
          );
      const current = progressPercent(client);
      if (current > best) return client.id;
      return bestId;
    }, null)
    : null;


  async function handleQuickCreate(e: FormEvent) {
    e.preventDefault();
    if (!quickForm.name.trim()) {
      setFormError("Informe pelo menos o nome do aluno.");
      return;
    }

    setFormError(null);
    setCreatingClient(true);

    try {
      await createClient({
        name: quickForm.name.trim(),
        email: quickForm.email.trim() || undefined,
        phone: quickForm.phone.trim() || undefined,
        notes: quickForm.notes.trim() || undefined,
      });

      await refresh();

      // limpa e fecha o modal
      setQuickForm({
        name: "",
        email: "",
        phone: "",
        notes: "",
      });
      setIsModalOpen(false);
    } catch (err: unknown) {
      console.error(err);
      let msg = "Não foi possível criar o aluno.";
      if (err && typeof err === "object" && "message" in err) {
        msg = String((err as { message?: unknown }).message) || msg;
      }
      setFormError(msg);
    } finally {
      setCreatingClient(false);
    }
  }

  function closeModal() {
    setIsModalOpen(false);
    setFormError(null);
    setQuickForm({
      name: "",
      email: "",
      phone: "",
      notes: "",
    });
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 0.61, 0.36, 1] }}
      className="w-full max-w-[140rem] mx-auto mt-6 rounded-2xl border border-border-subtle bg-surface p-4 text-sm shadow-md sm:p-5 lg:p-6"
    >
      {/* HEADER + MÉTRICAS */}
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-primary/80">
            Seus alunos
          </p>
          <h2 className="text-sm font-semibold text-foreground sm:text-base">
            Visão rápida de alunos e treinos
          </h2>
          <p className="max-w-xl text-xs text-muted-foreground">
            Acompanhe o status dos seus alunos, veja quem está ativo, como
            está a adesão aos treinos e cadastre novos alunos em poucos cliques.
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex items-center gap-2 rounded-2xl border border-border-subtle bg-surface px-3 py-2 text-[11px] shadow-sm">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary-foreground">
              {totalClients}
            </span>
            <div className="flex flex-col">
              <span className="font-medium text-foreground">
                Alunos recentes
              </span>
              <span className="text-[11px] text-muted-foreground">
                Últimos cadastrados com atividade de treino
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              disabled={!isOnline}
              className="inline-flex items-center justify-center rounded-2xl border border-primary/40 bg-primary-soft px-3 py-2 text-[11px] font-semibold text-primary-foreground shadow-sm hover:border-primary hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {!isOnline ? "Offline" : "+ Novo aluno rápido"}
            </button>
            <Link
              href="/clients"
              className="inline-flex items-center justify-center rounded-2xl border border-border-subtle bg-surface px-3 py-2 text-[11px] font-medium text-foreground hover:bg-surface-muted"
            >
              Ver todos os alunos
            </Link>
          </div>
        </div>
      </div>

      {/* MINI DASHBOARD */}
      <div className="anim-kpi-grid mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface px-3 py-2.5 text-xs shadow-sm">
          <p className="text-[11px] text-muted-foreground">Alunos ativos</p>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-lg font-semibold text-foreground">
              {activeClients}
            </span>
            <span className="text-[11px] text-muted-foreground">
              de {totalClients} totais
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-emerald-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Bom nível de engajamento
          </div>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface px-3 py-2.5 text-xs shadow-sm">
          <p className="text-[11px] text-muted-foreground">Inativos</p>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-lg font-semibold text-foreground">
              {inactiveClients}
            </span>
            <span className="text-[11px] text-muted-foreground">
              podem precisar de contato
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-amber-500">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            Oportunidade de retomada
          </div>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface px-3 py-2.5 text-xs shadow-sm">
          <p className="text-[11px] text-muted-foreground">
            Média de conclusão de treinos
          </p>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-lg font-semibold text-foreground">
              {avgCompletion}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/60">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400"
              style={{ width: `${avgCompletion}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface px-3 py-2.5 text-xs shadow-sm">
          <p className="text-[11px] text-muted-foreground">
            Visão geral de séries
          </p>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-lg font-semibold text-foreground">
              {safeList.reduce(
                (sum, c) => sum + (c.taskStats?.setsDone ?? 0),
                0
              )}
            </span>
            <span className="text-[11px] text-muted-foreground">
              séries concluídas (intervalo monitorado)
            </span>
          </div>
        </div>
      </div>

      {/* LISTA DE CLIENTES */}
      {errorMessage ? (
        <ErrorState
          className="mt-2"
          title="Falha ao carregar alunos recentes"
          description={errorMessage}
          onRetry={refresh}
        />
      ) : loading ? (
        <SkeletonCardGrid cards={3} className="mt-2" />
      ) : !hasClients ? (
        <EmptyState
          title="Nenhum aluno cadastrado ainda"
          description='Use "Novo aluno rápido" para adicionar seu primeiro aluno.'
        />
      ) : (
        <div className="anim-list-soft grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {safeList.map((c) => {
            const isTopClient = topClientId !== null && c.id === topClientId;
            const total = c.taskStats?.total ?? 0;
            const done = c.taskStats?.done ?? 0;
            const percent = progressPercent(c);
            const setsPct = setsPercent(c);
            const initials = getInitials(c.name);

            return (
              <div
                key={c.id}
                className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-xs shadow-sm hover:border-primary/60 hover:shadow-md transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-1 min-w-0 items-center gap-2">
                    {c.avatarUrl ? (
                      <Image
                        src={c.avatarUrl}
                        alt={c.name}
                        width={40}
                        height={40}
                        loading="lazy"
                        className="h-10 w-10 flex-shrink-0 rounded-full object-cover border-2 border-primary/60 bg-surface ring-1 ring-black/5"
                      />
                    ) : (
                      <div className="h-10 w-10 flex-shrink-0 rounded-full bg-primary/15 text-[11px] font-semibold text-primary ring-1 ring-black/5 flex items-center justify-center">
                        {initials}
                      </div>
                    )}

                    <div className="min-w-0">
                      <p
                        className="truncate text-[12px] font-semibold text-foreground max-w-full"
                        title={c.name}
                      >
                        {c.name}
                      </p>
                      {c.phone && (
                        <p
                          className="truncate text-[11px] text-muted-foreground"
                          title={c.phone}
                        >
                          {c.phone}
                        </p>
                      )}
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {/* Uso padronizado do formatador */}
                        Aluno desde {formatDate(c.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`badge shrink-0 px-2 py-[3px] text-[9px] ${c.active ? "badge-status-active" : "badge-status-inactive"
                        }`}
                    >
                      {c.active ? "● Ativo" : "● Inativo"}
                    </span>
                    {isTopClient && (
                      <span className="inline-flex w-fit items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 py-[2px] text-[9px] font-medium text-amber-300">
                        Destaque da semana
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-surface-muted/70 px-2.5 py-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-muted-foreground"><span className="text-[10px]">🏋️</span><span>Progresso na semana</span></span>
                    <span>
                      {total === 0
                        ? "Sem tarefas"
                        : `${done}/${total} treinos concl.`}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-muted-foreground">
                      {formatSetsProgress(c)}
                    </span>
                    {c.taskStats?.setsTotal ? (
                      <span className="text-[10px] text-foreground">
                        {setsPct}%
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Barras de progresso */}
                <div className="mt-1.5 space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted/70">
                    <div
                      className="h-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  {c.taskStats?.setsTotal ? (
                    <div className="h-1.5 w-full rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 shadow-[0_0_8px_rgba(34,197,94,0.6)]"
                        style={{ width: `${setsPct}%` }}
                      />
                    </div>
                  ) : null}
                </div>

                <div className="mt-2 flex items-end justify-between text-[11px] text-muted-foreground">
                  <div className="flex flex-col gap-1">
                    <Link
                      href="/clients"
                      className="text-[11px] font-medium text-sky-400 hover:text-sky-300"
                    >
                      Ver detalhes
                    </Link>
                    <span className={riskChipClass(c)}>{riskLabel(c)}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {formatProgress(c)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}


      {/* MODAL: NOVO CLIENTE RÁPIDO */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-3 sm:px-10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeModal}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-4 shadow-lg sm:p-5"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.24, ease: [0.22, 0.61, 0.36, 1] }}
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Novo aluno rápido
                  </h3>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Crie o cadastro básico do aluno e envie um convite de acesso. Depois você pode
                    complementar os dados na tela de Alunos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Fechar
                </button>
              </div>

              {formError && (
                <div className="mb-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] text-red-200">
                  {formError}
                </div>
              )}

              <form
                onSubmit={handleQuickCreate}
                className="space-y-3 text-xs text-foreground"
              >
                <div className="grid gap-2">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Nome do aluno *
                  </label>
                  <input
                    className="rounded-lg border border-border-subtle bg-surface bg-clip-padding px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/70"
                    value={quickForm.name}
                    onChange={(e) =>
                      setQuickForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Ex.: João Silva"
                    autoFocus
                  />
                </div>

                <div className="grid gap-2">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    E-mail de contato (opcional; usado para o convite de acesso)
                  </label>
                  <input
                    type="email"
                    className="rounded-lg border border-border-subtle bg-surface bg-clip-padding px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/70"
                    value={quickForm.email}
                    onChange={(e) =>
                      setQuickForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    placeholder="nome@exemplo.com"
                  />
                </div>

                <div className="grid gap-2">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Telefone (opcional)
                  </label>
                  <input
                    className="rounded-lg border border-border-subtle bg-surface bg-clip-padding px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/70"
                    value={quickForm.phone}
                    onChange={(e) =>
                      setQuickForm((prev) => ({
                        ...prev,
                        phone: e.target.value,
                      }))
                    }
                    placeholder="(00) 00000-0000"
                  />
                </div>

                <div className="grid gap-2">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Observações (opcional)
                  </label>
                  <Textarea
                    className="min-h-[60px] resize-none rounded-lg border border-border-subtle bg-surface bg-clip-padding px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/70"
                    value={quickForm.notes}
                    onChange={(e) =>
                      setQuickForm((prev) => ({
                        ...prev,
                        notes: e.target.value,
                      }))
                    }
                    placeholder="Anotações rápidas sobre histórico, objetivo, restrições etc."
                  />
                </div>

                <div className="mt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-[11px] font-medium text-muted-foreground hover:bg-surface-muted"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creatingClient || !isOnline}
                    className="rounded-lg border border-emerald-500/50 bg-emerald-500/90 px-3 py-2 text-[11px] font-semibold text-emerald-50 shadow-sm hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-emerald-500 dark:hover:bg-emerald-400"
                  >
                    {!isOnline ? "Offline" : creatingClient ? "Salvando..." : "Criar aluno"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
