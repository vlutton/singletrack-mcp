# Singletrack MCP server

A Model Context Protocol server for the Singletrack intake flow. It gives any MCP app the five
Singletrack steps as prompts, and three tools that keep each request's record and the intake
queue.

More at [singletrack.work](https://singletrack.work). The skills live in
[`singletrack-skill`](https://github.com/vlutton/singletrack-skill).

## What it gives

**Prompts.** The text of each prompt is the matching `SKILL.md` from `singletrack-skill`, so the
two cannot drift. The prompts take no arguments. Pick one, then type your request.

| Prompt | Step |
|---|---|
| `singletrack-intake` | Idea and clarification, with the PM intent coach |
| `singletrack-gate` | Gate 1 and the traffic light |
| `singletrack-burst` | Context burst |
| `singletrack-build` | Scout, spec, build, verify, with human stops |
| `singletrack-retro` | Retro and process update |

**Tools.**

| Tool | Input | Does |
|---|---|---|
| `record_step` | `step`, `by`, `body`; `request_id` (or `title` for a new request); optional `move_to`, `assigned_to` | Adds one step to a request's record. With no `request_id`, starts a new request in `intake`. |
| `get_record` | `request_id` | Returns the request's state and every step, in order. |
| `list_queue` | optional `state` | Lists open requests with state, owner and last step. `done` shows only when you ask for it. |

Steps: `intake`, `gate`, `burst`, `build`, `verify`, `retro`, `note`.
States: `intake`, `brd`, `epic`, `red`, `yellow`, `green`, `building`, `done`.

## Install

Add this to your app's MCP config:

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

Node.js 20 or later.

### `SINGLETRACK_ROOT`

The folder that holds your `.singletrack/` record, usually the root of your repo. The server
creates `.singletrack/` on the first step.

It has **no default**. An app can start the server in a folder that you did not choose, and a
record written there is lost. If it is not set, every tool returns `ROOT_NOT_SET` with these
instructions. The prompts still work without it.

## The record

```
.singletrack/<state>/<request-id>/<NNN>-<step>.md
```

A request's state is the folder that holds it. No file stores the state. A request moves between
state folders and keeps its ID, for example `2026-11-28-saved-carts-3f9a`.

## Error codes

Each error comes back as a tool result with `isError: true` and text that starts with the code.

| Code | Meaning |
|---|---|
| `ROOT_NOT_SET` | `SINGLETRACK_ROOT` is not set. |
| `ROOT_NOT_FOUND` | `SINGLETRACK_ROOT` is not an existing folder. |
| `REQUEST_NOT_FOUND` | No request has this ID. |
| `REQUEST_ID_REQUIRED` | A step other than `intake` needs a `request_id`. |
| `TITLE_REQUIRED` | A new request needs a `title`. |
| `INVALID_STATE` | `move_to` or `state` is not one of the states. |
| `DUPLICATE_REQUEST` | The request is in more than one state folder. |
| `WRITE_CONFLICT` | The server could not get a free ID or step number. Try again. |

## Development

```bash
npm install
npm test
```

`SINGLETRACK_SKILLS_DIR` points the server at a local `skills/` folder instead of the installed
`singletrack-skill` package.

## License

[ISC](LICENSE)
