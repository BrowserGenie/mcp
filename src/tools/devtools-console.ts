import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

export function registerDevtoolsConsoleTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'get_console_logs',
    'Get all console messages from the page (console.log, console.error, warnings, etc.). Use this to debug JavaScript errors, see what the page is logging, or verify your code is running.',
    {
      level: z.enum(['log', 'warn', 'error', 'info', 'debug', 'all']).optional()
        .describe('Filter logs: "error" for errors only, "warn" for warnings, "all" for everything (default)'),
      clear: z.boolean().optional().describe('Clear all logs after reading so you only get new messages next time'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ level, clear, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_console_logs',
        params: { level, clear },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'execute_javascript',
    'Run ANY JavaScript code directly in the page. This is your escape hatch for anything the other tools can\'t do: extract data, modify the page, trigger events, check values, etc. Full access to window, document, and all page APIs.',
    {
      expression: z.string().describe('JavaScript code to run. Can be a simple expression or multi-line function.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ expression, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'execute_javascript',
        params: { expression },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      const data = result.data as { result: unknown; exceptionDetails?: unknown };
      if (data.exceptionDetails) {
        return {
          content: [{ type: 'text', text: `JavaScript exception: ${JSON.stringify(data.exceptionDetails, null, 2)}` }],
          isError: true,
        };
      }
      return { content: [{ type: 'text', text: JSON.stringify(data.result, null, 2) }] };
    }
  );
}
