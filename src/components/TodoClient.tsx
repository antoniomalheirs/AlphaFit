// src/components/TodoClient.tsx
"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTodos } from "@/features/todos/useTodos";
import { useToast } from "@/components/ui/toast";
import { ErrorState, LoadingState } from "@/components/states/AsyncStates";
import { Plus, Trash2, Check, StickyNote, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/hooks/useHapticFeedback";

export default function TodoClient() {
  const { todos, hasData, loading, error, add, toggle, remove, refresh } = useTodos();
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();

  // ✅ Defesa: garante array SEMPRE (evita crash quando API/hook muda shape)
  const safeTodos = useMemo(() => {
    if (Array.isArray(todos)) return todos;

    // fallback extra caso alguém tenha setado { ok, data }
    // Type-safe check for potential wrapped response
    const maybeTodosWithData = todos as { data?: unknown } | null | undefined;
    if (maybeTodosWithData && Array.isArray(maybeTodosWithData.data)) {
      return maybeTodosWithData.data;
    }

    return [];
  }, [todos]);

  async function handleAdd() {
    const trimmed = title.trim();
    if (!trimmed || submitting) return;

    try {
      setSubmitting(true);
      await add(trimmed);
      setTitle("");
      showToast({
        variant: "success",
        description: "Lembrete criado com sucesso.",
      });
    } catch (err) {
      console.error("Erro ao criar TODO pessoal:", err);
      showToast({
        variant: "error",
        description: "Erro ao adicionar lembrete pessoal.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(todoId: number) {
    const todo = safeTodos.find((t) => t.id === todoId);
    if (!todo) return;

    // Haptic feedback - success when completing, light when uncompleting
    if (!todo.done) {
      haptic("success");
    } else {
      haptic("light");
    }

    try {
      await toggle(todo);
      showToast({
        variant: "success",
        description: todo.done
          ? "Lembrete marcado como pendente novamente."
          : "Lembrete concluído.",
      });
    } catch (err) {
      console.error("Erro ao alternar TODO pessoal:", err);
      haptic("error");
      showToast({
        variant: "error",
        description: "Erro ao atualizar lembrete.",
      });
    }
  }

  async function handleRemove(id: number) {
    try {
      await remove(id);
      showToast({
        variant: "success",
        description: "Lembrete removido com sucesso.",
      });
    } catch (err) {
      console.error("Erro ao remover TODO pessoal:", err);
      showToast({
        variant: "error",
        description: "Erro ao remover lembrete.",
      });
    }
  }

  const total = safeTodos.length;

  const doneCount = useMemo(
    () => safeTodos.filter((t) => t.done).length,
    [safeTodos]
  );

  const pendingCount = total - doneCount;

  const sortedTodos = useMemo(
    () =>
      [...safeTodos].sort((a, b) => {
        if (a.done === b.done) return b.id - a.id;
        return a.done ? 1 : -1;
      }),
    [safeTodos]
  );

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
        <div className="flex items-center gap-2">
          <StickyNote className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">Tarefas pessoais</h2>
        </div>

        {/* Stats */}
        <div className="hidden sm:flex items-center gap-4 rounded-xl bg-surface-muted/50 px-4 py-2">
          <div className="text-center">
            <p className="text-lg font-bold text-amber-500">{pendingCount}</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Pendentes</p>
          </div>
          <div className="h-8 w-px bg-border-subtle" />
          <div className="text-center">
            <p className="text-lg font-bold text-primary">{doneCount}</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Concluídas</p>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="p-5 space-y-4">
        {/* Input row */}
        <div className="flex gap-2">
          <input
            className="flex-1 rounded-xl border border-border-subtle bg-surface-muted/50 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 transition-all focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
            placeholder="Digite um lembrete…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleAdd();
              }
            }}
            disabled={submitting}
          />
          <button
            type="button"
            onClick={() => void handleAdd()}
            disabled={submitting || !title.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {submitting ? "Adicionando…" : "Adicionar"}
          </button>
        </div>

        {Boolean(error) && hasData && (
          <ErrorState
            title="Não foi possível atualizar suas tarefas pessoais."
            description="Estamos mostrando a última lista carregada. Você pode tentar novamente."
            onRetry={() => void refresh()}
          />
        )}

        {/* Todo list */}
        {loading ? (
          <LoadingState
            message="Carregando suas tarefas pessoais…"
            className="py-8"
          />
        ) : Boolean(error) && !hasData ? (
          <ErrorState
            title="Não foi possível carregar suas tarefas pessoais."
            description="Verifique sua conexão e tente carregar a lista novamente."
            onRetry={() => void refresh()}
          />
        ) : total === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-surface-muted/30 px-8 py-10 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
              <Sparkles className="h-6 w-6 text-primary" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              Nenhum lembrete por aqui ainda
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            <AnimatePresence mode="popLayout">
              {sortedTodos.map((t) => (
                <motion.li
                  key={t.id}
                  layout
                  initial={{ opacity: 0, scale: 0.8, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.8, x: -100 }}
                  transition={{ type: "spring", damping: 25, stiffness: 300 }}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl border px-4 py-3 transition-all duration-200",
                    t.done
                      ? "border-border-subtle/50 bg-surface-muted/30"
                      : "border-border-subtle bg-surface hover:border-primary/40 hover:shadow-sm"
                  )}
                >
                  {/* Animated Checkbox */}
                  <motion.button
                    type="button"
                    onClick={() => void handleToggle(t.id)}
                    whileTap={{ scale: 0.85 }}
                    className={cn(
                      "relative flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors",
                      t.done
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border-subtle hover:border-primary hover:bg-primary/5"
                    )}
                    aria-label={t.done ? "Marcar como pendente" : "Marcar como concluído"}
                  >
                    <AnimatePresence mode="wait">
                      {t.done && (
                        <motion.div
                          key="check"
                          initial={{ scale: 0, rotate: -45 }}
                          animate={{ scale: 1, rotate: 0 }}
                          exit={{ scale: 0, rotate: 45 }}
                          transition={{
                            type: "spring",
                            damping: 12,
                            stiffness: 400
                          }}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Celebration particles on complete */}
                    {t.done && (
                      <>
                        <motion.span
                          initial={{ scale: 0, opacity: 1 }}
                          animate={{ scale: 2.5, opacity: 0 }}
                          transition={{ duration: 0.5 }}
                          className="absolute inset-0 rounded-lg bg-primary/30"
                        />
                      </>
                    )}
                  </motion.button>

                  <motion.p
                    layout
                    className={cn(
                      "flex-1 text-sm leading-relaxed transition-colors",
                      t.done
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
                    )}
                  >
                    {t.title}
                  </motion.p>

                  <button
                    type="button"
                    onClick={() => void handleRemove(t.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-all hover:bg-danger/10 hover:text-danger group-hover:opacity-100"
                    aria-label="Excluir lembrete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </section>
  );
}
