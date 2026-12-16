# Braintrust for Grok Build desktop and Cursor

> **This repository is generated.** It is built from
> [braintrustdata/braintrust-coding-agent-plugins](https://github.com/braintrustdata/braintrust-coding-agent-plugins).
> Make changes there; releases publish the generated plugin to this repository.

The `braintrust` plugin connects Grok Build desktop and Cursor to
[Braintrust](https://braintrust.dev). It registers the Braintrust MCP server and
adds hooks that trace agent sessions. This repository also contains the
Braintrust VS Code extension for Grok Build desktop.

## Prerequisites

- A [Braintrust account](https://braintrust.dev)
- [Grok Build desktop](https://docs.grok.com/build/agents-window) or Cursor (desktop or legacy CLI)
- The [Braintrust CLI](https://docs.braintrust.dev/reference/cli/quickstart), for tracing

## Install from the marketplace

Use `/add-plugin` and search for **Braintrust**, or install from the
[Cursor Marketplace](https://cursor.com/marketplace). The plugin adds:

- The Braintrust MCP server at `https://api.braintrust.dev/mcp`, which uses OAuth
- Tracing hooks that forward session events to `bt trace hook`

MCP and tracing authenticate separately. OAuth authorizes the MCP server, and
`bt login` authenticates tracing.

## Connect to MCP in Cursor

The first time Cursor connects to the Braintrust MCP server, it prompts you to
authorize Braintrust with OAuth. After you authorize, confirm that the server
appears in Cursor's MCP settings, then ask Cursor to list your Braintrust
projects.

### Use an API key or a different deployment

The plugin's MCP server always connects to `https://api.braintrust.dev/mcp` with
OAuth. To authenticate with an API key or connect to a different Braintrust
deployment, turn off the plugin's Braintrust server in Cursor's MCP settings and
add your own entry to `mcp.json`:

```json
{
  "mcpServers": {
    "braintrust": {
      "url": "https://api.braintrust.dev/mcp",
      "headers": {
        "Authorization": "Bearer ${env:BRAINTRUST_API_KEY}"
      }
    }
  }
}
```

Make sure `BRAINTRUST_API_KEY` is available in Cursor's environment. Replace the
URL to use a different deployment, or omit `headers` to authorize with OAuth.
Keep only one Braintrust server enabled.

### The Braintrust extension in Cursor

The Braintrust extension in Cursor's Extensions panel does not register an MCP
server in Cursor, because Cursor can drop the `Authorization` header from
servers that extensions register. Use the plugin or an `mcp.json` entry instead.
You can disable the extension.

## Connect to MCP in Grok Build desktop

The Braintrust VS Code extension registers the MCP server with the
`BRAINTRUST_API_KEY` from the app's environment. Set `BRAINTRUST_API_URL` to
connect to a different Braintrust deployment. Use either the extension or the
plugin for MCP so that Braintrust is registered only once.

## Set up tracing

Authenticate and enable tracing:

```bash
bt login
bt trace install grok-build-desktop --project my-coding-agent
```

Setup uses Git to install or refresh the local `braintrust` plugin from the latest
published [distribution](https://github.com/braintrustdata/braintrust-cursor-extension),
configures hooks for desktop and legacy Cursor, and saves the tracing
configuration in `~/.cursor/braintrust.json`. Reload the desktop window after
setup.

Use `--profile` or `--org` to select a different Braintrust account or
organization.

If Git is not on `PATH`, `bt trace install` and `bt trace update` install the
plugin bundled with your `bt` build and warn that it may be older than the
latest published version. Install Git and run `bt trace update grok-build-desktop`
to get the latest version. Other download failures keep the existing
installation.

### How hooks run

Grok Build desktop and legacy Cursor share the same plugin and hook
configuration. Hooks invoke `bt trace hook`, so `bt` must be on the app's `PATH`.

`bt trace install grok-build-desktop` also installs user hooks in
`~/.cursor/hooks.json`. These hooks keep tracing working when third-party plugin
imports are disabled or when a marketplace installation takes precedence over
the local plugin. Plugin hooks skip events that the user hooks capture.

For the unified Grok Build CLI (`grok`), use the
[Grok Build TUI integration](https://github.com/braintrustdata/braintrust-grok-plugin).

## Data handling

Tracing sends Cursor's available session, prompt, response, and tool information
to Braintrust. Depending on what Cursor provides, this can include prompts,
assistant responses, tool inputs and results, and session metadata. Transcript
imports contain less information than live tracing and may omit tool details.

Captured content can include confidential instructions, file contents, or
secrets. The plugin does not redact content locally. Configure Braintrust's
content-redaction controls before enabling tracing, and don't trace content
that must not be sent to Braintrust.

## Usage and cost reporting

Cursor reports aggregate token usage for each turn. The turn span holds that
usage once. When the turn closes, the span includes `metadata.model` if its
observed model activity identifies a single model. Turns with mixed or unknown
models retain their token totals with `metadata.token_usage_model_status` set
to `mixed` or `unknown`. Braintrust can estimate cost when its pricing
recognizes the model.

To report Cursor token usage and estimated cost by model, query the turn spans
using `metadata.token_usage_scope`:

```sql
SELECT metadata.model AS model,
       sum(metrics.prompt_tokens) AS prompt_tokens,
       sum(metrics.completion_tokens) AS completion_tokens,
       sum(metrics.tokens) AS tokens,
       sum(estimated_cost()) AS estimated_cost
FROM project_logs('my-coding-agent')
WHERE created > now() - interval 7 day
  AND metadata.token_usage_scope = 'turn'
GROUP BY metadata.model
```

The null model group includes mixed-model turns and turns with unknown model
attribution.

## Additional root metadata

Add a JSON object to the root span of every Cursor session:

```bash
bt trace install grok-build-desktop --project my-coding-agent \
  --additional-metadata '{"team":"platform","environment":"dev"}'
```

Standard session metadata takes precedence if keys conflict.

## Root-span tags

Use repeatable `--tag` options for filterable tags on root spans:

```bash
bt trace install grok-build-desktop --tag ci --tag release-validation
bt trace run cursor --tag ci
bt trace import grok-build-desktop SESSION_ID --tag historical-import
```

## One-off runs and transcript import

```bash
bt trace run --project my-coding-agent cursor
bt trace import grok-build-desktop SESSION_ID
bt trace import grok-build-desktop SESSION_ID --attach
```

`run` traces one legacy Cursor CLI invocation. Import reads a saved Cursor-format
transcript, and `--attach` follows it until Ctrl-C. Imports include
conversation text and the final recorded turn status. They omit tool activity
and usage, and session timing may be approximate. Cursor may retain only the
latest turn in a transcript.

Managed runs use the legacy Cursor CLI and require an interactive terminal.
If `agent` now points to the unified Grok Build TUI, set `CURSOR_BIN` to a legacy
Cursor CLI executable before using `bt trace run cursor`.

## Manage tracing

`cursor` remains an alias for `grok-build-desktop` in tracing setup,
management, and transcript import commands. Both use `~/.cursor/braintrust.json`.

```bash
bt trace doctor grok-build-desktop
bt trace status
bt trace update grok-build-desktop
bt trace disable grok-build-desktop
```

For repository-scoped tracing, see the [daemon configuration guide](https://github.com/braintrustdata/braintrust-coding-agent-plugins/blob/main/bt-daemon/README.md#project-scoped-tracing).
