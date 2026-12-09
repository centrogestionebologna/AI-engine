import { env } from "./env.js";

/**
 * Heavy renders run in Cloud Tasks so a slow video never blocks the callable.
 * If no queue is configured the caller falls back to an inline render and says so.
 */
export function tasksConfigured(): boolean {
  return Boolean(env("TASKS_PROJECT") && env("TASKS_LOCATION") && env("TASKS_QUEUE"));
}

export async function enqueueRender(batchId: string, uid: string): Promise<boolean> {
  if (!tasksConfigured()) return false;
  try {
    const { CloudTasksClient } = (await import("@google-cloud/tasks")) as typeof import("@google-cloud/tasks");
    const client = new CloudTasksClient();
    const parent = client.queuePath(env("TASKS_PROJECT"), env("TASKS_LOCATION"), env("TASKS_QUEUE"));
    await client.createTask({
      parent,
      task: {
        httpRequest: {
          httpMethod: "POST",
          url: `${env("FUNCTIONS_PUBLIC_BASE_URL")}/renderBatch`,
          headers: {
            "Content-Type": "application/json",
            "x-tasks-secret": env("TASKS_SHARED_SECRET"),
          },
          body: Buffer.from(JSON.stringify({ batchId, uid })).toString("base64"),
        },
        dispatchDeadline: { seconds: 1800 },
      },
    });
    return true;
  } catch (error) {
    console.error("enqueue_render_failed", { batchId, message: (error as Error).message });
    return false;
  }
}
