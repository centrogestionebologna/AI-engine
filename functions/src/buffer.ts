import { onCall, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { REGION, env } from "./lib/env.js";
import { requireUid } from "./lib/admin.js";

/**
 * Adattatore Buffer: usa la Publish API (GraphQL).
 * Docs: https://developers.buffer.com/guides/your-first-post.html
 */
const ENDPOINT = "https://api.buffer.com";

interface Channel {
  id: string;
  name: string;
  service: string;
}

interface Organization {
  id: string;
  name: string;
}

type GraphResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; status?: number };

async function graphql<T>(query: string, variables?: Record<string, unknown>): Promise<GraphResult<T>> {
  const token = env("BUFFER_ACCESS_TOKEN");
  if (!token) {
    return {
      ok: false,
      code: "missing_key",
      message:
        "Manca BUFFER_ACCESS_TOKEN. Apri il nodo Buffer, incolla il token nel modulo e premi Salva. In alternativa aggiungilo alle variabili di Render.",
    };
  }
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(25_000),
    });
    const body = await response.text();
    let parsed: { data?: T; errors?: Array<{ message?: string }> } = {};
    try {
      parsed = JSON.parse(body) as { data?: T; errors?: Array<{ message?: string }> };
    } catch {
      return {
        ok: false,
        code: "invalid_response",
        status: response.status,
        message: `Buffer ha risposto con testo non JSON (HTTP ${response.status}): ${body.slice(0, 400)}`,
      };
    }
    if (parsed.errors?.length) {
      return {
        ok: false,
        code: `graphql_error`,
        status: response.status,
        message: parsed.errors.map((item) => item.message ?? "errore GraphQL").join(" | ").slice(0, 700),
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        code: `http_${response.status}`,
        status: response.status,
        message: `${response.status} ${response.statusText}: ${body.slice(0, 400)}`,
      };
    }
    if (!parsed.data) {
      return { ok: false, code: "empty_response", status: response.status, message: body.slice(0, 400) };
    }
    return { ok: true, data: parsed.data };
  } catch (error) {
    const caught = error as { name?: string; message?: string; cause?: { code?: string; message?: string } };
    const cause = caught.cause?.code ?? caught.cause?.message;
    return {
      ok: false,
      code: caught.name === "TimeoutError" ? "timeout" : "network_error",
      message: `${caught.name ?? "Error"}: ${caught.message ?? "errore di rete"}${cause ? ` (${cause})` : ""}`,
    };
  }
}

const ACCOUNT_QUERY = `query Account {
  account {
    id
    email
    organizations { id name }
  }
}`;

async function readAccount(): Promise<GraphResult<{ organizations: Organization[]; email: string }>> {
  const result = await graphql<{ account: { email?: string; organizations?: Organization[] } | null }>(ACCOUNT_QUERY);
  if (!result.ok) return result;
  const account = result.data.account;
  if (!account) {
    return { ok: false, code: "no_account", message: "Buffer non ha restituito un account per questo token." };
  }
  return { ok: true, data: { organizations: account.organizations ?? [], email: account.email ?? "" } };
}

/** Usato da testIntegration: verifica il token e legge le organizzazioni. */
export async function testBuffer(): Promise<{ ok: boolean; code: string; message: string; status?: number }> {
  const account = await readAccount();
  if (!account.ok) return account;
  const names = account.data.organizations.map((org) => org.name).join(", ");
  return {
    ok: true,
    code: "ok",
    message: account.data.organizations.length
      ? `Token valido. Account ${account.data.email || "Buffer"}. Organizzazioni: ${names}.`
      : "Token valido, ma nessuna organizzazione Buffer trovata. Crea un'organizzazione e collega almeno un canale.",
  };
}

/**
 * L'API Buffer usa il tipo `OrganizationId!`, non `String!`.
 * Per non dipendere dal nome dello scalare, l'id va scritto dentro la query come letterale.
 */
