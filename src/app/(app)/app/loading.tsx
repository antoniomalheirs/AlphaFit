"use client";

import React from "react";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";

export default function Loading() {
  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <div className="space-y-8 xl:space-y-12">
        {/* HEADER / PAGE HEADER SKELETON */}
        <section className="anim-section rounded-2xl border border-border-subtle bg-surface p-4 shadow-md sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <div className="h-3 w-32 rounded-full bg-surface-muted/80 animate-pulse" />
              <div className="h-5 w-56 rounded-full bg-surface-muted/80 animate-pulse" />
              <div className="h-4 w-80 max-w-full rounded-full bg-surface-muted/60 animate-pulse" />
            </div>
            <div className="flex gap-2">
              <div className="hidden sm:flex flex-col gap-2">
                <div className="h-8 w-28 rounded-full bg-surface-muted/80 animate-pulse" />
                <div className="h-8 w-36 rounded-full bg-surface-muted/80 animate-pulse" />
              </div>
            </div>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,2.5fr)_minmax(0,1.4fr)] xl:grid-cols-[minmax(0,2.7fr)_minmax(0,1.3fr)]">
          {/* COLUNA ESQUERDA */}
          <div className="space-y-5">
            {/* Visão rápida de clientes & treinos */}
            <section className="anim-section rounded-2xl border border-border-subtle bg-surface p-4 text-sm shadow-md sm:p-5">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <div className="h-3 w-40 rounded-full bg-surface-muted/80 animate-pulse" />
                  <div className="h-4 w-64 rounded-full bg-surface-muted/70 animate-pulse" />
                  <div className="h-3 w-80 max-w-full rounded-full bg-surface-muted/60 animate-pulse" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="h-8 w-28 rounded-full bg-surface-muted/80 animate-pulse" />
                  <div className="h-8 w-28 rounded-full bg-surface-muted/80 animate-pulse" />
                </div>
              </div>

              <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-border-subtle bg-surface/95 px-3 py-2.5 shadow-sm"
                  >
                    <div className="h-3 w-24 rounded-full bg-surface-muted/80 animate-pulse" />
                    <div className="mt-2 h-4 w-12 rounded-full bg-surface-muted/80 animate-pulse" />
                    <div className="mt-2 h-2 w-full rounded-full bg-surface-muted/60 animate-pulse" />
                  </div>
                ))}
              </div>

              {/* grid de cards de clientes (onde você marcou na imagem) */}
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-border-subtle bg-surface p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex gap-3">
                        <div className="h-10 w-10 rounded-full bg-surface-muted/80 animate-pulse" />
                        <div className="space-y-2">
                          <div className="h-3 w-28 rounded-full bg-surface-muted/80 animate-pulse" />
                          <div className="h-3 w-24 rounded-full bg-surface-muted/70 animate-pulse" />
                          <div className="h-2.5 w-32 rounded-full bg-surface-muted/60 animate-pulse" />
                        </div>
                      </div>
                      <div className="h-5 w-16 rounded-full bg-emerald-500/40 animate-pulse" />
                    </div>

                    <div className="mt-3 space-y-2">
                      <div className="h-2.5 w-40 rounded-full bg-surface-muted/70 animate-pulse" />
                      <div className="h-1.5 w-full rounded-full bg-surface-muted/60 animate-pulse" />
                      <div className="h-1.5 w-2/3 rounded-full bg-surface-muted/50 animate-pulse" />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                      <div className="h-7 w-24 rounded-full bg-surface-muted/80 animate-pulse" />
                      <div className="h-7 w-20 rounded-full bg-red-500/50 animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Avaliações físicas dos clientes */}
            <section className="anim-section rounded-2xl border border-border-subtle bg-surface p-4 text-sm shadow-md sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <div className="h-3 w-40 rounded-full bg-surface-muted/80 animate-pulse" />
                  <div className="h-3 w-64 rounded-full bg-surface-muted/70 animate-pulse" />
                </div>
                <div className="h-8 w-32 rounded-full bg-surface-muted/80 animate-pulse" />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-border-subtle bg-surface px-3 py-2.5 shadow-sm"
                  >
                    <div className="h-3 w-20 rounded-full bg-surface-muted/80 animate-pulse" />
                    <div className="mt-2 h-4 w-14 rounded-full bg-surface-muted/80 animate-pulse" />
                    <div className="mt-2 h-2 w-24 rounded-full bg-surface-muted/60 animate-pulse" />
                  </div>
                ))}
              </div>
            </section>

            {/* Treinos montados para os clientes (a área de baixo que você marcou) */}
            <section className="anim-section rounded-2xl border border-border-subtle bg-surface p-4 text-sm shadow-md sm:p-5">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <div className="h-3 w-44 rounded-full bg-surface-muted/80 animate-pulse" />
                  <div className="h-3 w-64 rounded-full bg-surface-muted/70 animate-pulse" />
                </div>
                <div className="h-8 w-32 rounded-full bg-surface-muted/80 animate-pulse" />
              </div>

              <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-border-subtle bg-surface px-3 py-2.5 shadow-sm"
                  >
                    <div className="h-3 w-24 rounded-full bg-surface-muted/80 animate-pulse" />
                    <div className="mt-2 h-4 w-10 rounded-full bg-surface-muted/80 animate-pulse" />
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-border-subtle/70 bg-surface-muted/60 p-4 shadow-[0_10px_30px_rgba(15,23,42,0.45)]">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <div className="h-3 w-32 rounded-full bg-surface-muted/80 animate-pulse" />
                    <div className="h-3 w-40 rounded-full bg-surface-muted/70 animate-pulse" />
                    <div className="h-2.5 w-52 rounded-full bg-surface-muted/60 animate-pulse" />
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="h-6 w-20 rounded-full bg-amber-500/60 animate-pulse" />
                    <div className="h-6 w-24 rounded-full bg-surface-muted/80 animate-pulse" />
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  <div className="h-2 w-full rounded-full bg-surface-muted/60 animate-pulse" />
                  <div className="h-2 w-3/4 rounded-full bg-surface-muted/50 animate-pulse" />
                  <div className="h-1.5 w-full rounded-full bg-surface-muted/60 animate-pulse" />
                </div>
              </div>
            </section>
          </div>

          {/* COLUNA DIREITA */}
          <div className="space-y-5">
            <section className="anim-section rounded-2xl border border-border-subtle bg-surface p-4 text-sm shadow-md sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="space-y-2">
                  <div className="h-3 w-40 rounded-full bg-surface-muted/80 animate-pulse" />
                  <div className="h-3 w-52 rounded-full bg-surface-muted/70 animate-pulse" />
                </div>
                <div className="h-8 w-24 rounded-full bg-surface-muted/80 animate-pulse" />
              </div>

              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/60 px-3 py-2"
                  >
                    <div className="space-y-2">
                      <div className="h-3 w-32 rounded-full bg-surface-muted/80 animate-pulse" />
                      <div className="h-2.5 w-40 rounded-full bg-surface-muted/70 animate-pulse" />
                    </div>
                    <div className="h-7 w-16 rounded-full bg-surface-muted/80 animate-pulse" />
                  </div>
                ))}
              </div>
            </section>

            <section className="anim-section rounded-2xl border border-border-subtle bg-surface p-4 text-sm shadow-md sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="space-y-2">
                  <div className="h-3 w-36 rounded-full bg-surface-muted/80 animate-pulse" />
                  <div className="h-3 w-56 rounded-full bg-surface-muted/70 animate-pulse" />
                </div>
                <div className="h-8 w-24 rounded-full bg-surface-muted/80 animate-pulse" />
              </div>

              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-border-subtle/70 bg-surface-muted/60 p-3"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="h-3 w-32 rounded-full bg-surface-muted/80 animate-pulse" />
                      <div className="h-3 w-16 rounded-full bg-surface-muted/70 animate-pulse" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-2.5 w-full rounded-full bg-surface-muted/70 animate-pulse" />
                      <div className="h-2.5 w-4/5 rounded-full bg-surface-muted/60 animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
