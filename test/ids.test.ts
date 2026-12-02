import assert from "node:assert/strict";
import { test } from "node:test";
import { newRequestId, slugify } from "../src/ids.js";

test("slugify makes a lowercase slug", () => {
  assert.equal(slugify("Export Report!"), "export-report");
});

test("slugify of an empty title is 'request'", () => {
  assert.equal(slugify("  "), "request");
});

test("slugify cuts a long title to 40 characters with no trailing dash", () => {
  const slug = slugify("a".repeat(39) + " " + "b".repeat(20));
  assert.ok(slug.length <= 40, slug);
  assert.ok(!slug.endsWith("-"), slug);
});

test("newRequestId is date, slug and suffix", () => {
  assert.equal(
    newRequestId("Export Report", new Date("2026-11-28T12:00:00Z"), () => "3f9a"),
    "2026-11-28-export-report-3f9a",
  );
});
