# SPC-05 — Spec for INT-08: team intake skills and MCP server

Source: `INT-08`, with the five changes from `DIS-05` §3, and Strategy A from `DIS-05` §4:
"At startup, the server reads the five `SKILL.md` files from
`node_modules/singletrack-skill/skills/`."

This spec leaves no architecture decision to the Coder. Where it gives exact text, the Coder
uses that text. Where it gives requirements for text, the Coder writes text that meets them.

## 0. Rules for the Coder

- Work on a branch in each repo: `int-08-team-intake`. Do not commit to `main`.
- **Do not push, tag or publish without the operator's go.** Section 9 marks each step that
  needs it.
- **Do not touch `~/.claude/skills/singletrack`** until Section 9, step 3 passes.
- No internal names, internal project names or monetary figures, in files or in commit
  messages (`INT-08` §8).
- Run `npm test` in `singletrack-mcp` at each gate in the plan.

## 1. File trees

### `singletrack-skill` (after)

```
LICENSE                          ISC (Section 8)
README.md                        rewritten (Section 7.1)
package.json                     new (Section 2.1)
starter-prompt.md                new (Section 4)
tracker-prompt.md                new (Section 5)
skills/
  singletrack-intake/SKILL.md    new
  singletrack-gate/SKILL.md      new
  singletrack-burst/SKILL.md     new
  singletrack-build/SKILL.md     new
  singletrack-retro/SKILL.md     new
  haiku/SKILL.md                 unchanged
```

Deleted: the root `SKILL.md`.

### `singletrack-mcp` (after)

```
LICENSE                ISC (Section 8)
README.md              rewritten (Section 7.2)
package.json           changed (Section 2.2)
tsconfig.json          unchanged
src/index.ts           rewritten: entry point only
src/server.ts          new
src/skills.ts          new
src/record.ts          new
src/ids.ts             new
src/frontmatter.ts     new
test/ids.test.ts       new
test/record.test.ts    new
test/server.test.ts    new
intents/  discovery/  specs/  plans/
```

## 2. Package files

### 2.1 `singletrack-skill/package.json` (exact)

```json
{
  "name": "singletrack-skill",
  "version": "2.0.0",
  "description": "Singletrack intake skills for product teams that build with AI agents",
  "license": "ISC",
  "files": ["skills", "starter-prompt.md", "tracker-prompt.md"],
  "repository": { "type": "git", "url": "https://github.com/vlutton/singletrack-skill.git" }
}
```

Do not add an `exports` field. `src/skills.ts` resolves `singletrack-skill/package.json`, and
an `exports` map without that path would block it.

### 2.2 `singletrack-mcp/package.json` (changes)

| Field | Value |
|---|---|
| `version` | `"2.0.0"` |
| `description` | `"MCP server for the Singletrack intake flow: prompts, the record and the queue"` |
| `engines` | `{ "node": ">=20" }` |
| `scripts.test` | `"node --import tsx --test test/*.test.ts"` |
| `dependencies` | `@modelcontextprotocol/sdk` `^1.29.0`, `zod` `^4.0.0`, `singletrack-skill` (below) |
| `devDependencies` | `typescript` `^5.0.0`, `@types/node` `^22.0.0`, `tsx` `^4.0.0` |
| `keywords` | remove `"agentic-workflow"` and `"prompt-server"`; add `"intake"`, `"agent-skills"` |

Keep `bin`, `files`, `prepare`, `build`, `start`, `license`, `type`.

**`singletrack-skill` dependency:** during development, `"file:../singletrack-skill"`. At
release (Section 9, step 5), `"github:vlutton/singletrack-skill#v2.0.0"`. Do not ship the
`file:` form.

The SDK lists `zod` as a peer dependency (`"zod": "^3.25 || ^4.0"`), so it must be a direct
dependency here.

## 3. The skills

### 3.1 Shape of every `SKILL.md`

```
---
name: singletrack-<step>
description: <one line, no line break, no vendor name>
---

# <Title>

## When to use
## What you need
## Steps
## The record
## Hand-off
```

- Frontmatter has `name` and `description` only. `name` equals the folder name.
- The body is everything after the closing `---`, trimmed. The MCP server serves the body as the
  prompt text (Section 6.4).
- No vendor or model name anywhere in the five files (`INT-08` criterion 8).
- Each skill stands alone. The `skills` CLI can install one skill without the others, so a skill
  must not point to a file outside its own folder.

### 3.2 The record block (exact, the same in all five skills)

