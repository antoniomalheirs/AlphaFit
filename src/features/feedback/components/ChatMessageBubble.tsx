import { memo } from "react";
import { cn } from "@/lib/utils";

type ChatMessageBubbleProps = {
  me?: boolean;
  text: string;
  time: string;
};

// Memoized to prevent re-renders when new messages are added
const ChatMessageBubble = memo(function ChatMessageBubble({ me, text, time }: ChatMessageBubbleProps) {
  return (
    <div className={cn("flex", me ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
          me
            ? "bg-primary text-primary-foreground rounded-br-md"
            : "bg-surface-muted text-foreground rounded-bl-md"
        )}
      >
        <p>{text}</p>
        <p
          className={cn(
            "mt-1.5 text-[10px]",
            me ? "text-primary-foreground/70" : "text-muted-foreground"
          )}
        >
          {time}
        </p>
      </div>
    </div>
  );
});

export default ChatMessageBubble;
