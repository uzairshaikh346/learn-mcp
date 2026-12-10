# Step 03 Notes

## What I built
- Resources: a `note://{id}` resource template. Its list callback returns all saved notes, and reading a URI returns one note.
- Prompts: PROMPT_NAMES_HERE, each with a Zod `argsSchema`.
- Tools from step 02 are kept (list_notes, get_note, create_note, delete_note), still backed by Workers KV.

## Tool vs resource vs prompt
- Tool: an action the model decides to call. It can change data (create, delete) or fetch it, and it returns a result.
- Resource: read-only data with a URI (like `note://abc123`). The app or user attaches it as context, so the model reads it instead of calling an action.
- Prompt: a reusable instruction template with arguments. The user picks it, and it produces messages for the model to follow.

## Inspector warning
`list_notes` shows a portability warning for `nextCursor` (a nullable string becomes a type array). I changed it to `z.union([z.string(), z.null()])`, but the warning still appears. I accepted it because the tool works in Inspector and in Claude, and I kept `null` meaning "last page" so the contract from step 02 does not change.

## A bug I found in Claude
`list_notes` returned only a count in its text, so Claude could not see note ids (some clients read only `content`, not `structuredContent`). I fixed it by also writing one line per note (id, title, tag, date) into the text.

## How Claude shows resources and prompts
In Claude chat, the tools worked (create, list, get, delete, and a clear recoverable error for a missing id). Claude did not list the note:// resources to the model, and it could not list or run prompts. Resources and prompts were verified in MCP Inspector (Resources and Prompts tabs, resources/list and prompts/get returned OK). The screenshot `claude.png` shows the tools working in Claude.

## ChatGPT
Skipped for this step.

## Practice questions
(Answers to be added from the step README.)

## Reflection
- What I learned: I learned how Workers KV stores notes, and how resources and prompts differ from tools. A resource gives read-only data by URI, and a prompt is a reusable template with arguments.
- What was hard and how I got past it: Matching the schemas was a little hard (input and output schemas, nullable fields, and the Inspector warning). I got past it by reading the exact warning text and testing each change in Inspector.
- What I will learn next on my own: More about Zod schemas, especially nullable, optional and union types and how they turn into JSON Schema.