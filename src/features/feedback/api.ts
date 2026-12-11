import { apiGet, apiPost, apiDelete } from "@/lib/apiClient";
import { mapWithConcurrency, MAX_OFFLINE_SYNC_RECORDS } from "@/lib/mapWithConcurrency";
import type { Role } from "@/features/auth/roles";

export type Author = {
  id: string;
  name: string | null;
  role?: Role | string;
};

export type FeedbackMessage = {
  id: number;
  content: string;
  createdAt: string;
  isFromClient: boolean;
  author?: Author | null;
};

export type FeedbackThread = {
  id: number;
  clientId: number;
  trainerId: string;
  clientTaskId: number | null;
  client?: {
    id: number;
    name: string | null;
    authUser?: { image: string | null } | null;
  } | null;
  clientTask?: {
    id: number;
    title: string | null;
  } | null;
  messages: FeedbackMessage[];
  messagesHasMore?: boolean;
  messagesCursor?: number | null;
};

export async function getThreadById(id: number, beforeMessageId?: number): Promise<FeedbackThread> {
  const query = beforeMessageId ? `?beforeMessageId=${beforeMessageId}` : "";
  return apiGet<FeedbackThread>(`/api/feedback/thread/${id}${query}`);
}

export async function findOrCreateThread(payload: {
  clientId: number;
  trainerId: string;
  clientTaskId: number;
}): Promise<FeedbackThread> {
  return apiPost<FeedbackThread>("/api/feedback/thread", payload);
}



async function fetchFeedbackThreads(params?: { limit?: number; skip?: number }): Promise<FeedbackThread[]> {
  const search = new URLSearchParams();
  if (params?.limit) search.set("limit", String(params.limit));
  if (params?.skip) search.set("skip", String(params.skip));
  const query = search.toString();
  return apiGet<FeedbackThread[]>(`/api/feedback/threads${query ? `?${query}` : ""}`);
}

export function listFeedbackThreads(): Promise<FeedbackThread[]> {
  return fetchFeedbackThreads();
}

export function listFeedbackThreadsPage(params: { limit: number; skip: number }): Promise<FeedbackThread[]> {
  return fetchFeedbackThreads(params);
}

export async function listFeedbackMessagesForThreads(
  threadIds: number[]
): Promise<Array<{
  threadId: number;
  messages: Array<Pick<FeedbackMessage, "id" | "content" | "createdAt" | "isFromClient"> & { authorName: string | null }>;
}>> {
  const uniqueIds = [...new Set(threadIds)];
  const batches: number[][] = [];
  for (let index = 0; index < uniqueIds.length; index += 100) {
    batches.push(uniqueIds.slice(index, index + 100));
  }

  let totalMessageCount = 0;
  const results = await mapWithConcurrency(batches, 3, async ids => {
    const messagesByThread = new Map<number, Array<Pick<FeedbackMessage, "id" | "content" | "createdAt" | "isFromClient"> & { authorName: string | null }>>(
      ids.map(id => [id, []])
    );
    for (let skip = 0; ; skip += 100) {
      const params = new URLSearchParams({ threadIds: ids.join(","), limit: "100", skip: String(skip) });
      const page = await apiGet<Array<{
        threadId: number;
        messages: Array<Pick<FeedbackMessage, "id" | "content" | "createdAt" | "isFromClient"> & { authorName: string | null }>;
      }>>(`/api/feedback/messages/bulk?${params.toString()}`);
      const pageMessageCount = page.reduce((count, thread) => count + thread.messages.length, 0);
      totalMessageCount += pageMessageCount;
      if (totalMessageCount > MAX_OFFLINE_SYNC_RECORDS) {
        throw new Error(`Offline feedback sync exceeds ${MAX_OFFLINE_SYNC_RECORDS} messages`);
      }
      let maxLength = 0;
      for (const thread of page) {
        const accumulated = messagesByThread.get(thread.threadId);
        if (accumulated) {
          accumulated.push(...thread.messages);
          maxLength = Math.max(maxLength, thread.messages.length);
        }
      }
      if (maxLength < 100) break;
    }
    return [...messagesByThread].map(([threadId, messages]) => ({ threadId, messages }));
  });
  return results.flat();
}

export async function sendFeedbackMessage(payload: {
  threadId: number;
  content: string;
}): Promise<FeedbackMessage> {
  const { threadId, content } = payload;
  return apiPost<FeedbackMessage>(`/api/feedback/thread/${threadId}`, {
    content,
  });
}

/**
 * Deletes a feedback thread if it has no messages.
 */
export async function deleteThread(threadId: number): Promise<void> {
  await apiDelete(`/api/feedback/thread/${threadId}`);
}

