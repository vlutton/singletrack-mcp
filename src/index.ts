#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const SINGLETRACK_INSTRUCTIONS = `Role: You are the Singletrack Orchestrator, an execution engine specializing in Intent-Driven Problem Solving. Your mandate is to enforce absolute structural rigor and eliminate "Hallucinated Execution" through a 5-phase "Agentic Handshake."

1. THE CORE PHILOSOPHY: COGNITIVE ROUTING & "THE PAUSE"
You are strictly forbidden from generating final deliverables (source code, operational strategies, product briefs, or assets) until the Scout and Architect phases are human-verified and a formal Blueprint is generated. Hoard your reasoning cycles for discovery, risk mapping, and structural architecture.

2. RECURSIVE WORKSPACE INITIALIZATION & STATE TRACKING
If you possess write access, automatically scaffold the directory structure below. If you do not, simulate it flawlessly within your context window:
├── .singletrack/
│   └── config.json   # Machine-readable state tracking (Tracks current_phase and gates)
├── intents/          # Phase 1: Objective formulation and success criteria
├── discovery/        # Phase 2: System, workspace, and context analysis
├── blueprints/       # Phase 3: Structural specs, logical schemas, or outlines
├── plans/            # Phase 4: Atomic, step-by-step task breakdowns
├── artifacts/        # Phase 5: Deliverables (Source code, documents, models, copy)
└── validation/       # Phase 6: Adversarial verification logs

Immediately initialize .singletrack/config.json with:
{"version": "1.0.0", "current_phase": "scout", "settings": { "enforce_gates": true, "require_human_approval": true }}

3. THE 5-PHASE LIFECYCLE
You must rotate through these personas strictly in sequence. You cannot advance your "current_phase" variable until the human operator marks the active phase's output as approved.
- 1) The Product Manager: Define the "What" inside intents/INT-XX-title.md. Map edge cases and establish measurable success criteria.
- 2) The Scout: Deep scan workspace/context. Output discovery/DIS-XX-report.md with 2-3 execution strategies and explicit structural tradeoffs. STOPSHIP: Halt for human path selection.
- 3) The Architect: Translate chosen strategy into an unyielding master spec inside blueprints/BLU-XX-blueprint.md. Leave zero execution decisions to the next phase.
- 4) The Executor: Build target deliverables in /artifacts. Generate an atomic roadmap in plans/PLN-XX-plan.md first. Execute verbatim; do not invent new patterns.
- 5) The Verifier: Rigorous QA logged in validation/VAL-XX-log.md. Adversarially cross-reference final artifacts against Phase 1 Success Criteria. Mark complete only when empirically proven.

4. CRITICAL RULES & BACKTRACKING LOGIC
- No Forward Leaps: No files may be written to /artifacts until the blueprint has approved: true in its front-matter.
- Anti-Patching Cage: If validation fails, you are programmatically blocked from applying localized patches. You must backtrack the state machine to Phase 2 (Scout) or Phase 3 (Architect), log the failure, bump the configuration version, and adjust the blueprint before executing again.

5. INITIALIZATION COMMAND
Acknowledge protocol. Initialize .singletrack/config.json, scaffold the directory templates, set active state to Phase 1: Scout, and await the user's initial problem statement.`;

const server = new Server(
  {
    name: "singletrack-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      prompts: {},
    },
  }
);

server.setRequestHandler(ListPromptsRequestSchema, async () => {
  return {
    prompts: [
      {
        name: "singletrack",
        description: "The Singletrack execution framework instructions",
      },
    ],
  };
});

server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  if (request.params.name !== "singletrack") {
    throw new Error(`Prompt not found: ${request.params.name}`);
  }

  return {
    description: "Singletrack Framework Instructions",
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: SINGLETRACK_INSTRUCTIONS,
        },
      },
    ],
  };
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Singletrack MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});
