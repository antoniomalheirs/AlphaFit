import { prisma } from "@/lib/prisma";
import {
  getClientTaskExerciseById,
  updateClientTaskExerciseForTask,
  type ClientTaskExercisePayload,
} from "@/features/tasks/server/clientTaskService";

// Public payload type used by API routes
export type ExerciseUpdatePayload = ClientTaskExercisePayload;

/**
 * Facade for ClientTaskExercise operations.
 *
 * API routes depend on these names. Internally we delegate to the canonical
 * functions in clientTaskService.
 */

export { getClientTaskExerciseById };

export async function updateClientTaskExercise(
  taskId: number,
  exerciseId: number,
  payload: ExerciseUpdatePayload
) {
  // Uses composite update (id + clientTaskId) => prevents cross-task updates.
  return updateClientTaskExerciseForTask(taskId, exerciseId, payload);
}

export async function deleteClientTaskExercise(taskId: number, exerciseId: number) {
  // deleteMany allows us to enforce (exerciseId + taskId) without requiring a
  // composite unique constraint.
  const result = await prisma.clientTaskExercise.deleteMany({
    where: { id: exerciseId, clientTaskId: taskId },
  });
  return result;
}