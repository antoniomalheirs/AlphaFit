import { MessageSquare, Hash } from "lucide-react";

export default function ChatHeader({ threadId }: { threadId: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-border-subtle bg-surface px-4 py-3 rounded-t-2xl">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
        <MessageSquare className="h-4 w-4 text-primary" />
      </div>
      <div>
        <h2 className="text-sm font-semibold text-foreground">Chat de Treino</h2>
        <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <Hash className="h-3 w-3" />
          Thread {threadId}
        </p>
      </div>
    </div>
  );
}
