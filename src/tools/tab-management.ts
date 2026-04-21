import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

export function registerTabManagementTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'list_tabs',
    'Get a list of ALL open browser tabs. Use this to find tab IDs, see what pages are open, or locate a specific website you need to interact with. Returns tab ID, URL, title, and active status.',
    {
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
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
    'Switch to a specific tab. Use this when you need to interact with a different open tab. Makes the tab active and brings its window to front.',
    {
      tabId: z.number().describe('ID of the tab to activate (get this from list_tabs)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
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
    'Open a brand new browser tab. You can optionally provide a URL to navigate to immediately. Returns the new tab ID so you can interact with it.',
    {
      url: z.string().optional().describe('Optional URL to load in the new tab (e.g., "https://google.com")'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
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
    'Close a specific browser tab. Use this to clean up tabs you no longer need. Be careful - closed tabs cannot be recovered through this tool!',
    {
      tabId: z.number().describe('ID of the tab to close (get this from list_tabs)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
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
