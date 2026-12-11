// src/features/clients/server/clientService.ts
import { prisma, CACHE_STRATEGIES } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client"; // Adicionado para tipagem do include

/**
 * Retorna o usuário logado (CLIENT) com seus vínculos de cliente.
 * Migrado de clientPortalService.ts para consolidação.
 */
export async function getClientUserWithClients(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      role: true,
      clients: {
        select: {
          id: true,
          name: true,
          email: true,
          active: true,
          ownerId: true,
        },
      },
    },
  });

  return user;
}

export async function listClientsWithStatsForOwner(options: {
  ownerId: string;
  q?: string | null;
  limit?: number;
  skip?: number;
  activeOnly?: boolean;
  withTaskStats?: boolean; // <--- NOVO PARÂMETRO PARA OTIMIZAÇÃO
  withSetStats?: boolean;
}) {
  // Default: true para compatibilidade com rotas que precisam de stats (ex: dashboard)
  const { ownerId, q, limit, skip, activeOnly, withTaskStats = true, withSetStats = true } = options;

  const where: {
    ownerId: string;
    active?: boolean;
    OR?: Array<
      | { name: { contains: string } }
      | { email: { contains: string } }
      | { phone: { contains: string } }
    >;
  } = { ownerId };

  if (activeOnly) {
    where.active = true;
  }

  if (q && q.trim().length > 0) {
    const query = q.trim();
    where.OR = [
      { name: { contains: query } },
      { email: { contains: query } },
      { phone: { contains: query } },
    ];
  }

  // OTIMIZAÇÃO: Define o include de forma condicional
  const select: Prisma.ClientSelect = {
    id: true,
    ownerId: true,
    name: true,
    email: true,
    phone: true,
    notes: true,
    active: true,
    createdAt: true,
    updatedAt: true,
    authUser: {
      select: {
        image: true,
      },
    },
    // Inclui tarefas SÓ SE withTaskStats for true
    tasks: withTaskStats && withSetStats ? {
      take: 20,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        done: true,
        daysOfWeek: true,
        exercises: {
          select: {
            sets: true,
            setsProgress: true,
          },
        },
      },
    } : undefined
  };

  type ClientRowWithRelations = {
    id: number;
    ownerId: string;
    name: string;
    email: string | null;
    phone: string | null;
    notes: string | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
    authUser?: { image: string | null } | null;
    tasks?: Array<{
      done: boolean;
      daysOfWeek: unknown;
      exercises: Array<{ sets: number | null; setsProgress?: unknown }>;
    }>;
  };

  // 1. QUERY PRINCIPAL com cache SWR de 10s
  const clients = (await prisma.client.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: typeof limit === "number" && limit > 0 ? limit : undefined,
    skip: typeof skip === "number" && skip > 0 ? skip : undefined,
    select,
    cacheStrategy: CACHE_STRATEGIES.FREQUENT_LIST, // 10s SWR
  } as Parameters<typeof prisma.client.findMany>[0])) as ClientRowWithRelations[];

  // 2. OTIMIZAÇÃO: Retorno rápido se não precisar de estatísticas
  if (!withTaskStats) {
    return clients.map((c) => {
      const { authUser, ...client } = c;
      return {
        ...client,
        avatarUrl: authUser?.image ?? null,
        // Retorna estatísticas zeradas (ou null) para manter o tipo de retorno
        taskStats: { total: 0, done: 0, setsTotal: 0, setsDone: 0 },
      };
    });
  }

  const taskCountRows = clients.length > 0
    ? await prisma.clientTask.groupBy({
        by: ["clientId", "done"],
        where: { ownerId, clientId: { in: clients.map(client => client.id) } },
        _count: { _all: true },
      })
    : [];
  const taskCountsByClient = new Map<number, { total: number; done: number }>();
  for (const row of taskCountRows) {
    const current = taskCountsByClient.get(row.clientId) ?? { total: 0, done: 0 };
    current.total += row._count._all;
    if (row.done) current.done += row._count._all;
    taskCountsByClient.set(row.clientId, current);
  }


  // 3. CÁLCULO DE ESTATÍSTICAS (Executado apenas se withTaskStats for TRUE)
  const today = new Date();
  const dayIndex = today.getDay();
  const dayKey =
    dayIndex === 0
      ? "SUNDAY"
      : dayIndex === 1
        ? "MONDAY"
        : dayIndex === 2
          ? "TUESDAY"
          : dayIndex === 3
            ? "WEDNESDAY"
            : dayIndex === 4
              ? "THURSDAY"
              : dayIndex === 5
                ? "FRIDAY"
                : "SATURDAY";

  const items = clients.map((c) => {
    // 'tasks' existe aqui por causa do include condicional
    const tasks = c.tasks || [];
    const taskCounts = taskCountsByClient.get(c.id) ?? { total: 0, done: 0 };

    let setsTotal = 0;
    let setsDone = 0;

    for (const task of tasks) {
      const days = Array.isArray(task.daysOfWeek) ? task.daysOfWeek : [];
      const activeToday = !days.length || days.includes(dayKey);
      if (!activeToday) continue;

      for (const ex of task.exercises) {
        const sets =
          typeof ex.sets === "number" && ex.sets > 0 ? ex.sets : 0;
        if (!sets) continue;

        setsTotal += sets;

        const raw = ex.setsProgress as Record<string, unknown> | null;
        let arr: boolean[] = [];
        if (raw && typeof raw === "object" && Array.isArray(raw[dayKey])) {
          arr = raw[dayKey] as boolean[];
        }
        setsDone += arr.filter(Boolean).length;
      }
    }

    const { tasks: _tasks, authUser, ...client } = c; // Ignora o campo tasks
    void _tasks;
    return {
      ...client,
      avatarUrl: authUser?.image ?? null,
      taskStats: {
        total: taskCounts.total,
        done: taskCounts.done,
        setsTotal,
        setsDone,
      },
    };
  });

  return items;
}

