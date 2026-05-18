# Singletrack MCP Server

A production-grade Model Context Protocol (MCP) server that exposes the **Singletrack** execution framework instructions as a native prompt.

## Overview

Singletrack is an execution engine specializing in Intent-Driven Problem Solving. This server allows any MCP-compatible agent (like Claude Code, Cursor, or IDE extensions) to pull in the full, raw text of the Singletrack framework instructions using the prompt name `"singletrack"`.

## Installation

### Local Development

1. Clone this repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the project:
   ```bash
   npm run build
   ```

## Configuration

To use this server globally in your terminal orchestrator or IDE (e.g., Claude Code, Cursor), add the following to your MCP configuration file:

```json
"mcpServers": {
  "singletrack": {
    "command": "npx",
    "args": ["-y", "@singletrack/mcp-server"]
  }
}
```

If you are running it from a local path, use:

```json
"mcpServers": {
  "singletrack": {
    "command": "node",
    "args": ["/absolute/path/to/singletrack-mcp/build/index.js"]
  }
}
```

## Features

### Prompts

- **singletrack**: Returns the full, raw text of the Singletrack framework instructions. This prompt enforces structural rigor through a 5-phase "Agentic Handshake":
  1. **Product Manager** (Intents)
  2. **Scout** (Discovery)
  3. **Architect** (Blueprints)
  4. **Executor** (Plans & Artifacts)
  5. **Verifier** (Validation)

## License

ISC
