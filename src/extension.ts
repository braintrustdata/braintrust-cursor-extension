import * as vscode from "vscode";

const SERVER_NAME = "braintrust";
const DEFAULT_API_URL = "https://api.braintrust.dev";
const ENV_VAR_NAME = "BRAINTRUST_API_KEY";
const API_URL_ENV_VAR_NAME = "BRAINTRUST_API_URL";
const CURSOR_MIGRATION_NOTICE = "cursorMcpMigrationNotice";
const CURSOR_SETUP_URL =
  "https://github.com/braintrustdata/braintrust-cursor-extension#connect-to-mcp-in-cursor";

function isLegacyCursor(): boolean {
  return /^Cursor\b/i.test(vscode.env.appName);
}

async function showCursorMigrationNotice(context: vscode.ExtensionContext): Promise<void> {
  if (context.globalState.get(CURSOR_MIGRATION_NOTICE)) {
    return;
  }
  await context.globalState.update(CURSOR_MIGRATION_NOTICE, true);

  const openGuide = "Open setup guide";
  const choice = await vscode.window.showInformationMessage(
    "Braintrust MCP in Cursor has moved. Use the Braintrust Marketplace plugin or configure MCP in Cursor settings.",
    openGuide,
  );
  if (choice === openGuide) {
    await vscode.env.openExternal(vscode.Uri.parse(CURSOR_SETUP_URL));
  }
}

/**
 * Returns the Cursor MCP API if available, otherwise null.
 */
function getCursorMcpApi(): any | null {
  const cursor = (vscode as any).cursor;
  if (cursor?.mcp?.registerServer) {
    return cursor.mcp;
  }
  return null;
}

/**
 * Reads the Braintrust API key from the environment.
 * Returns null if not set or empty.
 */
function getApiKey(): string | null {
  const apiKey = process.env[ENV_VAR_NAME];
  if (!apiKey || apiKey.trim() === "") {
    return null;
  }
  return apiKey;
}

function getServerUrl(): string {
  const apiUrl =
    process.env[API_URL_ENV_VAR_NAME]?.trim() || DEFAULT_API_URL;
  return `${apiUrl.replace(/\/+$/, "")}/mcp`;
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  if (isLegacyCursor()) {
    // Cursor can drop Authorization headers from extension-registered servers.
    await showCursorMigrationNotice(context);
    return;
  }

  const mcpApi = getCursorMcpApi();
  if (!mcpApi) {
    return;
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    vscode.window.showWarningMessage(
      `Braintrust MCP: ${ENV_VAR_NAME} is not set. Set it in your environment and restart the app.`
    );
    return;
  }

  try {
    mcpApi.registerServer({
      name: SERVER_NAME,
      server: {
        url: getServerUrl(),
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      },
    });
    vscode.window.showInformationMessage("Braintrust MCP server registered.");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    vscode.window.showErrorMessage(
      `Braintrust MCP: Failed to register server: ${message}`
    );
  }
}

export function deactivate(): void {
  if (isLegacyCursor()) {
    return;
  }

  const mcpApi = getCursorMcpApi();
  if (mcpApi?.unregisterServer) {
    try {
      mcpApi.unregisterServer(SERVER_NAME);
    } catch {
      // Ignore errors during cleanup
    }
  }
}
