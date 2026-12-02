# DIS-05 — Discovery for INT-08: team intake skills and MCP server

Scout pass for `INT-08`, 2026-11-28. Scope: `singletrack-mcp`, `singletrack-skill`, the
operator's local install, and the install page on `singletrack-work`.

**STOPSHIP:** this report ends with three strategies. The Architect does not start until the
operator picks one.

## 1. What exists today

### `singletrack-mcp`

- One commit: `8eeaad1` (2026-05-18), "feat: initial release of Singletrack MCP Prompt Server".
- One source file, `src/index.ts`, 94 lines. It uses the low-level `Server` class with
  `ListPromptsRequestSchema` and `GetPromptRequestSchema`. It has **no tools** and declares only
  `capabilities: { prompts: {} }`.
- The prompt text is a string constant, `SINGLETRACK_INSTRUCTIONS`, at `src/index.ts:9`. It ends:
  "set active state to Phase 1: Scout". The site fixed that defect in `0b3a90a`. This copy was
  never fixed.
- `@modelcontextprotocol/sdk` resolves to `1.29.0`. No test framework, no test script.
- `build/` is in `.gitignore`. `package.json` has `"prepare": "npm run build"`. That is how
  `npx -y github:vlutton/singletrack-mcp` works: npm clones the repo, installs dev
  dependencies, and runs `prepare`.
- `npm view @singletrack/mcp-server` returns 404. The package was never published.

### `singletrack-skill`

- Two commits: `948ddd4` (2026-05-18) and `cbec392` (2026-05-27, "Add haiku companion skill").
- Root `SKILL.md`, 81 lines: the old five-phase protocol. It has "Effort Mode", "Thinking
  Directive", "The Executor", "Phase 6", a `blueprints/` folder (the site and
  `SINGLETRACK.md` use `specs/`), and a typed `current_phase` field in
  `.singletrack/config.json`. That typed field breaks the `INT-05` rule "Status Is Position,
  Never a Typed Field". It also ends at "Phase 1: Scout".
- `skills/haiku/SKILL.md`, 140 lines. It is Claude-specific by design: it runs
  `claude --model claude-haiku-4-5 -p`.
- `README.md` tells users to install from `github:your-org/singletrack-skill`. That is a
  placeholder that was never filled in.
- No `package.json`, no `LICENSE`.

### The operator's local install

- `~/.claude/skills/singletrack` is a separate **git clone** of `singletrack-skill`. Its remote
  is `https://github.com/vlutton/singletrack-skill.git`.
- **Blast radius:** when the root `SKILL.md` is removed (`INT-08` §9) and that clone pulls, the
  operator's own `singletrack` skill stops loading. The skills under `skills/` are not found
  there, because Claude Code reads `~/.claude/skills/<name>/SKILL.md` and does not search
  subfolders.
- `~/.claude/skills/singletrack-multi` is a separate skill. `INT-08` does not touch it.

### The site's install page (`singletrack-work/src/pages/docs/installation.md`)

- It says the MCP server "exposes tools and slash-command integration". The server has no
  tools. `INT-07` retires this page.
- It installs the skill by `git clone` or symlink into each agent's skills folder, one agent
  at a time.

## 2. Outside facts that bear on the design

