import { randomBytes } from "node:crypto";

export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
  return slug === "" ? "request" : slug;
}

export function newRequestId(title: string, now: Date, randomHex: () => string): string {
  const date = now.toISOString().slice(0, 10);
  return `${date}-${slugify(title)}-${randomHex()}`;
}

export function defaultRandomHex(): string {
  return randomBytes(2).toString("hex");
}
