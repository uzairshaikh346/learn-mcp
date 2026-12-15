import type { Client } from "@neondatabase/serverless";
import { env } from "cloudflare:workers";

export async function embedText(text: string): Promise<number[]> {
  const res = (await env.AI.run("@cf/baai/bge-m3", {
    text: [text],
  })) as { data?: number[][] };
  const vector = res.data?.[0];
  if (!vector || vector.length !== 1024) {
    throw new Error("Failed to generate 1024-dimension bge-m3 embedding.");
  }
  return vector;
}

export async function addPassage(
  client: Client,
  orgId: string,
  input: { source: string; title: string; content: string },
) {
  const vector = await embedText(`${input.title}\n${input.content}`);
  const vectorLiteral = `[${vector.join(",")}]`;
  const res = await client.query<{ id: number; source: string; title: string }>(
    `INSERT INTO passages (org_id, source, title, content, embedding)
     VALUES ($1, $2, $3, $4, $5::vector)
     RETURNING id, source, title`,
    [orgId, input.source, input.title, input.content, vectorLiteral],
  );
  return res.rows[0]!;
}

export async function searchPassages(
  client: Client,
  orgId: string,
  query: string,
  options: { limit?: number; minScore?: number } = {},
) {
  const limit = options.limit ?? 5;
  const minScore = options.minScore ?? 0.45;
  const vector = await embedText(query);
  const vectorLiteral = `[${vector.join(",")}]`;

  const res = await client.query<{
    id: number;
    source: string;
    title: string;
    content: string;
    score: number;
  }>(
    `SELECT id, source, title, content,
            ROUND((1 - (embedding <=> $2::vector))::numeric, 4)::float AS score
     FROM passages
     WHERE org_id = $1
       AND (1 - (embedding <=> $2::vector)) >= $3
     ORDER BY embedding <=> $2::vector ASC
     LIMIT $4`,
    [orgId, vectorLiteral, minScore, limit],
  );

  if (res.rows.length === 0) {
    return {
      answered: false,
      reason: `No passages met the minimum similarity threshold (${minScore}). Abstaining rather than guessing.`,
      results: [],
    };
  }

  return {
    answered: true,
    results: res.rows,
  };
}
