import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { RecordError, RecordStore, STATES, STEPS } from "./record.js";
import type { Skill } from "./skills.js";

const PROMPT_TITLES: Record<string, string> = {
  "singletrack-intake": "Intake",
  "singletrack-gate": "Gate",
  "singletrack-burst": "Context burst",
  "singletrack-build": "Build",
  "singletrack-retro": "Retro",
};

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

async function run(work: () => Promise<unknown>): Promise<ToolResult> {
  try {
    const result = await work();
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    if (error instanceof RecordError) {
      return { isError: true, content: [{ type: "text", text: `${error.code}: ${error.message}` }] };
    }
    throw error;
  }
}

export function createServer(opts: { root: string | undefined; skills: Skill[]; store?: RecordStore }): McpServer {
  const store = opts.store ?? new RecordStore(opts.root);
  const server = new McpServer({ name: "singletrack", version: "2.0.0" });

  // No argsSchema: SDK 1.29 rejects a prompt call with no `arguments` when a prompt has one
  // (mcp.js: safeParseAsync(argsObj, request.params.arguments)). The protocol lets a client
  // leave `arguments` out, so the prompts take none. The person types the request in the chat.
  for (const skill of opts.skills) {
    server.registerPrompt(
      skill.name,
      { title: PROMPT_TITLES[skill.name] ?? skill.name, description: skill.description },
      () => ({ messages: [{ role: "user", content: { type: "text", text: skill.body } }] }),
    );
  }

  server.registerTool(
    "record_step",
    {
      description:
        "Add one step to a request's Singletrack record. With no request_id, starts a new request (step must be intake, title required). move_to moves the request to a new state.",
      inputSchema: {
        request_id: z.string().optional(),
        title: z.string().optional(),
        step: z.enum(STEPS),
        by: z.string(),
        body: z.string(),
        move_to: z.enum(STATES).optional(),
        assigned_to: z.string().optional(),
      },
    },
    (input) => run(() => store.recordStep(input)),
  );

  server.registerTool(
    "get_record",
    {
      description: "Return the full Singletrack record of one request: its state and every step, in order.",
      inputSchema: { request_id: z.string() },
    },
    ({ request_id }) => run(() => store.getRecord(request_id)),
  );

  server.registerTool(
    "list_queue",
    {
      description:
        "List open Singletrack requests with their state, owner and last step. Pass a state to see only that state, including done.",
      inputSchema: { state: z.enum(STATES).optional() },
    },
    ({ state }) => run(() => store.listQueue(state)),
  );

  return server;
}