The `## The record` section of each skill is this text, byte for byte. `test/server.test.ts`
checks this (Section 6.6).

```markdown
## The record

Every step writes to the request's record before it hands off.

1. If the `record_step` tool is available, call it with this step's output.
2. Else, if the workspace has a `.singletrack/` folder and you can write files, add this step's
   file yourself. Use the layout in the Singletrack README: one folder per request, under the
   folder for its state, and one numbered file per step.
3. Else, print this step's output as one markdown block. Head it
   `Record — <step> — <request ID>`. Ask the person to save it with the ticket.

If `.singletrack/tracker.md` exists, or the person gave you a tracker connection prompt, also
post the step to the team's tracker by its rules, with the tracker tool you have. If you have
no tracker tool, say so and go on.

If you cannot do 1, 2 or 3, stop and say why. Do not hand off a step that is not in the record.
```

### 3.3 Content of each skill

**`singletrack-intake`** — the PM intent coach.

- `description`: "Turn a product manager's first idea into a confirmed intent with requirements,
  edge cases and success criteria. Use at the start of every new request."
- Steps, in this order:
  1. Ask for the artifacts that already exist: documents, designs, tickets, data, past requests.
  2. Scout. Read the artifacts. If you can read the codebase, read the parts the idea touches.
     If `.singletrack/done/` exists, look for related past requests.
  3. **Propose a full draft from the first input.** Do not ask one question at a time. Ask at
     most one round of questions, and only for what the artifacts and the scout cannot answer.
  4. The PM steers. Change the draft until the PM confirms it.
- The draft has these sections: Objective, Business context, Requirements (with edge cases),
  Success criteria, Open questions, Artifacts used.
- Success criteria rule: each criterion is a check that a person can run or observe. When the
  work is software, at least one criterion names a command or a test.
- Record: step `intake`, with the confirmed draft as the body and the request title.
- Hand-off: "Next: run the gate (`singletrack-gate`)."

**`singletrack-gate`** — Gate 1 and the traffic light.

- `description`: "Decide if a confirmed intent is ready to take in, and give it a color and an
  owner. Use after the intake is confirmed, and again after a Red request is clarified."
- The gate and the traffic light rules are this text, verbatim from `INT-07` §6, "How it works",
  steps 2 and 3:

  > Gate 1. A decision on whether the work is ready to take in.
  > - Unclear requirements or outcomes, or scope too large: blocked and returned to the PM for a business requirements document (BRD).
  > - Clear outcomes, but large scope or significant complexity: becomes an epic, with a high-level design (HLD) requested.
  > - Otherwise: the gate passes.
  >
  > Traffic light. Every request that passes gets a color that says how ready it is and who drives next.
  > - Red: the scope and problem statement look right for the intent, but it needs more information. It stays in, assigned to the PM to drive clarification.
  > - Yellow: approved scope with mostly clear requirements. A context burst, with the engineer driving requirement clarification and the approach.
  > - Green: let's proceed. A context burst for alignment, then execution.

- Output: the result (BRD, epic or pass), the reason in one or two sentences, the color if it
  passes, and the named person who drives next.
- **A person confirms the result before it is recorded.**
- Record: step `gate`, `move_to` one of `brd`, `epic`, `red`, `yellow`, `green`, and
  `assigned_to` the named person.
- Hand-off: BRD or epic → back to the PM. Red → the PM clarifies, then runs the gate again.
  Yellow or Green → "Next: run the context burst (`singletrack-burst`)."

**`singletrack-burst`** — the context burst.

- `description`: "Align the PM and the builders on requirements, approach and dependencies in
  one pass, before work starts. Use on Yellow and Green requests."
- On Yellow, the engineer drives. On Green, the pass is a short confirmation.
- Output, as one record: confirmed requirements, approach, dependencies, risks, final success
  criteria, and who confirmed each.
- Ends with a "go" from a person. Without the go, the step is recorded but the hand-off does not
  happen.
- Record: step `burst`. No `move_to`.
- Hand-off: "Next: build (`singletrack-build`)."

**`singletrack-build`** — execute.

- `description`: "Build a request from its shared record, in four phases with human stops: scout,
  spec, build, verify. Use after the context burst has a go."
- The four phases: Scout (2–3 strategies with tradeoffs, then **stop** for a person to pick),
  Architect (an exact spec, then **stop** for a go), Coder (execute the spec, one phase at a time,
  run the checks at each gate), Verifier (adversarial check against the success criteria).
