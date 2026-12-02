import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

export const FLOW_SKILLS = [
  "singletrack-intake",
  "singletrack-gate",
  "singletrack-burst",
  "singletrack-build",
  "singletrack-retro",
] as const;

export interface Skill {
  name: string;
  description: string;
  body: string;
}

export function resolveSkillsDir(): string {
  const fromEnv = process.env.SINGLETRACK_SKILLS_DIR;
  if (fromEnv !== undefined && fromEnv !== "") return fromEnv;
  const pkg = createRequire(import.meta.url).resolve("singletrack-skill/package.json");
  return path.join(path.dirname(pkg), "skills");
}

/** Plain `key: value` frontmatter, as SKILL.md uses. Not the JSON form in frontmatter.ts. */
function parseSkill(text: string, file: string): Skill {
  const lines = text.split("\n");
  if (lines[0] !== "---") throw new Error(`${file} has no frontmatter.`);
  const close = lines.indexOf("---", 1);
  if (close === -1) throw new Error(`${file} has no closing --- for its frontmatter.`);
  const fields: Record<string, string> = {};
  for (const line of lines.slice(1, close)) {
    const at = line.indexOf(": ");
    if (at !== -1) fields[line.slice(0, at)] = line.slice(at + 2);
  }
  return {
    name: fields.name ?? "",
    description: fields.description ?? "",
    body: lines.slice(close + 1).join("\n").trim(),
  };
}

export function loadSkills(dir: string): Skill[] {
  return FLOW_SKILLS.map((name) => {
    const file = path.join(dir, name, "SKILL.md");
    let text: string;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      throw new Error(`Missing skill file: ${file}`);
    }
    const skill = parseSkill(text, file);
    if (skill.name !== name) {
      throw new Error(`${file} has name "${skill.name}", but its folder is ${name}.`);
    }
    return skill;
  });
}
