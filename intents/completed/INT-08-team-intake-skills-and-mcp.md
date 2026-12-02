# INT-08 — Team intake skills and MCP server

## Objective

Rebuild `singletrack-skill` and `singletrack-mcp` so that a product team can run the
Singletrack intake flow in any AI tool: intake, gate, traffic light, context burst, build,
retro.

The flow ships in three layers. A team uses the most capable layer that its tools support:

1. **Skills.** One `SKILL.md` for each step, in the open Agent Skills format.
2. **MCP server.** Prompts for each step, and tools that keep the record and the intake queue.
3. **Starter prompt.** One block of plain text that runs an intake in any chat assistant.

Nothing in the three layers depends on one AI vendor or one task tracker.

## Business Context

The operator built Singletrack to take requests from product managers and deliver them with
AI agents. The new site (`INT-07`, in `singletrack-work`) describes that flow. Its
`/get-started` page must lead to tools that a reader can install. Today it cannot:

- `singletrack-skill` holds the old five-phase developer protocol. The operator said on
  2026-11-28 that it is stale. Its root `SKILL.md` uses "Executor", which the rest of the
  site does not use.
- `singletrack-mcp` serves one prompt, `singletrack`, from a string constant in
  `src/index.ts:9`. It has no tools.
- `@singletrack/mcp-server` is not on npm. `npm view @singletrack/mcp-server` returns 404 on
  2026-11-28.

The operator's own team uses an internal tracker at work. Other teams use Jira, Linear or nothing.
So the flow must reach any tracker without code for one tracker.

## Functional Requirements

### 1. Five skills, one for each step

Each skill is a folder with a `SKILL.md`. The frontmatter has `name` and `description` only,
so that any tool that reads the Agent Skills format can load it.

| Skill | Step | Output |
|---|---|---|
| `singletrack-intake` | Idea and clarification. The PM intent coach asks for the artifacts that already exist, scouts the system and past work, and proposes requirements with edge cases. The PM steers and confirms. | The intent |
| `singletrack-gate` | Gate 1 and traffic light. The gate returns one of three results: BRD (back to the PM), epic (an HLD is requested), or pass. A request that passes gets a color and an owner. | The gate result, the color, the owner |
| `singletrack-burst` | Context burst. One alignment pass on requirements, approach and dependencies. On Yellow, the engineer drives. | The shared record that the agents build against |
| `singletrack-build` | Execute. The refreshed Scout → Architect → Coder → Verifier protocol. | The work, and a verdict with evidence and a commit hash |
| `singletrack-retro` | Retro and process update. It proposes edits to the agent instructions, to the Singletrack process, or to both. | Proposed edits. A person approves each one. |

The gate and traffic light rules are the ones on the site, in `INT-07` Section 6, "How it
works", steps 2 and 3. The skills quote them. They do not restate them in new words.

### 2. Every step writes to the record

All five skills follow one shared rule. Each step writes its output to the request's record
before the skill hands off. A skill that cannot write to the record stops and says so.

### 3. Default record: markdown files

With no tracker connected, the record is markdown in the team's repo, under `.singletrack/`.

- Each request has one folder. Each step adds one file to it.
- **The state is position, not a field.** This follows the `SINGLETRACK.md` rule: "Status Is
  Position, Never a Typed Field." The states are `intake`, `brd`, `epic`, `red`, `yellow`,
  `green`, `building` and `done`. Each state is a folder under `.singletrack/`. A request moves
  between them and keeps its folder name.
- **The request ID** is the date, a slug and four random hex characters, for example
  `2026-11-28-export-report-3f9a`. It is not a counter, because two PMs on two branches would get
  the same number. Before the store uses an ID, it checks every state folder. If the ID exists,
  it picks a new suffix.
- **The owner is not a folder.** The traffic light rule gives the role (Red → PM, Yellow →
  engineer, Green → engineer). The step that set the color names the person. No file holds an
  owner field that a later step must update.
