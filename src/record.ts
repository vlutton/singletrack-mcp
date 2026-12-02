import { mkdir, readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { readFrontmatter, writeFrontmatter, type Fields } from "./frontmatter.js";
import { defaultRandomHex, newRequestId } from "./ids.js";

export const STATES = ["intake", "brd", "epic", "red", "yellow", "green", "building", "done"] as const;
export type State = (typeof STATES)[number];
export const STEPS = ["intake", "gate", "burst", "build", "verify", "retro", "note"] as const;
export type Step = (typeof STEPS)[number];

export type ErrorCode =
  | "ROOT_NOT_SET"
  | "ROOT_NOT_FOUND"
  | "REQUEST_NOT_FOUND"
  | "REQUEST_ID_REQUIRED"
  | "TITLE_REQUIRED"
  | "INVALID_STATE"
  | "DUPLICATE_REQUEST"
  | "WRITE_CONFLICT";

export class RecordError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "RecordError";
  }
}

export interface StepInput {
  request_id?: string;
  title?: string;
  step: Step;
  by: string;
  body: string;
  move_to?: State;
  assigned_to?: string;
}
export interface StepResult {
  request_id: string;
  state: State;
  file: string;
}
export interface StepEntry {
  n: number;
  step: Step;
  at: string;
  by: string;
  assigned_to?: string;
  moved_to?: State;
  body: string;
}
export interface Record_ {
  request_id: string;
  title: string;
  state: State;
  steps: StepEntry[];
}
export interface QueueItem {
  request_id: string;
  title: string;
  state: State;
  assigned_to?: string;
  last_step: Step;
  last_at: string;
}

const ID_TRIES = 10;
const WRITE_TRIES = 5;
const STEP_FILE = /^(\d{3})-([a-z]+)\.md$/;

function isState(value: string): value is State {
  return (STATES as readonly string[]).includes(value);
}

function isErrno(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && (error as NodeJS.ErrnoException).code === code;
}

async function listDirs(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch (error) {
    if (isErrno(error, "ENOENT")) return [];
    throw error;
  }
}

async function stepFiles(dir: string): Promise<{ n: number; name: string }[]> {
  const names = await readdir(dir);
  return names
    .map((name) => ({ match: STEP_FILE.exec(name), name }))
    .filter((f): f is { match: RegExpExecArray; name: string } => f.match !== null)
    .map((f) => ({ n: Number(f.match[1]), name: f.name }))
    .sort((a, b) => a.n - b.n);
}

export class RecordStore {
  private readonly now: () => Date;
  private readonly randomHex: () => string;

  constructor(
    private readonly root: string | undefined,
    opts: { now?: () => Date; randomHex?: () => string } = {},
  ) {
    this.now = opts.now ?? (() => new Date());
    this.randomHex = opts.randomHex ?? defaultRandomHex;
  }

  private async base(): Promise<string> {
    if (this.root === undefined || this.root === "") {
      throw new RecordError(
        "ROOT_NOT_SET",
        "SINGLETRACK_ROOT is not set. Set it to the absolute path of the folder that holds your .singletrack/ record, in the env block of this server's MCP config.",
      );
    }
    let isDir = false;
    try {
      isDir = (await stat(this.root)).isDirectory();
    } catch (error) {
      if (!isErrno(error, "ENOENT")) throw error;
    }
    if (!isDir) {
      throw new RecordError("ROOT_NOT_FOUND", `SINGLETRACK_ROOT is not an existing folder: ${this.root}`);
    }
    return path.join(this.root, ".singletrack");
  }

  /** Every state folder that holds this request ID. */
  private async locate(base: string, requestId: string): Promise<State[]> {
    const found: State[] = [];
    for (const state of STATES) {
      if ((await listDirs(path.join(base, state))).includes(requestId)) found.push(state);
    }
    return found;
  }

  private async find(base: string, requestId: string): Promise<State> {
    const found = await this.locate(base, requestId);
    if (found.length === 0) throw new RecordError("REQUEST_NOT_FOUND", `No request with ID ${requestId}.`);
    if (found.length > 1) {
      throw new RecordError("DUPLICATE_REQUEST", `Request ${requestId} is in more than one state: ${found.join(", ")}.`);
    }
    return found[0];
  }

