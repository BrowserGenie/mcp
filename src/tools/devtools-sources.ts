import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerDevtoolsSourcesTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'read_page_html',
    'Read the full HTML source of the current page',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'read_page_html',
        params: {},
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: result.data as string }] };
    }
  );

  server.tool(
    'read_stylesheets',
    'Read CSS stylesheets loaded on the page. Returns all stylesheets or a specific one by URL.',
    {
      url: z.string().optional().describe('Specific stylesheet URL to read (returns all if omitted)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ url, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'read_stylesheets',
        params: { url },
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
    'read_scripts',
    'Read JavaScript sources loaded on the page. Returns all scripts or a specific one by URL.',
    {
      url: z.string().optional().describe('Specific script URL to read (returns all if omitted)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ url, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'read_scripts',
        params: { url },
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
    'read_page_resources',
    'List all resources loaded on the page (images, fonts, scripts, stylesheets) with their URLs and sizes',
    {
      type: z.enum(['image', 'font', 'stylesheet', 'script', 'all']).optional().describe('Filter by resource type (default: all)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ type, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'read_page_resources',
        params: { type },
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
    'find_in_source',
    'Search for a regex pattern in page HTML and loaded scripts. Returns matches with file URL, line number, and surrounding context.',
    {
      pattern: z.string().describe('Regex pattern to search for'),
      contextLines: z.number().optional().default(2).describe('Number of context lines around each match'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ pattern, contextLines, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'find_in_source',
        params: { pattern, contextLines },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );
}
