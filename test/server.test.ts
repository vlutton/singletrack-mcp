import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../src/server.js";
import { FLOW_SKILLS, loadSkills, resolveSkillsDir } from "../src/skills.js";

const skillsDir = resolveSkillsDir();
const skills = loadSkills(skillsDir);

/** SPC-05 §3.2: the record block, byte for byte. */
const RECORD_BLOCK = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "record-block.md"), "utf8");

async function connect(root: string | undefined): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer({ root, skills }).connect(serverSide);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  return client;
}

test("the server lists exactly the five prompts", async () => {
  const client = await connect(undefined);
  const { prompts } = await client.listPrompts();
  assert.deepEqual(prompts.map((p) => p.name).sort(), [...FLOW_SKILLS].sort());
});

test("the server lists exactly the three tools", async () => {
  const client = await connect(undefined);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ["get_record", "list_queue", "record_step"]);
});

test("each prompt is the body of its SKILL.md on disk", async () => {
  const client = await connect(undefined);
  for (const name of FLOW_SKILLS) {
    const onDisk = readFileSync(path.join(skillsDir, name, "SKILL.md"), "utf8");
    const body = onDisk.slice(onDisk.indexOf("\n---\n", 3) + 5).trim();
    const prompt = await client.getPrompt({ name });
    const content = prompt.messages[0].content;
    assert.equal(content.type, "text");
    assert.equal(content.type === "text" ? content.text : "", body, name);
  }
});

test("a prompt works with no arguments and with empty arguments", async () => {
  const client = await connect(undefined);
  for (const call of [{ name: "singletrack-intake" }, { name: "singletrack-intake", arguments: {} }]) {
    const prompt = await client.getPrompt(call);
    assert.equal(prompt.messages.length, 1);
  }
});

test("each SKILL.md has the record block, byte for byte", () => {
  for (const name of FLOW_SKILLS) {
    const onDisk = readFileSync(path.join(skillsDir, name, "SKILL.md"), "utf8");
    assert.ok(onDisk.includes(RECORD_BLOCK), `${name} does not have the SPC-05 §3.2 record block`);
  }
});

test("a tool call with no root is an error that starts with ROOT_NOT_SET", async () => {
  const client = await connect(undefined);
  const result = await client.callTool({ name: "list_queue", arguments: {} });
  assert.equal(result.isError, true);
  const content = (result.content as { type: string; text: string }[])[0];
  assert.ok(content.text.startsWith("ROOT_NOT_SET:"), content.text);
});