- Include these rules from `SINGLETRACK.md` §3 and §2, in the skill's own words, each with its
  quoted anchor:
  - Quote what you cite: "A reference names its source **and quotes the sentence it depends
    on**."
  - Criteria are commands: "at least one criterion must be settleable by a named command."
  - The verdict: "a **PASS/FAIL verdict**, the **evidence** that settles it … and the **commit
    hash** the claim refers to."
  - Cite by identifier: "`INT-G21` survives a file move; `intents/INT-G21.md` does not."
  - Status is position: "Where an intent lives *is* its status."
- Do not include effort modes, thinking directives, model names, "Executor", "Phase 6" or a
  `config.json` with a phase field (`INT-08` §9, criterion 11).
- Record: step `build` with `move_to: building` when the Coder phase starts. Step `verify` with
  the verdict, evidence and commit hash. On PASS, `move_to: done`. On FAIL, no move.
- Hand-off: PASS → "Next: run the retro (`singletrack-retro`)." FAIL → back to Scout or Architect.

**`singletrack-retro`** — retro and process update.

- `description`: "Look back on a delivered request and turn what the team learned into proposed
  edits to the agent instructions or the process. Use after a request is done."
- Steps: what worked, what did not, and what to change.
- Each change is a proposed edit, shown as a diff, to one of:
  - `AGENTS.md` at the repo root. If there is no `AGENTS.md` but there is another agent
    instructions file, propose the edit to that file. Else propose a new `AGENTS.md`.
  - The team's copy of the Singletrack process.
- **A person approves each edit.** Apply only the approved edits.
- Record: step `retro`, with the findings and the list of approved and rejected edits.
- Hand-off: "Done."

## 4. `starter-prompt.md`

Requirements:

- One block of plain text that a person pastes into any chat assistant.
- It runs intake (Section 3.3, `singletrack-intake`) and then the gate and traffic light
  (`singletrack-gate`, with the verbatim rules), in one chat.
- It keeps the record in the chat: at the end of each step, it prints the step as one markdown
  block headed `Record — <step>`, for the PM to save with the ticket.
- If the chat assistant can post to the team's tracker, the prompt asks it to post each record
  block there, and to say so if it cannot.
- No tool names, no file paths, no install steps. `grep -ciE 'mcp|record_step|SKILL\.md'` prints
  `0` (`INT-08` criterion 13). No vendor names.
- 1,500 words or less. `wc -w starter-prompt.md` checks it.
- First line of the file: `# Singletrack starter prompt`. Second line: blank. Third line: "Paste
  everything below the line into any chat assistant." Fourth line: blank. Fifth line: `---`. The
  prompt follows. *(Changed in the Coder phase: with no blank fourth line, markdown reads line 3
  as a heading and shows no line.)*

## 5. `tracker-prompt.md` (exact template, then one example)

```markdown
# Tracker connection prompt

Fill this in once. Save it as `.singletrack/tracker.md` in your repo, or paste it at the start of
a chat. Singletrack then posts each step to your tracker, with the tracker tool your AI assistant
has. Singletrack always keeps its own record too.

    Our tracker: <name>
    Project or queue: <key>
    When Singletrack records a step, also post it to the ticket as: <comment / field / status change>
    Color → <label or field>
    Owner → <assignee>

## Example: Jira

    Our tracker: Jira
    Project or queue: SHOP
    When Singletrack records a step, also post it to the ticket as: a comment, with the step name as the first line
    Color → a label: st-red, st-yellow or st-green
    Owner → the Assignee field
```

## 6. The MCP server

### 6.1 `src/ids.ts`

```ts
export function slugify(title: string): string
export function newRequestId(title: string, now: Date, randomHex: () => string): string
export function defaultRandomHex(): string
```

- `slugify`: lowercase; replace each run of characters outside `a-z0-9` with `-`; trim `-` from
  both ends; cut to 40 characters; trim `-` again. An empty result becomes `request`.
- `newRequestId`: `${YYYY-MM-DD of now, UTC}-${slugify(title)}-${randomHex()}`.
- `defaultRandomHex`: 4 lowercase hex characters from `crypto.randomBytes(2)`.
- `newRequestId` does not check for collisions. `RecordStore` does (Section 6.3).

### 6.2 `src/frontmatter.ts`

```ts
export type Fields = Record<string, string>;
export function writeFrontmatter(fields: Fields, body: string): string
export function readFrontmatter(text: string): { fields: Fields; body: string }
```

- Format: `---\n`, one `key: <JSON string>` line per field, `---\n`, then the body.
  Write each value with `JSON.stringify`, so a value can hold any character on one line.
