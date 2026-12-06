import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { env } from "cloudflare:workers";
import { z } from "zod";

// Notes Workers KV mein hain, Worker ki memory mein nahi: kai copies chalti
// hain, aur memory ka data ek copy se doosri tak nahi pohnchta.
const PREFIX = "note:";

const NoteSummary = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: z.string(),
});
const Note = NoteSummary.extend({ body: z.string() });
type Note = z.infer<typeof Note>;

const errorResult = (text: string) => ({
  isError: true as const,
  content: [{ type: "text" as const, text }],
});

function createServer() {
  const server = new McpServer({ name: "learn-mcp-step-02", version: "1.0.0" });

  server.registerTool(
    "list_notes",
    {
      description:
        "List the user's saved account notes as short summaries (id, title, date), newest first is not guaranteed. Use this first to find a note's id before calling get_note or delete_note.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(20).describe("Max notes to return"),
        cursor: z.string().optional().describe("Pass nextCursor from a previous call to get the next page"),
      }),
      outputSchema: z.object({
        notes: z.array(NoteSummary),
        nextCursor: z.string().nullable(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ limit, cursor }) => {
      const page = await env.NOTES.list<{ title: string; createdAt: string }>({
        prefix: PREFIX,
        limit,
        cursor,
      });
      const notes = page.keys.map((k) => ({
        id: k.name.slice(PREFIX.length),
        title: k.metadata?.title ?? "(untitled)",
        createdAt: k.metadata?.createdAt ?? "",
      }));
      const nextCursor = page.list_complete ? null : page.cursor;
      return {
        content: [
          {
            type: "text" as const,
            text: `${notes.length} note(s)${nextCursor ? ", more available (use nextCursor)" : ""}.`,
          },
        ],
        structuredContent: { notes, nextCursor },
      };
    },
  );

  server.registerTool(
    "get_note",
    {
      description: "Get the full text of one note by its id. Get the id from list_notes.",
      inputSchema: z.object({ id: z.string().min(1).max(64).describe("Note id from list_notes") }),
      outputSchema: Note,
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const note = await env.NOTES.get<Note>(PREFIX + id, "json");
      if (!note) {
        return errorResult(`No note with id "${id}". Call list_notes to see the valid ids.`);
      }
      return {
        content: [{ type: "text" as const, text: `${note.title}: ${note.body}` }],
        structuredContent: note,
      };
    },
  );

  server.registerTool(
    "create_note",
    {
      description:
        "Save a new account note, e.g. what a customer said or promised on a call. Returns the new note's id.",
      inputSchema: z.object({
        title: z.string().min(1).max(120).describe("Short title, e.g. 'Call with Ali, Karachi Foods'"),
        body: z.string().min(1).max(5000).describe("The note text"),
      }),
      outputSchema: Note,
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ title, body }) => {
      const id = crypto.randomUUID().slice(0, 8);
      const note: Note = { id, title, body, createdAt: new Date().toISOString() };
      await env.NOTES.put(PREFIX + id, JSON.stringify(note), {
        // metadata se list_notes bina har note padhe summary de sakta hai
        metadata: { title, createdAt: note.createdAt },
      });
      return {
        content: [{ type: "text" as const, text: `Saved note "${title}" with id ${id}.` }],
        structuredContent: note,
      };
    },
  );

  server.registerTool(
    "delete_note",
    {
      description:
        "Permanently delete one note by id. This cannot be undone. Get the id from list_notes first.",
      inputSchema: z.object({ id: z.string().min(1).max(64).describe("Note id from list_notes") }),
      outputSchema: z.object({ deleted: z.boolean(), id: z.string() }),
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    async ({ id }) => {
      const existing = await env.NOTES.get(PREFIX + id);
      if (existing === null) {
        return errorResult(`No note with id "${id}", so nothing was deleted. Call list_notes to see the valid ids.`);
      }
      await env.NOTES.delete(PREFIX + id);
      return {
        content: [{ type: "text" as const, text: `Deleted note ${id}.` }],
        structuredContent: { deleted: true, id },
      };
    },
  );

  return server;
}

// Handler sirf ek baar banta hai; har request par factory naya server banati hai.
const handler = createMcpHandler(createServer);

export default {
  fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;