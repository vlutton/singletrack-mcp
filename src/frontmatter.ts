export type Fields = Record<string, string>;

export function writeFrontmatter(fields: Fields, body: string): string {
  const lines = Object.entries(fields).map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  return `---\n${lines.join("\n")}\n---\n${body}`;
}

export function readFrontmatter(text: string): { fields: Fields; body: string } {
  if (!text.startsWith("---\n")) return { fields: {}, body: text };
  const end = text.indexOf("\n---\n", 3);
  if (end === -1) return { fields: {}, body: text };
  const fields: Fields = {};
  for (const line of text.slice(4, end).split("\n")) {
    const at = line.indexOf(": ");
    if (at === -1) continue;
    fields[line.slice(0, at)] = JSON.parse(line.slice(at + 2)) as string;
  }
  return { fields, body: text.slice(end + 5) };
}