- `readFrontmatter` parses each line as `key: value` at the first `": "`, then
  `JSON.parse(value)`. A file with no frontmatter returns `{ fields: {}, body: text }`.
- Keys are written in the order given. No YAML library.

`src/skills.ts` also reads `SKILL.md` frontmatter. Those values are plain, not JSON. So
`src/skills.ts` has its own parser: take the text between the first two `---` lines, and split
each line at the first `": "`. Do not use `readFrontmatter` for `SKILL.md`.

### 6.3 `src/record.ts`

```ts
export const STATES = ["intake", "brd", "epic", "red", "yellow", "green", "building", "done"] as const;
export type State = (typeof STATES)[number];
export const STEPS = ["intake", "gate", "burst", "build", "verify", "retro", "note"] as const;
export type Step = (typeof STEPS)[number];

export type ErrorCode =
  | "ROOT_NOT_SET" | "ROOT_NOT_FOUND" | "REQUEST_NOT_FOUND" | "REQUEST_ID_REQUIRED"
  | "TITLE_REQUIRED" | "INVALID_STATE" | "DUPLICATE_REQUEST" | "WRITE_CONFLICT";

export class RecordError extends Error {
  constructor(public readonly code: ErrorCode, message: string)
}

export interface StepInput {
  request_id?: string;
  title?: string;          // required when request_id is absent
  step: Step;
  by: string;
  body: string;
  move_to?: State;
  assigned_to?: string;
}
export interface StepResult { request_id: string; state: State; file: string } // file: path relative to root
export interface StepEntry { n: number; step: Step; at: string; by: string; assigned_to?: string; moved_to?: State; body: string }
export interface Record_ { request_id: string; title: string; state: State; steps: StepEntry[] }
export interface QueueItem { request_id: string; title: string; state: State; assigned_to?: string; last_step: Step; last_at: string }

export class RecordStore {
  constructor(root: string | undefined, opts?: { now?: () => Date; randomHex?: () => string })
  recordStep(input: StepInput): Promise<StepResult>
  getRecord(request_id: string): Promise<Record_>
  listQueue(state?: State): Promise<QueueItem[]>
}
```

**Root check, on every method call (not in the constructor):**

- `root` undefined or empty → `ROOT_NOT_SET`. Message: "SINGLETRACK_ROOT is not set. Set it to
  the absolute path of the folder that holds your .singletrack/ record, in the env block of this
  server's MCP config."
- `root` not an existing directory → `ROOT_NOT_FOUND`, with the path in the message.
- `<root>/.singletrack/` is created on the first `recordStep`. `getRecord` and `listQueue` on a
  root with no `.singletrack/` behave as an empty record: `REQUEST_NOT_FOUND` and `[]`.

**Layout:**

```
<root>/.singletrack/<state>/<request_id>/<NNN>-<step>.md
```

- `NNN` is 3 digits, zero-padded, starting at `001`.
- Step file frontmatter keys, in this order: `step`, `at` (ISO 8601 UTC from `now()`), `by`,
  then `title` (only in `001`), then `assigned_to` and `moved_to` when present.
- **The state comes only from the folder that holds the request.** `moved_to` is history.
  No code reads `moved_to` to find the state. No file has a `state:`, `status:` or `color:` key.

**`recordStep` rules:**

1. `request_id` absent → `step` must be `intake`, else `REQUEST_ID_REQUIRED`. `title` must be a
   non-empty string, else `TITLE_REQUIRED`. Make an ID with `newRequestId`. If a folder with that
   ID exists under any state, make a new one. After 10 tries → `WRITE_CONFLICT`. Create the
   folder under `intake/`.
2. `request_id` present → find it under all states. None → `REQUEST_NOT_FOUND`. More than one →
   `DUPLICATE_REQUEST`.
3. `move_to` present and not in `STATES` → `INVALID_STATE`, and nothing is written.
4. Write the step file with `fs.writeFile(path, text, { flag: "wx" })`. `NNN` is the highest
   existing number plus 1. On `EEXIST`, read the folder again and retry, up to 5 times, then
   `WRITE_CONFLICT`.
5. Then, if `move_to` differs from the current state, `fs.rename` the folder to
   `<root>/.singletrack/<move_to>/<request_id>/`. Create the target state folder first. If the
   target exists → `DUPLICATE_REQUEST`.
6. Return the final state and the step file path relative to `root`.

The server does not check transitions between states. The skills hold those rules, and a person
confirms each move.

