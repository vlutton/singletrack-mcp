import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { RecordError, RecordStore, type ErrorCode } from "../src/record.js";

const fixedNow = () => new Date("2026-11-28T12:00:00Z");

async function freshRoot(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), "singletrack-test-"));
}

function hexSeq(...values: string[]): () => string {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

async function rejectsWith(work: Promise<unknown>, code: ErrorCode): Promise<void> {
  await assert.rejects(work, (error: unknown) => error instanceof RecordError && error.code === code);
}

async function allFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await allFiles(full)));
    else out.push(full);
  }
  return out;
}

test("the record round-trips in order", async () => {
  const store = new RecordStore(await freshRoot(), { now: fixedNow, randomHex: hexSeq("3f9a") });
  const first = await store.recordStep({ step: "intake", title: "Export Report", by: "Pat", body: "The draft." });
  assert.equal(first.request_id, "2026-11-28-export-report-3f9a");
  assert.equal(first.state, "intake");
  assert.equal(first.file, path.join(".singletrack", "intake", first.request_id, "001-intake.md"));

  await store.recordStep({ request_id: first.request_id, step: "note", by: "Sam", body: "A note." });
  const record = await store.getRecord(first.request_id);
  assert.equal(record.title, "Export Report");
  assert.deepEqual(
    record.steps.map((s) => [s.n, s.step, s.by, s.body]),
    [
      [1, "intake", "Pat", "The draft.\n"],
      [2, "note", "Sam", "A note.\n"],
    ],
  );
});

test("the state is position, and no file stores it", async () => {
  const root = await freshRoot();
  const store = new RecordStore(root, { now: fixedNow });
  const { request_id } = await store.recordStep({ step: "intake", title: "Saved carts", by: "Pat", body: "x" });
  await store.recordStep({ request_id, step: "gate", by: "Pat", body: "Red.", move_to: "red", assigned_to: "Pat" });
  const moved = await store.recordStep({
    request_id,
    step: "gate",
    by: "Pat",
    body: "Green.",
    move_to: "green",
    assigned_to: "Sam",
  });
  assert.equal(moved.state, "green");

  const queue = await store.listQueue();
  assert.equal(queue.length, 1);
  assert.equal(queue[0].state, "green");
  assert.equal(queue[0].assigned_to, "Sam");
  assert.deepEqual(await readdir(path.join(root, ".singletrack", "green")), [request_id]);
  assert.deepEqual(await readdir(path.join(root, ".singletrack", "red")), []);

  for (const file of await allFiles(path.join(root, ".singletrack"))) {
    const text = await readFile(file, "utf8");
    assert.doesNotMatch(text, /^(state|status|color):/m, file);
  }
});

test("a repeated suffix still gives a new ID", async () => {
  const store = new RecordStore(await freshRoot(), { now: fixedNow, randomHex: hexSeq("aaaa", "aaaa", "bbbb") });
  const a = await store.recordStep({ step: "intake", title: "Same title", by: "Pat", body: "x" });
  const b = await store.recordStep({ step: "intake", title: "Same title", by: "Kim", body: "y" });
  assert.equal(a.request_id, "2026-11-28-same-title-aaaa");
  assert.equal(b.request_id, "2026-11-28-same-title-bbbb");
});

test("every method needs SINGLETRACK_ROOT", async () => {
  const store = new RecordStore(undefined);
  await rejectsWith(store.recordStep({ step: "intake", title: "x", by: "Pat", body: "x" }), "ROOT_NOT_SET");
  await rejectsWith(store.getRecord("any"), "ROOT_NOT_SET");
  await rejectsWith(store.listQueue(), "ROOT_NOT_SET");
});

test("a root that does not exist is ROOT_NOT_FOUND", async () => {
  const store = new RecordStore(path.join(await freshRoot(), "missing"));
  await rejectsWith(store.listQueue(), "ROOT_NOT_FOUND");
});

test("input errors", async () => {
  const root = await freshRoot();
  const store = new RecordStore(root);
  await rejectsWith(store.recordStep({ step: "gate", by: "Pat", body: "x" }), "REQUEST_ID_REQUIRED");
  await rejectsWith(store.recordStep({ step: "intake", title: " ", by: "Pat", body: "x" }), "TITLE_REQUIRED");
  await rejectsWith(store.recordStep({ request_id: "nope", step: "note", by: "Pat", body: "x" }), "REQUEST_NOT_FOUND");
  await rejectsWith(store.getRecord("nope"), "REQUEST_NOT_FOUND");

  const { request_id } = await store.recordStep({ step: "intake", title: "T", by: "Pat", body: "x" });
  await rejectsWith(
    // @ts-expect-error: the test passes a state that the type does not allow.
    store.recordStep({ request_id, step: "note", by: "Pat", body: "x", move_to: "purple" }),
    "INVALID_STATE",
  );
  const record = await store.getRecord(request_id);
  assert.equal(record.steps.length, 1, "nothing is written on INVALID_STATE");
});

test("the queue leaves out done unless asked", async () => {
  const store = new RecordStore(await freshRoot());
  const open = await store.recordStep({ step: "intake", title: "Open one", by: "Pat", body: "x" });
  const shipped = await store.recordStep({ step: "intake", title: "Shipped one", by: "Pat", body: "x" });
  await store.recordStep({ request_id: shipped.request_id, step: "verify", by: "Sam", body: "PASS", move_to: "done" });

  assert.deepEqual(
    (await store.listQueue()).map((q) => q.request_id),
    [open.request_id],
  );
  assert.deepEqual(
    (await store.listQueue("done")).map((q) => q.request_id),
    [shipped.request_id],
  );
});

test("an empty root has an empty queue", async () => {
  assert.deepEqual(await new RecordStore(await freshRoot()).listQueue(), []);
});