function channelsQuery(organizationId: string): string {
  const safeId = JSON.stringify(organizationId);
  return `query Channels {
  channels(input: { organizationId: ${safeId} }) {
    id
    service
    name
  }
}`;
}

export const bufferChannels = onCall({ region: REGION, timeoutSeconds: 45 }, async (request) => {
  requireUid(request);
  const account = await readAccount();
  if (!account.ok) return { ok: false, code: account.code, message: account.message, channels: [] as Channel[] };
  if (account.data.organizations.length === 0) {
    return {
      ok: false,
      code: "no_organization",
      message: "Nessuna organizzazione Buffer. Crea un'organizzazione su Buffer e collega i canali social.",
      channels: [] as Channel[],
    };
  }

  const errors: string[] = [];
  for (const organization of account.data.organizations) {
    const result = await graphql<{ channels: Channel[] | null }>(channelsQuery(organization.id));
    if (!result.ok) {
      errors.push(`${organization.name}: ${result.message}`);
      continue;
    }
    const channels = result.data.channels ?? [];
    if (channels.length > 0) {
      return {
        ok: true,
        code: "ok",
        message: `${channels.length} ${channels.length === 1 ? "canale trovato" : "canali trovati"} in ${organization.name}.`,
        channels,
      };
    }
  }

  return {
    ok: false,
    code: errors.length ? "channels_error" : "no_channels",
    message: errors.length
      ? errors.join(" | ").slice(0, 700)
      : "Nessun canale collegato a Buffer. Collega Instagram o un altro social su Buffer e riprova.",
    channels: [] as Channel[],
  };
});

const CREATE_POST = `mutation CreatePost($input: CreatePostInput!) {
  createPost(input: $input) {
    ... on PostActionSuccess {
      post { id text dueAt }
    }
    ... on MutationError {
      message
    }
  }
}`;

const scheduleInput = z.object({
  text: z.string().trim().min(1, "Scrivi il testo del post.").max(2_000),
  channelId: z.string().trim().min(1, "Scegli un canale."),
  mode: z.enum(["addToQueue", "shareNow", "customScheduled"]),
  dueAt: z.string().trim().optional(),
});

export const bufferSchedule = onCall({ region: REGION, timeoutSeconds: 45 }, async (request) => {
  requireUid(request);
  const parsed = scheduleInput.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError("invalid-argument", parsed.error.issues[0]?.message ?? "Dati del post non validi.");
  }
  const { text, channelId, mode, dueAt } = parsed.data;
  if (mode === "customScheduled" && !dueAt) {
    throw new HttpsError("invalid-argument", "Scegli data e ora per il post programmato.");
  }

  const input: Record<string, unknown> = {
    text,
    channelId,
    schedulingType: "automatic",
    mode,
  };
  if (mode === "customScheduled" && dueAt) {
    const date = new Date(dueAt);
    if (Number.isNaN(date.getTime())) {
      throw new HttpsError("invalid-argument", `Data non valida: "${dueAt}".`);
    }
    input.dueAt = date.toISOString();
  }

  const result = await graphql<{
    createPost: { post?: { id: string; dueAt?: string | null }; message?: string } | null;
  }>(CREATE_POST, { input });
  if (!result.ok) return { ok: false, code: result.code, message: result.message };

  const payload = result.data.createPost;
  if (payload?.post?.id) {
    return {
      ok: true,
      code: "created",
      message:
        mode === "shareNow"
          ? `Buffer ha pubblicato il post ${payload.post.id}.`
          : `Buffer ha messo il post in programmazione (${payload.post.id})${payload.post.dueAt ? ` per ${payload.post.dueAt}` : ""}.`,
      postId: payload.post.id,
      dueAt: payload.post.dueAt ?? undefined,
    };
  }
  return {
    ok: false,
    code: "post_failed",
    message: payload?.message ?? "Buffer non ha creato il post e non ha spiegato il motivo.",
  };
});