**`getRecord`:** find the folder as in rule 2. Read every `NNN-*.md`, sorted by `NNN`. `title`
comes from `001`.

**`listQueue(state?)`:** with no `state`, every request not in `done`. With a `state`, only that
state (including `done`). `assigned_to` is the `assigned_to` of the latest step that has one.
Sort by `STATES` order, then by `last_at` ascending (oldest first).

### 6.4 `src/skills.ts`

```ts
export const FLOW_SKILLS = ["singletrack-intake", "singletrack-gate", "singletrack-burst", "singletrack-build", "singletrack-retro"] as const;
export interface Skill { name: string; description: string; body: string }
export function resolveSkillsDir(): string
export function loadSkills(dir: string): Skill[]
```

- `resolveSkillsDir`: if `SINGLETRACK_SKILLS_DIR` is set, use it. Else
  `path.join(path.dirname(createRequire(import.meta.url).resolve("singletrack-skill/package.json")), "skills")`.
- `loadSkills`: for each name in `FLOW_SKILLS`, read `<dir>/<name>/SKILL.md`. Throw an `Error`
  that names the missing file if one is absent, or if its frontmatter `name` differs from the
  folder name. `body` is the text after the closing `---`, trimmed.

### 6.5 `src/server.ts` and `src/index.ts`

```ts
export function createServer(opts: { root: string | undefined; skills: Skill[]; store?: RecordStore }): McpServer
```

- Uses `McpServer` from `@modelcontextprotocol/sdk/server/mcp.js`. Server info:
  `{ name: "singletrack", version: "2.0.0" }`.
- **Prompts:** for each skill, `registerPrompt(skill.name, { title, description: skill.description },
  ...)`, with **no `argsSchema`**. The message is one `user` text message. Its text is
  `skill.body`. `title`: Intake, Gate, Context burst, Build, Retro.
  *(Changed in the Coder phase. The spec had an optional `request` argument. SDK 1.29 rejects a
  prompt call with no `arguments` when the prompt has an `argsSchema`: `mcp.js:430` runs
  `safeParseAsync(argsObj, request.params.arguments)` on `undefined`. The protocol lets a client
  leave `arguments` out, so a test caught a failure that real clients would hit.)*
- **Tools:** `record_step`, `get_record`, `list_queue`, with `registerTool`. Input schemas in zod,
  which match `StepInput`, `{ request_id: string }` and `{ state?: State }`. Tool descriptions:
  - `record_step`: "Add one step to a request's Singletrack record. With no request_id, starts a
    new request (step must be intake, title required). move_to moves the request to a new state."
  - `get_record`: "Return the full Singletrack record of one request: its state and every step,
    in order."
  - `list_queue`: "List open Singletrack requests with their state, owner and last step. Pass a
    state to see only that state, including done."
- Success: `{ content: [{ type: "text", text: JSON.stringify(result, null, 2) }] }`.
- `RecordError`: `{ isError: true, content: [{ type: "text", text: `${code}: ${message}` }] }`.
  Any other error propagates.
- `src/index.ts`: `loadSkills(resolveSkillsDir())`, then `createServer({ root:
  process.env.SINGLETRACK_ROOT, skills })`, then connect `StdioServerTransport`. On a load error,
  print it to stderr and exit 1. Log only to stderr. stdout belongs to the protocol.

### 6.6 Tests (`node:test`, run through `tsx`)

`test/ids.test.ts`
- `slugify` cases: `"Export Report!"` → `"export-report"`, `"  "` → `"request"`, a 60-character title →
  40 characters or less with no trailing `-`.
- `newRequestId("Export Report", new Date("2026-11-28T12:00:00Z"), () => "3f9a")` →
  `"2026-11-28-export-report-3f9a"`.

`test/record.test.ts` (each test uses a fresh `fs.mkdtemp` folder)
- Round trip: one intake, one note, then `getRecord` returns both in order (`INT-08` criterion 4).
- Position: a gate step with `move_to: "red"`, then `move_to: "green"`; `listQueue()` shows
  `green`; the folder is under `green/`; no file under `.singletrack/` has a line that starts
  with `state:`, `status:` or `color:` (criterion 5).
- Collision: `randomHex` returns `"aaaa"`, `"aaaa"`, `"bbbb"`. Two intakes with one title on one
  date get two different IDs (criterion 14).
- Root: each of the three methods with root `undefined` rejects with code `ROOT_NOT_SET`
  (criterion 14). With a missing path, `ROOT_NOT_FOUND`.
