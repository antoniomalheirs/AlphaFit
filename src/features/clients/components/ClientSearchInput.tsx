"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function ClientSearchInput({
    value,
    onChange,
}: {
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <div className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4">
            <div className="relative">
                <Search aria-hidden="true" className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    aria-label="Buscar aluno por nome, e-mail ou telefone"
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    placeholder="Buscar aluno por nome, e-mail ou telefone..."
                    className="h-11 rounded-xl border-border-subtle bg-surface pl-11 text-sm focus:border-primary/60"
                />
            </div>
        </div>
    );
}