export type CreateClientInput = {
  ownerId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
};

export async function createClientWithOptionalLogin(input: CreateClientInput) {
  const { ownerId, name, email, phone, notes } = input;

  // [INÍCIO] Verificação de Assinatura
  const user = await prisma.user.findUnique({
    where: { id: ownerId },
    select: { isPro: true },
  });

  if (!user?.isPro) {
    const count = await prisma.client.count({
      where: { ownerId },
    });

    if (count >= 3) {
      throw new Error(
        "Limite de clientes atingido (3). Assine o plano PRO para adicionar mais alunos."
      );
    }
  }
  // [FIM] Verificação de Assinatura

  return prisma.client.create({
    data: {
      ownerId,
      name: name.trim(),
      email: email && typeof email === "string" ? email.trim() : null,
      phone: phone && typeof phone === "string" ? phone.trim() : null,
      notes: notes && typeof notes === "string" ? notes.trim() : null,
    },
  });
}

export type UpdateClientInput = {
  id: number;
  // Partial updates are allowed (PATCH). Only provided fields should be updated.
  name?: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  active?: boolean;
};

export async function updateClientWithLoginSync(input: UpdateClientInput) {
  const { id, name, email, phone, notes, active } = input;

  // FIX: Construção dinâmica para respeitar NULL vs UNDEFINED
  // e permitir PATCH parcial.
  const data: Parameters<typeof prisma.client.update>[0]["data"] = {};

  if (name !== undefined) {
    if (typeof name !== "string" || name.trim() === "") {
      throw new Error("Nome inválido");
    }
    data.name = name.trim();
  }

  if (email !== undefined) {
    data.email = email === null ? null : email.trim();
  }
  if (phone !== undefined) {
    data.phone = phone === null ? null : phone.trim();
  }
  if (notes !== undefined) {
    data.notes = notes === null ? null : notes.trim();
  }

  if (active !== undefined) {
    data.active = !!active;
  }

  if (Object.keys(data).length === 0) {
    throw new Error("Nenhum campo válido para atualizar");
  }

  // Contact details are managed here. Login identity and credentials belong to
  // the account holder and are changed only through verified account flows.
  const updated = await prisma.client.update({
    where: { id },
    data,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      notes: true,
      active: true,
      ownerId: true,
      authUserId: true,
      authUser: { select: { image: true } },
    },
  });
  const { authUser, ...client } = updated;
  return { ...client, avatarUrl: authUser?.image ?? null };
}

export async function deleteClientAndAuthUser(id: number) {
  const client = await prisma.client.findUnique({
    where: { id },
    select: { authUserId: true },
  });

  await prisma.$transaction(async (tx) => {
    await tx.client.delete({ where: { id } });

    if (client?.authUserId) {
      await tx.user.delete({ where: { id: client.authUserId } });
    }
  });
}
