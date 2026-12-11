"use client";

import { motion } from "framer-motion";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { ClientAvatar } from "@/components/ui/ClientAvatar";
import type { ClientBase } from "@/features/clients/types";

type Props = {
  client: ClientBase;
  actionLabel: string;
  ActionIcon: LucideIcon;
  onSelect: (client: ClientBase) => void;
  index?: number;
};

export default function ClientSelectionCard({
  client,
  actionLabel,
  ActionIcon,
  onSelect,
  index = 0,
}: Props) {
  return (
    <motion.button
      type="button"
      onClick={() => onSelect(client)}
      aria-label={`${actionLabel} de ${client.name}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      className="group flex min-h-40 min-w-0 flex-col items-start gap-3 overflow-hidden rounded-2xl border border-border-subtle bg-surface p-5 text-left shadow-sm transition-all hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <div className="flex w-full min-w-0 items-center gap-3">
        <ClientAvatar
          name={client.name}
          avatarUrl={client.avatarUrl}
          size="12"
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold text-foreground transition-colors group-hover:text-primary">
            {client.name}
          </h3>
          <p className="truncate text-sm text-muted-foreground">
            {client.email || client.phone || "Sem contato definido"}
          </p>
        </div>
        <ChevronRight
          aria-hidden="true"
          className="h-5 w-5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-1 group-hover:text-primary"
        />
      </div>

      {client.email && client.phone && (
        <p className="truncate pl-[3.75rem] text-xs text-muted-foreground">
          {client.phone}
        </p>
      )}

      <span className="mt-auto inline-flex items-center gap-2 text-xs font-medium text-primary/80 transition-colors group-hover:text-primary">
        <ActionIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
        {actionLabel}
      </span>
    </motion.button>
  );
}
