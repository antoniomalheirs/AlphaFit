import { memo } from "react";
import { User, Clock } from "lucide-react";

type FeedbackInboxItemProps = {
  name: string;
  last: string;
  time: string;
};

// Memoized to prevent re-renders when parent list updates
const FeedbackInboxItem = memo(function FeedbackInboxItem({ name, last, time }: FeedbackInboxItemProps) {
  return (
    <div className="group flex items-start gap-3 rounded-xl border border-border-subtle bg-surface p-4 transition-all duration-200 hover:border-primary/40 hover:shadow-sm cursor-pointer">
      {/* Avatar */}
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
        <User className="h-5 w-5 text-primary" />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold text-foreground">{name}</p>
        <p className="truncate text-xs text-muted-foreground">{last}</p>
        <p className="flex items-center gap-1 text-[10px] text-muted-foreground/70">
          <Clock className="h-3 w-3" />
          {time}
        </p>
      </div>
    </div>
  );
});

export default FeedbackInboxItem;
