import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

export function registerDevtoolsNetworkTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'get_network_logs',
    'Get network request/response logs collected since the debugger was attached. Optionally filter by URL pattern, method, status code, or resource type.',
    {
      filter: z.object({
        urlPattern: z.string().optional().describe('Filter by URL substring or pattern'),
        method: z.string().optional().describe('Filter by HTTP method (GET, POST, etc.)'),
        statusCode: z.number().optional().describe('Filter by response status code'),
        resourceType: z.string().optional().describe('Filter by resource type (Document, Script, Stylesheet, Image, XHR, Fetch, etc.)'),
      }).optional().describe('Filter criteria for network logs'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ filter, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_network_logs',
        params: { filter },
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
    'get_network_request_detail',
    'Get detailed information about a specific network request, including headers and optionally the response body',
    {
      requestId: z.string().describe('The request ID from get_network_logs'),
      includeBody: z.boolean().optional().describe('Include response body (default: false)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ requestId, includeBody, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_network_request_detail',
        params: { requestId, includeBody },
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
    'clear_network_logs',
    'Clear all collected network logs for a tab',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'clear_network_logs',
        params: {},
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: 'Network logs cleared' }] };
    }
  );
}
