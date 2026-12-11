import dotenv from "dotenv";
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";
import { PrismaClient } from "../src/generated/prisma/client";
import type { MuscleGroup } from "../src/generated/prisma/enums";

// The seed deliberately loads only the test environment. It must never point at
// a developer's or production database by accident.
const testEnv = dotenv.config({ path: ".env.test" });

// Prefer DATABASE_URL from the test file. DIRECT_URL has been used for a
// different database in this workspace, so it is intentionally ignored.
const databaseUrl = testEnv.parsed?.DATABASE_URL;
if (process.env.NODE_ENV !== "test" || !databaseUrl) {
  throw new Error("Seed bloqueado: execute com NODE_ENV=test e configure .env.test.");
}
const target = new URL(databaseUrl);
if (target.pathname.replace(/^\//, "") !== "alphafit" ||
    !["127.0.0.1", "localhost"].includes(target.hostname)) {
  throw new Error("Seed bloqueado: o destino precisa ser o banco local alphafit configurado em .env.test.");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
const now = new Date();
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);
const daysAhead = (days: number) => new Date(now.getTime() + days * 86_400_000);

async function ensure<T>(find: () => Promise<T | null>, create: () => Promise<T>): Promise<T> {
  return (await find()) ?? create();
}

async function main() {
  // Random, unusable-by-default credentials keep fixture accounts from sharing
  // a known password. Set SEED_TEST_PASSWORD to make them log-in capable locally.
  const password = process.env.SEED_TEST_PASSWORD || randomBytes(32).toString("hex");
  const passwordHash = await bcrypt.hash(password, 10);
  const provider = await prisma.user.upsert({
    where: { email: "treinador.seed@alphafit.test" },
    update: {},
    create: { email: "treinador.seed@alphafit.test", name: "Marina Costa", username: "marina-seed", passwordHash, role: "PROVIDER", isPro: true },
  });
  const clients = await Promise.all([
    prisma.user.upsert({ where: { email: "ana.seed@alphafit.test" }, update: {}, create: { email: "ana.seed@alphafit.test", name: "Ana Souza", username: "ana-seed", passwordHash, role: "CLIENT" } }),
    prisma.user.upsert({ where: { email: "bruno.seed@alphafit.test" }, update: {}, create: { email: "bruno.seed@alphafit.test", name: "Bruno Lima", username: "bruno-seed", passwordHash, role: "CLIENT" } }),
  ]);

  const clientRows = await Promise.all([
    ensure(() => prisma.client.findFirst({ where: { ownerId: provider.id, email: "ana.seed@alphafit.test" } }), () => prisma.client.create({ data: { ownerId: provider.id, authUserId: clients[0].id, name: "Ana Souza", email: "ana.seed@alphafit.test", phone: "+55 11 90000-0001", notes: "Objetivo: condicionamento e força; treina 3 vezes por semana.", active: true } })),
    ensure(() => prisma.client.findFirst({ where: { ownerId: provider.id, email: "bruno.seed@alphafit.test" } }), () => prisma.client.create({ data: { ownerId: provider.id, authUserId: clients[1].id, name: "Bruno Lima", email: "bruno.seed@alphafit.test", phone: "+55 11 90000-0002", notes: "Objetivo: ganho de massa; iniciante intermediário.", active: true } })),
  ]);

  const templates = await Promise.all([
    ...([
      ["Supino reto com barra", "PEITO"], ["Agachamento livre", "PERNAS"],
      ["Remada baixa", "COSTAS"], ["Desenvolvimento com halteres", "OMBRO"],
    ] as Array<[string, MuscleGroup]>).map(([name, primaryMuscle]) => ensure(
      () => prisma.exerciseTemplate.findFirst({ where: { ownerId: provider.id, name } }),
      () => prisma.exerciseTemplate.create({ data: { ownerId: provider.id, name, primaryMuscle, description: `Exercício de ${primaryMuscle.toLowerCase()} para o plano de treino.`, tips: "Priorize a técnica e aumente a carga gradualmente.", isPublic: true } }),
    )),
  ]);

  const tasks = await Promise.all(clientRows.map((client, index) => ensure(
    () => prisma.clientTask.findFirst({ where: { clientId: client.id, title: index === 0 ? "Treino A: força geral" : "Treino B: hipertrofia" } }),
    () => prisma.clientTask.create({ data: { clientId: client.id, ownerId: provider.id, title: index === 0 ? "Treino A: força geral" : "Treino B: hipertrofia", description: "Plano individual acompanhado pela treinadora.", trainingType: index === 0 ? "PEITO" : "PERNAS", daysOfWeek: index === 0 ? ["MONDAY", "THURSDAY"] : ["TUESDAY", "FRIDAY"] } }),
  )));

  await Promise.all(tasks.flatMap((task, taskIndex) => [0, 1].map((exerciseIndex) => ensure(
    () => prisma.clientTaskExercise.findFirst({ where: { clientTaskId: task.id, order: exerciseIndex } }),
    () => prisma.clientTaskExercise.create({ data: { clientTaskId: task.id, exerciseTemplateId: templates[(taskIndex * 2 + exerciseIndex) % templates.length].id, customName: templates[(taskIndex * 2 + exerciseIndex) % templates.length].name, customDescription: "Execução controlada, amplitude confortável.", order: exerciseIndex, sets: 3, repsMin: exerciseIndex === 0 ? 8 : 10, repsMax: exerciseIndex === 0 ? 10 : 12, restSeconds: 90, loadSuggestion: "Carga moderada, mantendo 2 repetições em reserva." } }),
  ))));

  const sessions = await Promise.all(tasks.map((task, index) => {
    const scheduledAt = new Date(`2030-01-${String(5 + index).padStart(2, "0")}T18:00:00.000Z`);
    return ensure(
    () => prisma.trainingSession.findFirst({ where: { clientTaskId: task.id, scheduledAt } }),
    () => prisma.trainingSession.create({ data: { clientTaskId: task.id, scheduledAt, status: "SCHEDULED", notes: "Levar garrafa de água e registrar as cargas." } }),
    );
  }));

  const threads = await Promise.all(clientRows.map((client, index) => ensure(
    () => prisma.feedbackThread.findFirst({ where: { clientId: client.id, trainerId: provider.id, clientTaskId: tasks[index].id } }),
    () => prisma.feedbackThread.create({ data: { clientId: client.id, trainerId: provider.id, clientTaskId: tasks[index].id } }),
  )));
  await Promise.all(threads.map((thread, index) => ensure(
    () => prisma.feedbackMessage.findFirst({ where: { threadId: thread.id, content: `Check-in inicial ${index + 1}: treino concluído com boa disposição.` } }),
    () => prisma.feedbackMessage.create({ data: { threadId: thread.id, authorId: clients[index].id, content: `Check-in inicial ${index + 1}: treino concluído com boa disposição.`, isFromClient: true, createdAt: daysAgo(index + 1) } }),
  )));

  await Promise.all(clientRows.map((client, index) => ensure(
    () => prisma.clientAssessment.findFirst({ where: { clientId: client.id, providerId: provider.id } }),
    () => prisma.clientAssessment.create({ data: { clientId: client.id, providerId: provider.id, assessmentDate: daysAgo(14), weightKg: index === 0 ? 62.4 : 78.2, heightCm: index === 0 ? 164 : 178, bmi: index === 0 ? 23.2 : 24.7, waistCm: index === 0 ? 72 : 84, notes: "Avaliação inicial; medidas registradas com consentimento do cliente." } }),
  )));

  await Promise.all(clients.map((user, index) => ensure(
    () => prisma.todo.findFirst({ where: { userId: user.id, title: `Registrar cargas do treino ${index + 1}` } }),
    () => prisma.todo.create({ data: { userId: user.id, title: `Registrar cargas do treino ${index + 1}`, done: false } }),
  )));

  await Promise.all(clients.map((user, index) => ensure(
    () => prisma.userSession.findFirst({ where: { sessionToken: `seed-user-session-${index + 1}` } }),
    () => prisma.userSession.create({ data: { userId: user.id, sessionToken: `seed-user-session-${index + 1}`, ipAddress: "192.168.1.20", userAgent: "AlphaFit seed fixture", deviceName: "Navegador de teste" } }),
  )));
  await Promise.all(clients.map((user, index) => ensure(
    () => prisma.account.findFirst({ where: { provider: "alphafit-seed", providerAccountId: `client-${index + 1}` } }),
    () => prisma.account.create({ data: { userId: user.id, type: "credentials", provider: "alphafit-seed", providerAccountId: `client-${index + 1}` } }),
  )));
  await Promise.all(clients.map((user, index) => ensure(
    () => prisma.session.findFirst({ where: { sessionToken: `seed-auth-session-${index + 1}` } }),
    () => prisma.session.create({ data: { userId: user.id, sessionToken: `seed-auth-session-${index + 1}`, expires: daysAhead(30) } }),
  )));
  await Promise.all([1, 2].map((n) => ensure(
    () => prisma.verificationToken.findFirst({ where: { identifier: `seed-user-${n}@alphafit.test` } }),
    () => prisma.verificationToken.create({ data: { identifier: `seed-user-${n}@alphafit.test`, token: `seed-verification-token-${n}`, expires: daysAhead(7) } }),
  )));
  await Promise.all(["FIRST_WORKOUT", "EARLY_BIRD"].map((type, index) => ensure(
    () => prisma.badge.findFirst({ where: { userId: clients[index].id, type: type as "FIRST_WORKOUT" | "EARLY_BIRD" } }),
    () => prisma.badge.create({ data: { userId: clients[index].id, type: type as "FIRST_WORKOUT" | "EARLY_BIRD", earnedAt: daysAgo(3 - index) } }),
  )));

  await Promise.all([1, 2].map((n) => ensure(
    () => prisma.auditLog.findFirst({ where: { requestId: `seed-audit-${n}` } }),
    () => prisma.auditLog.create({ data: { action: n === 1 ? "CLIENT_CREATED" : "TRAINING_ASSIGNED", actorId: provider.id, actorRole: "PROVIDER", targetType: n === 1 ? "Client" : "ClientTask", targetId: String(n === 1 ? clientRows[n - 1].id : tasks[n - 1].id), requestId: `seed-audit-${n}`, metadata: { source: "test-seed" } } }),
  )));
  await Promise.all([1, 2].map((n) => ensure(
    () => prisma.backgroundJob.findFirst({ where: { id: `seed-job-${n}` } }),
    () => prisma.backgroundJob.create({ data: { id: `seed-job-${n}`, type: "training-reminder", payload: { clientId: clientRows[n - 1].id, taskId: tasks[n - 1].id }, runAt: daysAhead(n), status: "pending" } }),
  )));
  await Promise.all([1, 2].map((n) => ensure(
    () => prisma.stripeWebhookEvent.findUnique({ where: { eventId: `evt_seed_alpha_${n}` } }),
    () => prisma.stripeWebhookEvent.create({ data: { eventId: `evt_seed_alpha_${n}`, eventType: n === 1 ? "customer.subscription.created" : "invoice.payment_succeeded", receivedAt: daysAgo(n), processedAt: daysAgo(n) } }),
  )));
  await Promise.all(sessions.map((session, index) => ensure(
    () => prisma.sessionGamificationReward.findUnique({ where: { sessionId: session.id } }),
    () => prisma.sessionGamificationReward.create({ data: { sessionId: session.id, userId: clients[index].id, processedAt: daysAgo(index + 1) } }),
  )));
  await Promise.all(clients.map((user, index) => ensure(
    () => prisma.passwordResetToken.findFirst({ where: { tokenHash: `seed-reset-token-hash-${index + 1}` } }),
    () => prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: `seed-reset-token-hash-${index + 1}`, expiresAt: daysAhead(1) } }),
  )));
  await Promise.all(clients.map((user, index) => ensure(
    () => prisma.pushSubscription.findFirst({ where: { endpoint: `https://push.alphafit.test/seed/${index + 1}` } }),
    () => prisma.pushSubscription.create({ data: { userId: user.id, endpoint: `https://push.alphafit.test/seed/${index + 1}`, p256dh: `test-public-key-${index + 1}`, auth: `test-auth-secret-${index + 1}`, userAgent: "AlphaFit test fixture" } }),
  )));

  // Existing dev seed added multiple exercises/clients; these rows are reused
  // via stable natural keys. Verify every application table is represented.
  const counts = await Promise.all([
    prisma.user.count(), prisma.userSession.count(), prisma.account.count(), prisma.session.count(), prisma.verificationToken.count(),
    prisma.todo.count(), prisma.clientTask.count(), prisma.trainingSession.count(), prisma.client.count(), prisma.exerciseTemplate.count(),
    prisma.clientTaskExercise.count(), prisma.feedbackThread.count(), prisma.feedbackMessage.count(), prisma.clientAssessment.count(),
    prisma.auditLog.count(), prisma.backgroundJob.count(), prisma.stripeWebhookEvent.count(), prisma.sessionGamificationReward.count(),
    prisma.passwordResetToken.count(), prisma.pushSubscription.count(), prisma.badge.count(),
  ]);
  const tables = ["User", "UserSession", "Account", "Session", "VerificationToken", "Todo", "ClientTask", "TrainingSession", "Client", "ExerciseTemplate", "ClientTaskExercise", "FeedbackThread", "FeedbackMessage", "ClientAssessment", "AuditLog", "BackgroundJob", "StripeWebhookEvent", "SessionGamificationReward", "PasswordResetToken", "PushSubscription", "Badge"];
  const short = tables.map((table, i) => `${table}=${counts[i]}`).join(", ");
  console.log(`Seed concluído (${tables.length} tabelas): ${short}`);
  const deficient = tables.filter((_, i) => counts[i] < 2);
  if (deficient.length) throw new Error(`Tabelas com menos de 2 registros: ${deficient.join(", ")}`);
}

main().catch((error) => {
  console.error("Falha ao popular o banco de teste:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