- **Agent Skills is an open standard.** Anthropic published it and then donated it to the
  Agentic AI Foundation. The format is a folder with a `SKILL.md`. Sources:
  [agentskills.io](https://agentskills.io/),
  [Anthropic: donating Agent Skills to the AAIF](https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation).
- **Which agents load it.** Secondary sources name Codex CLI, GitHub Copilot and Cursor. I
  found no primary source for Gemini CLI. The Architect must check each vendor's own docs
  before the README lists a tool (`INT-08` §7 already makes the list optional).
  Source: [DEV: SKILL.md goes multi-ecosystem](https://dev.to/nathanielc85523/skillmd-goes-multi-ecosystem-how-the-agent-skills-standard-jumped-from-anthropic-to-openai-and-3oeg).
- **One install command for many agents.** Vercel's open-source `skills` CLI runs
  `npx skills add <owner>/<repo>`. It finds the skills in a repo, detects the agents on the
  computer, and installs to each one. `npm view skills` shows version `1.9.1`, "The open agent
  skills ecosystem". This removes the per-agent clone and symlink steps.
  Sources: [vercel-labs/skills README](https://raw.githubusercontent.com/vercel-labs/skills/HEAD/README.md),
  [Vercel docs: Agent Skills](https://vercel.com/docs/agent-resources/skills).
- **The MCP Inspector has a CLI mode.** `@modelcontextprotocol/inspector` is at `2.17.0` on
  npm. `INT-08` criteria 2 and 3 depend on `--cli`. The Architect confirms the exact flags
  against `2.17.0`.

## 3. Problems in INT-08 that the Scout found

`SINGLETRACK.md`: "If you find a conflict during the Scout phase, you must suggest an update to
the Intent before proceeding." Five items:

1. **The default storage root is wrong for chat apps.** `INT-08` §5 says the default is "the
   current folder". A chat app that runs a local MCP server starts it with a working folder the
   user did not choose, often `/` or the app's own folder. **Proposed change:** no default.
   If `SINGLETRACK_ROOT` is not set, `record_step` returns an error that tells the user how to
   set it. `get_record` and `list_queue` do the same.
2. **Request IDs collide.** Two PMs on two branches who both run an intake both get
   `REQ-07`. **Proposed change:** the ID is the date plus a slug plus four random hex
   characters, for example `2026-11-28-export-report-3f9a`. Do not use a counter.
3. **Owner is not the same as color.** `INT-08` §3 makes the color a position. The owner is a
   named person and should not become a folder. **Proposed change:** the traffic light rules
   give the role (Red → PM, Yellow → engineer, Green → engineer). The step file that set the
   color names the person. `list_queue` reads the latest step. No file holds an `owner:`
   field that a later step must update.
4. **The gate has states that are not colors.** BRD and epic results are not Red, Yellow or
   Green. **Proposed change:** the positions are `.singletrack/intake/`, `brd/`, `epic/`,
   `red/`, `yellow/`, `green/`, `building/`, `done/`. A request moves between them and keeps
   its folder name, by the `INT-05` rule "Never Rename on Completion".
5. **The `haiku` skill names a vendor.** `INT-08` criterion 8 runs only on
   `skills/singletrack-*`, so `skills/haiku` passes. That is correct, because the blog post
   needs it. **Proposed change:** the README marks `haiku` as an optional add-on for one
   vendor, outside the five-step flow.

## 4. Strategies

The main decision is how the MCP server gets the skill text. `INT-08` requires "one source of
truth for the text", and `npx -y github:vlutton/singletrack-mcp` must keep working.

**Rejected: git submodule.** npm does not clone submodules when it installs from a git URL.
So `npx -y github:...` would build without the skills. A submodule works only with npm
publishing, which `INT-08` puts out of scope.

### Strategy A — Git dependency (recommended)

`singletrack-skill` gets a small `package.json` (name, version, `files: ["skills",
"starter-prompt.md", "tracker-prompt.md"]`). `singletrack-mcp` lists it as a dependency:
`"singletrack-skill": "github:vlutton/singletrack-skill#v2.0.0"`. At startup, the server
reads the five `SKILL.md` files from `node_modules/singletrack-skill/skills/`.

- **Single source:** yes. The text exists in one repo. Prompts and skills cannot drift.
  Criterion 6 becomes a test that each prompt equals its file.
- **Install:** `npx -y github:vlutton/singletrack-mcp` works. npm fetches the dependency.
- **Skills install:** `npx skills add vlutton/singletrack-skill`.
- **Cost:** a text change needs a tag in `singletrack-skill` and a version bump in
  `singletrack-mcp`. A `#main` pin removes that step but makes installs unrepeatable.
- **Risk:** low. npm git dependencies are a stable feature.

### Strategy B — Committed copy with a drift check

`singletrack-mcp` holds a copy of `skills/` in its own tree. `npm run sync-skills` copies it
from a local clone of `singletrack-skill`. A CI job fails if the copy differs from
`singletrack-skill` at `main`.

- **Single source:** in name only. There are two copies, and CI catches drift after the fact.
- **Install:** works, with no dependency.
- **Cost:** every text change needs two commits in two repos. CI needs network access to the
  second repo.
- **Risk:** medium. This is the shape that `INT-05` and `INT-06` warn about: the same fact in
  two places, kept true by a check that someone must keep running.

### Strategy C — One repo

The server moves into `singletrack-skill`: root `package.json`, `src/`, `skills/`,
`starter-prompt.md`. `singletrack-mcp` becomes a thin package that depends on it, or it is
archived with a README that points to the new repo.

- **Single source:** yes, by construction. One commit changes the text and the server.
- **Install:** `npx -y github:vlutton/singletrack-skill` and
  `npx skills add vlutton/singletrack-skill`.
- **Cost:** it reverses the operator's 2026-11-28 choice to rebuild both repos. Old configs
  that run `github:vlutton/singletrack-mcp` keep working only if the thin package stays.
- **Risk:** low technically. The `skills` CLI must ignore the server files at the repo root.
  The Architect checks this.

### Comparison

| | A: git dependency | B: committed copy | C: one repo |
|---|---|---|---|
| One source of text | Yes | No, with a check | Yes |
| Keeps both repos | Yes | Yes | One becomes a shim |
| Commits for one text change | 2 (tag, bump) | 2 (edit, sync) | 1 |
| Old MCP install line works | Yes | Yes | Only with the shim |
| New failure modes | Pin left stale | Copy drifts | `skills` CLI sees server files |

**Recommendation: A.** It keeps the operator's two-repo choice and the old install line. It
also gets one source of text without a check that someone must keep running.

## 5. For every strategy: protect the operator's local skill

Before the root `SKILL.md` is deleted, the operator's `~/.claude/skills/singletrack` clone
must change. The Architect writes this as step 1 of the plan:

1. Install the new skills with `npx skills add vlutton/singletrack-skill -g`.
2. Check that the five new skills load.
3. Then remove or repoint `~/.claude/skills/singletrack`.

The plan does not run `git pull` in that clone before step 2 passes.

## 6. Decisions for the operator

1. **The strategy:** A, B or C.
2. **The five changes to `INT-08` in §3:** accept all five, or name the ones to drop.