  async recordStep(input: StepInput): Promise<StepResult> {
    const base = await this.base();
    if (input.move_to !== undefined && !isState(input.move_to)) {
      throw new RecordError("INVALID_STATE", `Not a state: ${String(input.move_to)}. States: ${STATES.join(", ")}.`);
    }

    let requestId: string;
    let state: State;
    let title: string | undefined;

    if (input.request_id === undefined || input.request_id === "") {
      if (input.step !== "intake") {
        throw new RecordError("REQUEST_ID_REQUIRED", "A step other than intake needs a request_id.");
      }
      if (input.title === undefined || input.title.trim() === "") {
        throw new RecordError("TITLE_REQUIRED", "A new request needs a title.");
      }
      title = input.title.trim();
      requestId = await this.freshId(base, title);
      state = "intake";
      await mkdir(path.join(base, state, requestId), { recursive: true });
    } else {
      requestId = input.request_id;
      state = await this.find(base, requestId);
    }

    const dir = path.join(base, state, requestId);
    const fileName = await this.writeStep(dir, input, title);

    if (input.move_to !== undefined && input.move_to !== state) {
      const targetParent = path.join(base, input.move_to);
      const target = path.join(targetParent, requestId);
      await mkdir(targetParent, { recursive: true });
      if ((await listDirs(targetParent)).includes(requestId)) {
        throw new RecordError("DUPLICATE_REQUEST", `Request ${requestId} already exists in ${input.move_to}.`);
      }
      await rename(dir, target);
      state = input.move_to;
    }

    return {
      request_id: requestId,
      state,
      file: path.relative(this.root as string, path.join(base, state, requestId, fileName)),
    };
  }

  private async freshId(base: string, title: string): Promise<string> {
    for (let i = 0; i < ID_TRIES; i++) {
      const id = newRequestId(title, this.now(), this.randomHex);
      if ((await this.locate(base, id)).length === 0) return id;
    }
    throw new RecordError("WRITE_CONFLICT", `Could not make a free request ID after ${ID_TRIES} tries.`);
  }

  private async writeStep(dir: string, input: StepInput, title: string | undefined): Promise<string> {
    const fields: Fields = { step: input.step, at: this.now().toISOString(), by: input.by };
    if (title !== undefined) fields.title = title;
    if (input.assigned_to !== undefined && input.assigned_to !== "") fields.assigned_to = input.assigned_to;
    if (input.move_to !== undefined) fields.moved_to = input.move_to;
    const text = writeFrontmatter(fields, input.body.endsWith("\n") ? input.body : `${input.body}\n`);

    for (let i = 0; i < WRITE_TRIES; i++) {
      const files = await stepFiles(dir);
      const next = (files.length === 0 ? 0 : files[files.length - 1].n) + 1;
      const name = `${String(next).padStart(3, "0")}-${input.step}.md`;
      try {
        await writeFile(path.join(dir, name), text, { flag: "wx" });
        return name;
      } catch (error) {
        if (!isErrno(error, "EEXIST")) throw error;
      }
    }
    throw new RecordError("WRITE_CONFLICT", `Could not write a step file after ${WRITE_TRIES} tries.`);
  }

  async getRecord(request_id: string): Promise<Record_> {
    const base = await this.base();
    const state = await this.find(base, request_id);
    return this.read(base, state, request_id);
  }

  private async read(base: string, state: State, requestId: string): Promise<Record_> {
    const dir = path.join(base, state, requestId);
    const steps: StepEntry[] = [];
    let title = "";
    for (const file of await stepFiles(dir)) {
      const { fields, body } = readFrontmatter(await readFile(path.join(dir, file.name), "utf8"));
      if (file.n === 1 && fields.title !== undefined) title = fields.title;
      const entry: StepEntry = { n: file.n, step: fields.step as Step, at: fields.at, by: fields.by, body };
      if (fields.assigned_to !== undefined) entry.assigned_to = fields.assigned_to;
      if (fields.moved_to !== undefined && isState(fields.moved_to)) entry.moved_to = fields.moved_to;
      steps.push(entry);
    }
    return { request_id: requestId, title, state, steps };
  }

  async listQueue(state?: State): Promise<QueueItem[]> {
    const base = await this.base();
    if (state !== undefined && !isState(state)) {
      throw new RecordError("INVALID_STATE", `Not a state: ${String(state)}. States: ${STATES.join(", ")}.`);
    }
    const states = state === undefined ? STATES.filter((s) => s !== "done") : [state];
    const items: QueueItem[] = [];
    for (const s of states) {
      for (const id of await listDirs(path.join(base, s))) {
        const record = await this.read(base, s, id);
        const last = record.steps[record.steps.length - 1];
        if (last === undefined) continue;
        const owner = [...record.steps].reverse().find((e) => e.assigned_to !== undefined)?.assigned_to;
        const item: QueueItem = { request_id: id, title: record.title, state: s, last_step: last.step, last_at: last.at };
        if (owner !== undefined) item.assigned_to = owner;
        items.push(item);
      }
    }
    return items.sort(
      (a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state) || a.last_at.localeCompare(b.last_at),
    );
  }
}
