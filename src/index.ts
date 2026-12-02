#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";
import { loadSkills, resolveSkillsDir } from "./skills.js";

async function main(): Promise<void> {
  const skills = loadSkills(resolveSkillsDir());
  const server = createServer({ root: process.env.SINGLETRACK_ROOT, skills });
  await server.connect(new StdioServerTransport());
  console.error("Singletrack MCP server running on stdio");
}

main().catch((error: unknown) => {
  console.error("Singletrack MCP server failed to start:", error instanceof Error ? error.message : error);
  process.exit(1);
});
