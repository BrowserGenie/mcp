import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerNavigationTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'navigate_to_url',
    'Navigate the browser to a specific URL',
    {
      url: z.string().describe('The URL to navigate to'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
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
    'Navigate back in browser history',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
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
    'Navigate forward in browser history',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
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
    'Reload the current page',
    {
      ignoreCache: z.boolean().optional().describe('If true, reload ignoring cache'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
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
