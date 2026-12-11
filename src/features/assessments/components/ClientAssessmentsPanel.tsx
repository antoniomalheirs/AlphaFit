"use client";

import { useEffect, useState, FormEvent, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState, EmptyState } from "@/components/states/AsyncStates";
import {
  listClientAssessments,
  createClientAssessment,
  type CreateAssessmentPayload,
  type ClientAssessment,
} from "@/features/assessments/api";
import { Activity, Scale, Ruler, Percent, Plus, Calendar, Save, FileText } from "lucide-react";

type Assessment = ClientAssessment;

type Props = {
  clientId: number | null;
  mode?: "provider" | "client";
};

type FormState = {
  weightKg: string;
  heightCm: string;
  bodyFatPct: string;
  chestCm: string;
  waistCm: string;
  hipCm: string;
  thighCm: string;
  armCm: string;
  notes: string;
};

const EMPTY_FORM: FormState = {
  weightKg: "",
  heightCm: "",
  bodyFatPct: "",
  chestCm: "",
  waistCm: "",
  hipCm: "",
  thighCm: "",
  armCm: "",
  notes: "",
};

export default function ClientAssessmentsPanel({
  clientId,
  mode = "provider",
}: Props) {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const last = assessments[0];

  const canSubmit = useMemo(
    () =>
      !!clientId &&
      form.weightKg.trim().length > 0 &&
      form.heightCm.trim().length > 0,
    [clientId, form.weightKg, form.heightCm]
  );

  useEffect(() => {
    if (!clientId) {
      setAssessments([]);
      return;
    }
    void loadAssessments(clientId);
  }, [clientId]);

  async function loadAssessments(id: number) {
    setLoading(true);
    setError(null);
    try {
      const data = await listClientAssessments(id);
      setAssessments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError("Erro ao buscar avaliações.");
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  }

  function handleChange<K extends keyof FormState>(field: K, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!clientId) return;

    setError(null);

    if (!form.weightKg.trim() || !form.heightCm.trim()) {
      setError("Preencha pelo menos Peso e Altura para registrar.");
      return;
    }

    setSaving(true);
    try {
      const payload: CreateAssessmentPayload = {};

      const numericKeys: (keyof FormState)[] = [
        "weightKg", "heightCm", "bodyFatPct", "chestCm",
        "waistCm", "hipCm", "thighCm", "armCm",
      ];

      for (const key of numericKeys) {
        const value = form[key];
        if (value.trim().length > 0) {
          const normalized = value.replace(",", ".");
          const num = Number(normalized);
          if (!Number.isNaN(num)) {
            // Type-safe dynamic property assignment using Record casting
            (payload as Record<string, unknown>)[key] = num;
          }
        }
      }

      if (form.notes.trim().length > 0) {
        payload.notes = form.notes.trim();
      }

      await createClientAssessment(clientId, payload);
      setForm(EMPTY_FORM);
      await loadAssessments(clientId);
    } catch (err) {
      console.error(err);
      setError("Erro ao salvar avaliação.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Activity className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Acompanhamento físico
            </h2>
            <p className="text-xs text-muted-foreground">
              Avaliações físicas do aluno
            </p>
          </div>
        </div>
      </header>

      {/* Error */}
      {error && (
        <div className="px-5 pt-4">
          <ErrorState title="Erro" description={error} />
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="p-5">
          <LoadingState message="Carregando avaliações…" />
        </div>
      )}

      {/* Empty state */}
      {!loading && !last && (
        <div className="p-5">
          <EmptyState
            title="Nenhuma avaliação registrada"
            description="Comece registrando peso e altura do aluno."
            icon={<Scale className="h-7 w-7 text-primary" />}
          />
        </div>
      )}

      {/* Last assessment summary */}
      {last && (
        <div className="border-b border-border-subtle/60 p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-foreground">Última avaliação</p>
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Calendar className="h-3 w-3" />
              {new Date(last.assessmentDate).toLocaleDateString("pt-BR")}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {last.weightKg != null && (
              <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-3">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Scale className="h-3.5 w-3.5" />
                  <span className="text-[10px]">Peso</span>
                </div>
                <p className="mt-1 text-sm font-bold text-foreground">{last.weightKg.toFixed(1)} kg</p>
              </div>
            )}
            {last.heightCm != null && (
              <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-3">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Ruler className="h-3.5 w-3.5" />
                  <span className="text-[10px]">Altura</span>
                </div>
                <p className="mt-1 text-sm font-bold text-foreground">{last.heightCm.toFixed(1)} cm</p>
              </div>
            )}
            {last.bodyFatPct != null && (
              <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-3">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Percent className="h-3.5 w-3.5" />
                  <span className="text-[10px]">Gordura</span>
                </div>
                <p className="mt-1 text-sm font-bold text-foreground">{last.bodyFatPct.toFixed(1)}%</p>
              </div>
            )}
            {last.bmi != null && (
              <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-3">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Activity className="h-3.5 w-3.5" />
                  <span className="text-[10px]">IMC</span>
                </div>
                <p className="mt-1 text-sm font-bold text-foreground">{last.bmi.toFixed(1)}</p>
              </div>
            )}
          </div>

          {last.notes && (
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-surface-muted/30 px-3 py-2 text-xs">
              <FileText className="h-3.5 w-3.5 text-muted-foreground mt-0.5" />
              <p className="text-muted-foreground">{last.notes}</p>
            </div>
          )}
        </div>
      )}

      {/* History */}
      {assessments.length > 1 && (
        <div className="border-b border-border-subtle/60 p-5">
          <p className="mb-3 text-xs font-semibold text-foreground">Histórico</p>
          <ul className="max-h-32 space-y-2 overflow-y-auto">
            {assessments.slice(1, 5).map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between rounded-lg border border-border-subtle/50 bg-surface-muted/20 px-3 py-2 text-xs"
              >
                <span className="text-muted-foreground">
                  {new Date(a.assessmentDate).toLocaleDateString("pt-BR")}
                </span>
                <span className="font-medium text-foreground">
                  {a.weightKg?.toFixed(1)} kg • IMC {a.bmi?.toFixed(1)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Form - provider only */}
      {mode === "provider" && clientId && (
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-primary" />
            <h3 className="text-xs font-semibold text-foreground">Nova avaliação</h3>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label htmlFor="assessment-weight" className="text-xs font-medium text-foreground">Peso (kg) *</label>
              <Input id="assessment-weight" aria-required="true" inputMode="decimal" placeholder="Ex.: 72,5" value={form.weightKg} onChange={(e) => handleChange("weightKg", e.target.value)} inputSize="md" className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label htmlFor="assessment-height" className="text-xs font-medium text-foreground">Altura (cm) *</label>
              <Input id="assessment-height" aria-required="true" inputMode="decimal" placeholder="Ex.: 168" value={form.heightCm} onChange={(e) => handleChange("heightCm", e.target.value)} inputSize="md" className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label htmlFor="assessment-body-fat" className="text-xs font-medium text-foreground">Gordura (%)</label>
              <Input id="assessment-body-fat" inputMode="decimal" placeholder="Opcional" value={form.bodyFatPct} onChange={(e) => handleChange("bodyFatPct", e.target.value)} inputSize="md" className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label htmlFor="assessment-chest" className="text-xs font-medium text-foreground">Peito (cm)</label>
              <Input id="assessment-chest" inputMode="decimal" placeholder="Opcional" value={form.chestCm} onChange={(e) => handleChange("chestCm", e.target.value)} inputSize="md" className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label htmlFor="assessment-waist" className="text-xs font-medium text-foreground">Cintura (cm)</label>
              <Input id="assessment-waist" inputMode="decimal" placeholder="Opcional" value={form.waistCm} onChange={(e) => handleChange("waistCm", e.target.value)} inputSize="md" className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label htmlFor="assessment-hip" className="text-xs font-medium text-foreground">Quadril (cm)</label>
              <Input id="assessment-hip" inputMode="decimal" placeholder="Opcional" value={form.hipCm} onChange={(e) => handleChange("hipCm", e.target.value)} inputSize="md" className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label htmlFor="assessment-thigh" className="text-xs font-medium text-foreground">Coxa (cm)</label>
              <Input id="assessment-thigh" inputMode="decimal" placeholder="Opcional" value={form.thighCm} onChange={(e) => handleChange("thighCm", e.target.value)} inputSize="md" className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label htmlFor="assessment-arm" className="text-xs font-medium text-foreground">Braço (cm)</label>
              <Input id="assessment-arm" inputMode="decimal" placeholder="Opcional" value={form.armCm} onChange={(e) => handleChange("armCm", e.target.value)} inputSize="md" className="min-h-11" />
            </div>
          </div>

          <label htmlFor="assessment-notes" className="block text-xs font-medium text-foreground">Observações</label>
          <textarea
            id="assessment-notes"
            placeholder="Objetivos, pontos de atenção…"
            value={form.notes}
            onChange={(e) => handleChange("notes", e.target.value)}
            rows={2}
            className="min-h-20 w-full rounded-xl border border-border-subtle bg-surface-muted/30 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 resize-y"
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={saving || !canSubmit}
              size="md"
            >
              <Save className="h-4 w-4 mr-1.5" />
              {saving ? "Salvando..." : "Salvar avaliação"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
