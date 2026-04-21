import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

export function registerDevtoolsConsoleTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'get_console_logs',
    'Get collected console log messages from the page',
    {
      level: z.enum(['log', 'warn', 'error', 'info', 'debug', 'all']).optional()
        .describe('Filter by log level (default: all)'),
      clear: z.boolean().optional().describe('Clear logs after reading (default: false)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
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
    'Execute JavaScript in the page context and return the result',
    {
      expression: z.string().describe('JavaScript expression or code to execute'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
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
