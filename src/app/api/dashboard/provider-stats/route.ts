import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok } from "@/lib/httpResponses";
import { prisma } from "@/lib/prisma";

export const GET = apiHandler(async () => {
  const { user } = await requireUser(["PROVIDER", "ADMIN"]);

  const [clientCounts, taskCounts] = await Promise.all([
    prisma.client.groupBy({
      by: ["active"],
      where: { ownerId: user.id },
      _count: { _all: true },
    }),
    prisma.clientTask.groupBy({
      by: ["done"],
      where: { ownerId: user.id },
      _count: { _all: true },
    }),
  ]);

  const totalClients = clientCounts.reduce((sum, row) => sum + row._count._all, 0);
  const activeClients = clientCounts.find((row) => row.active)?._count._all ?? 0;
  const completedTasks = taskCounts.find((row) => row.done)?._count._all ?? 0;
  const totalTasks = taskCounts.reduce((sum, row) => sum + row._count._all, 0);

  return ok({
    totalClients,
    activeClients,
    totalTasks,
    pendingTasks: totalTasks - completedTasks,
    completedTasks,
  });
});
