import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerNavigationTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'navigate_to_url',
    'Load a web page in the browser. Use this whenever you need to go to a specific website or web address. Automatically waits for page to load.',
    {
      url: z.string().describe('Full URL including http:// or https:// (e.g., "https://google.com")'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ url, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'navigate_to_url',
        params: { url },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Navigated to ${url}` }] };
    }
  );

  server.tool(
    'navigate_back',
    'Go back to the previous page in browser history. Use this instead of navigating to the previous URL directly when possible.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'navigate_back',
        params: {},
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: 'Navigated back' }] };
    }
  );

  server.tool(
    'navigate_forward',
    'Go forward to the next page in browser history. Only works if you previously navigated back.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'navigate_forward',
        params: {},
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: 'Navigated forward' }] };
    }
  );

  server.tool(
    'navigate_reload',
    'Refresh the current page. Use this if the page seems stuck, outdated, or needs fresh data.',
    {
      ignoreCache: z.boolean().optional().describe('Set to true to force reload from server (skips browser cache)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ ignoreCache, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'navigate_reload',
        params: { ignoreCache },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: 'Page reloaded' }] };
    }
  );
}