- `list_queue` derives the queue from the folders and the latest step. No index file exists.

*(Changes 1–4 above came from `DIS-05` §3. The operator accepted them on 2026-11-28.)*

### 4. Any tracker, through a connection prompt

Singletrack ships **no code for any tracker**. It ships a **tracker connection prompt**, a
template that a team fills in once:

```
Our tracker: <name>
Project or queue: <key>
When Singletrack records a step, also post it to the ticket as: <comment / field / status change>
Color → <label or field>
Owner → <assignee>
```

- The skills read the filled-in prompt. If the team's agent has a tool for that tracker, the
  skill uses that tool to post each step. It always writes the markdown record too.
- If no prompt is filled in, the skills use markdown only.
- The repos give one filled-in example for Jira. They do not give one for any internal tool.

### 5. MCP server

The rebuilt `singletrack-mcp` gives:

- **Prompts:** `singletrack-intake`, `singletrack-gate`, `singletrack-burst`,
  `singletrack-build`, `singletrack-retro`. The text of each prompt comes from the matching
  `SKILL.md`, so the two cannot drift.
- **Tools:**
  - `record_step` adds a step to a request's record.
  - `get_record` returns the full history of one request.
  - `list_queue` returns open requests by color and owner.
- **Storage root:** the environment variable `SINGLETRACK_ROOT` sets the folder that holds
  `.singletrack/`. There is no default, because a chat app can start the server in a folder
  that the user did not choose. If it is not set, each tool returns an error that tells the
  user how to set it. The prompts still work without it.
- It replaces the old `singletrack` prompt and the string constant in `src/index.ts`.

### 6. Starter prompt

One file, `starter-prompt.md`, that runs an intake from the first idea through the gate and
traffic light, in a chat with no skills and no MCP. It writes the record into the chat as
markdown, for the PM to copy into the ticket. `/get-started` on the site uses this file.

**The PM picks the chat assistant.** The operator decided on 2026-11-28 that PMs can use any
chat assistant they want. So the starter prompt is the PM's guaranteed path. It must work
without a tool call, a file upload or an install. The skills and the MCP server add to it.
They do not replace it.

If the PM's chat assistant has a tool for the team's tracker, the starter prompt asks it to
post the record there, by the rules in the tracker connection prompt (Section 4).

### 7. Tool neutrality

- The skills, prompts, tool descriptions and starter prompt name no AI vendor and no AI model.
- The `haiku` skill is the one exception. The README marks it as an optional add-on for one
  vendor, outside the five-step flow.
- The retro writes to `AGENTS.md` by default. If a repo has no `AGENTS.md` but has another
  agent instructions file, the retro proposes an edit to that file.
- The README may list tools that are known to work. A list is not a requirement.

### 8. Nothing internal goes into either repo

Both repos are public (`gh repo view` on 2026-11-28 shows `"visibility":"PUBLIC"`). So:

- No internal tool name, internal project name, internal document or monetary figure goes
  into a file **or into a commit message**.
- The operator's work tracker connection prompt stays outside both repos.

### 9. The old content is retired

- `singletrack-skill`: the root `SKILL.md` and its five-phase protocol go away. The phase
  rules and the `INT-05` rules move into `singletrack-build`. The effort modes and the model
  advice are stale and are deleted. The operator decided this on 2026-11-28. The `skills/haiku` companion stays, because the blog
  post on the site links to it.
- `singletrack-mcp`: the `singletrack` prompt goes away.
- Each README describes the new flow and the three layers.

### 10. One license

Both repos use the ISC license. The operator decided this on 2026-11-28. Today
`singletrack-mcp/package.json` says `"license": "ISC"`, but neither repo has a `LICENSE`
file. Each repo gets one.

## Repository split

| Repo | Holds |
|---|---|
| `singletrack-skill` | The five skill folders, the tracker connection prompt template, `starter-prompt.md` |
| `singletrack-mcp` | The MCP server, which reads its prompt text from the skills |
| `singletrack-work` | The site only (`INT-07`) |

