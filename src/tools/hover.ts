import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

const targetSchema = z.object({
  type: z.enum(['coordinates', 'css', 'xpath']).describe('How to locate the element'),
  value: z.union([
    z.string(),
    z.object({ x: z.number(), y: z.number() }),
  ]).describe('CSS/XPath selector or {x, y} coordinates'),
});

export function registerHoverTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'hover_element',
    'Hover over an element or coordinates to trigger hover states and tooltips',
    {
      target: targetSchema.describe('Element or position to hover over'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ target, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'hover_element',
        params: { target },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Hovering over ${target.type === 'coordinates' ? `(${(target.value as any).x}, ${(target.value as any).y})` : target.value}` }] };
    }
  );
}
