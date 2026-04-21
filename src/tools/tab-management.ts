import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

export function registerTabManagementTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'list_tabs',
    'List all open browser tabs with their IDs, URLs, and titles',
    {
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'list_tabs',
        params: {},
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'select_tab',
    'Activate/focus a specific browser tab',
    {
      tabId: z.number().describe('The tab ID to activate'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'select_tab',
        params: { tabId },
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Activated tab ${tabId}` }] };
    }
  );

  server.tool(
    'new_tab',
    'Open a new browser tab, optionally navigating to a URL',
    {
      url: z.string().optional().describe('URL to open in the new tab'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ url, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'new_tab',
        params: { url },
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data) }] };
    }
  );

  server.tool(
    'close_tab',
    'Close a specific browser tab',
    {
      tabId: z.number().describe('The tab ID to close'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'close_tab',
        params: { tabId },
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Closed tab ${tabId}` }] };
    }
  );
}