`singletrack-mcp` gets the skill text through a git dependency on `singletrack-skill`,
pinned to a tag. The operator chose this on 2026-11-28 (`DIS-05` §4, Strategy A: "At startup,
the server reads the five `SKILL.md` files from `node_modules/singletrack-skill/skills/`.").

## Dependencies

- **`INT-07` waits for this intent.** `/get-started` step 1 needs the install steps from here.
- **No dependency the other way.** This intent can ship before the site changes.

## Out of scope

- A hosted MCP server. A local server works only with apps that run MCP servers on the user's
  computer. A PM in a browser chat uses the starter prompt (Section 6). Only some browser chat
  apps can connect to a hosted server, so a hosted server would not reach every PM. It is a
  possible later intent. The Scout records the options.
- Tracker-specific code, including for Jira.
- A sign-up, an interest list, or any paid tier (`INT-07` Section 9).
- Publishing to npm. The Scout says if install from GitHub is enough for the first release.

## Open Questions

None. Settled on 2026-11-28: PMs use any chat assistant, with the starter prompt as their
path (Section 6). The effort modes and the model advice are deleted (Section 9). Both repos
use ISC (Section 10).

## Success Criteria

Run each command from the root of the repo it names.

1. **The server builds.** In `singletrack-mcp`, `npm run build` exits 0.
2. **The five prompts are listed.** In `singletrack-mcp`,
   `npx @modelcontextprotocol/inspector --cli node build/index.js --method prompts/list`
   lists exactly `singletrack-intake`, `singletrack-gate`, `singletrack-burst`,
   `singletrack-build` and `singletrack-retro`.
3. **The three tools are listed.** The same command with `--method tools/list` lists exactly
   `record_step`, `get_record` and `list_queue`.
4. **The record round-trips.** In `singletrack-mcp`, `npm test` exits 0. It includes a test
   that calls `record_step` twice and `get_record` once, against a temporary folder, and checks
   that both steps come back in order.
5. **The queue is position.** The same `npm test` includes a test that changes a request's
   color and checks that `list_queue` returns the new color. The test also checks that no file
   under `.singletrack/` holds a `color:` or `status:` field.
6. **Prompts and skills do not drift.** The same `npm test` includes a test that compares the
   text of each prompt with the body of the matching `SKILL.md`.
7. **The five skills exist and load.** In `singletrack-skill`,
   `for s in intake gate burst build retro; do head -5 skills/singletrack-$s/SKILL.md | grep -q "^name: singletrack-$s$" || echo BAD $s; done`
   prints nothing.
8. **No vendor lock.** In `singletrack-skill`,
   `grep -rliE 'claude|anthropic|openai|gpt-|gemini' skills/singletrack-* starter-prompt.md`
   prints nothing.
9. **No tracker code.** In `singletrack-mcp`, `grep -rliE 'jira|linear' src/` prints nothing.
10. **Nothing internal.** The operator gives the Verifier a list of internal names, kept
    outside both repos. For each name, `git log -p --all | grep -ic '<name>'` prints `0` in
    both repos.
11. **The old protocol is gone.** In `singletrack-skill`, `test ! -e SKILL.md` exits 0, and
    `grep -rliE 'Executor|effort mode|thinking directive' skills/singletrack-*` prints nothing.
12. **One license.** In each repo, `head -1 LICENSE` prints `ISC License`.
13. **The starter prompt needs no tools.** `grep -ciE 'mcp|record_step|SKILL\.md' starter-prompt.md`
    in `singletrack-skill` prints `0`.
14. **IDs do not collide and the root is required.** The same `npm test` includes a test that
    gives the store a random source that returns the same suffix twice. The second request
    still gets a new ID, because the store checks every state folder before it uses an ID. It
    also includes a test that calls each tool with no `SINGLETRACK_ROOT` and gets the error
    code `ROOT_NOT_SET`.
