# Braintrust tracing for Grok Build desktop and Cursor

> **This repository is generated.** It is built from
> [braintrustdata/braintrust-coding-agent-plugins](https://github.com/braintrustdata/braintrust-coding-agent-plugins).
> Make changes there; releases publish the generated plugin to this repository.

Connect Grok Build desktop or Cursor to [Braintrust](https://braintrust.dev) through MCP and trace
agent sessions with the `braintrust` plugin. The same repository also contains
the Braintrust VS Code extension for Grok Build desktop.

## Prerequisites

- A [Braintrust account](https://braintrust.dev)
- [Grok Build desktop](https://docs.grok.com/build/agents-window) or Cursor (desktop or legacy CLI)
- The [Braintrust CLI](https://docs.braintrust.dev/reference/cli/quickstart)
- A Braintrust API key to use the MCP server

## Install from the marketplace

Use `/add-plugin` and search for **Braintrust**, or install from the
[Cursor Marketplace](https://cursor.com/marketplace). The plugin registers the
Braintrust MCP server and tracing hooks. For tracing, install and authenticate
the `bt` CLI, then run `bt trace install grok-build-desktop --project my-coding-agent`.

The Braintrust MCP server uses `https://api.braintrust.dev/mcp`. Configure its
`BRAINTRUST_API_KEY` variable in Cursor's plugin settings. MCP access and tracing
use separate authentication: `bt login` authenticates the tracing CLI.

The VS Code extension for Grok Build desktop reads `BRAINTRUST_API_KEY` from the app's
environment. Use either the extension or the plugin for MCP to avoid registering
Braintrust twice.

## Connect to MCP in Cursor

If you previously installed the Braintrust extension in Cursor's Extensions panel,
use the **Braintrust Marketplace plugin** and set `BRAINTRUST_API_KEY` in its plugin
settings. Cursor can drop the API key from connections registered by the extension.
You can disable the extension in Cursor after switching.

For a custom endpoint or a manually configured connection, add a Braintrust server in
Cursor's MCP settings. For API-key authentication, use this entry in `mcp.json` and
make sure `BRAINTRUST_API_KEY` is available in Cursor's environment. Replace the URL
if you use a different Braintrust deployment.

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

Use one MCP installation. Confirm that the Braintrust server appears in Cursor's
MCP settings, then ask Cursor to list your Braintrust projects.

## Supported surfaces

Grok Build desktop and legacy Cursor share the same plugin and hook configuration.
Use the [Grok Build TUI integration](https://github.com/braintrustdata/braintrust-grok-plugin)
for the unified CLI (`grok`).

Desktop and legacy Cursor hooks invoke `bt trace hook`, so `bt` must be on the
app's `PATH`. `bt trace install grok-build-desktop` also installs user hooks in
`~/.cursor/hooks.json`. These work with third-party imports disabled and when a
marketplace installation takes precedence over the local plugin. Plugin hooks
skip capture for events covered by these user hooks.

## Quickstart

Authenticate and enable tracing:

```bash
bt login
bt trace install grok-build-desktop --project my-coding-agent
```

Setup uses Git to install or refresh the local `braintrust` plugin from the latest
published [distribution](https://github.com/braintrustdata/braintrust-cursor-extension),
configures the hooks for desktop and legacy Cursor, and saves the selected route in
`~/.cursor/braintrust.json`. If Git is not installed or not on `PATH`, install and
`bt trace update grok-build-desktop` install the plugin bundled with your `bt` build and print
a warning that it may be older. Install Git and run `bt trace update grok-build-desktop` to
get the latest published version. Other download failures preserve the previous
installation.
Reload the desktop window after setup. Tracing uses the user hooks even when
local plugin imports are unavailable. Configure MCP separately using one of the setup options above.

Use `--profile` or `--org` to select a different Braintrust account or
organization. To use MCP, configure `BRAINTRUST_API_KEY` in Cursor's plugin settings.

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