- Errors: `REQUEST_ID_REQUIRED`, `TITLE_REQUIRED`, `INVALID_STATE` (and nothing written),
  `REQUEST_NOT_FOUND`.
- Queue: `done` is left out by default and shown with `listQueue("done")`. `assigned_to` comes
  from the latest step that has one.

`test/server.test.ts` (connect a `Client` with `InMemoryTransport.createLinkedPair()` from
`@modelcontextprotocol/sdk/inMemory.js`)
- `listPrompts` returns exactly the five `FLOW_SKILLS` names (criterion 2).
- `listTools` returns exactly `record_step`, `get_record`, `list_queue` (criterion 3).
- Drift: for each skill, `getPrompt` with no arguments returns text equal to the trimmed body of
  the `SKILL.md` on disk (criterion 6).
- Record block: each of the five `SKILL.md` files contains the Section 3.2 block, byte for byte.
- A tool call with no root returns `isError: true` and text that starts with `ROOT_NOT_SET:`.

## 7. READMEs

### 7.1 `singletrack-skill/README.md`

Sections, in order: what Singletrack is (two or three sentences, the intake flow); the three
layers; install (`npx skills add vlutton/singletrack-skill`, and the manual way: copy a skill
folder into the agent's skills folder); the starter prompt; the record layout (the tree in
Section 6.3, the states, the ID format); the tracker connection prompt; the `haiku` add-on,
marked "optional, for one vendor, outside the five-step flow"; license.

The README may list agents known to load skills only after the Coder checks each one in that
vendor's own docs. `DIS-05` §2 found no primary source for Gemini CLI.

### 7.2 `singletrack-mcp/README.md`

Sections, in order: what the server gives (five prompts, three tools); install with this config,
exactly:

```json
{
  "mcpServers": {
    "singletrack": {
      "command": "npx",
      "args": ["-y", "github:vlutton/singletrack-mcp"],
      "env": { "SINGLETRACK_ROOT": "/absolute/path/to/your/repo" }
    }
  }
}
```

Then: what `SINGLETRACK_ROOT` does and why it has no default; the tools and their inputs; the
error codes; development (`npm install`, `npm test`, `SINGLETRACK_SKILLS_DIR`); license.

## 8. `LICENSE` (both repos)

The standard ISC license text. First line: `ISC License`. Copyright line:
`Copyright (c) 2026 Vince Lutton`.

## 9. Release sequence

| # | Step | Needs the operator's go |
|---|---|---|
| 1 | Build all of Sections 1–8 on `int-08-team-intake` in both repos, with the `file:` dependency. `npm test` passes. | No |
| 2 | The operator reads the five skills and the starter prompt. | Yes, this is the review |
| 3 | Protect the local skill: run `npx skills add ~/Code/singletrack-skill -g` from the branch. Check that the five skills load in a new session. Only then remove `~/.claude/skills/singletrack`. If the `skills` CLI does not take a local path, copy the five folders into `~/.claude/skills/` instead. | Yes |
| 4 | Merge `singletrack-skill` to `main`, push, tag `v2.0.0`, push the tag. | Yes |
| 5 | In `singletrack-mcp`, set the dependency to `github:vlutton/singletrack-skill#v2.0.0`. Run `npm install` and `npm test`. | No |
| 6 | Merge `singletrack-mcp` to `main` and push. | Yes |
| 7 | Smoke test from a clean folder: `npx @modelcontextprotocol/inspector --cli npx -y github:vlutton/singletrack-mcp --method prompts/list` lists the five prompts. Confirm the `--cli` flags against Inspector `2.17.0` first. | No |
| 8 | Run every `INT-08` success criterion. Write the verdict with evidence and commit hashes. | No |

## 10. Where the Coder can get stuck

- **`resolve("singletrack-skill/package.json")` fails.** The cause is an `exports` field in
  `singletrack-skill/package.json`. Section 2.1 forbids it.
- **`file:` dependency and stale text.** With `file:`, npm makes a symlink, so edits in
  `singletrack-skill` show at once. After step 5, edits need a new tag.
- **`prepare` on install from GitHub.** npm installs dev dependencies to run `prepare`, so
  `typescript` must stay in `devDependencies`, not move out.
- **stdout.** Any `console.log` in the server breaks the stdio protocol. Use `console.error`.
- **`fs.rename` across devices.** The source and the target are both under
  `<root>/.singletrack/`, so they are on one device. Do not move a request outside it.
- **The record block test fails on whitespace.** Copy Section 3.2 exactly, with LF line endings.
  The test compares bytes.
