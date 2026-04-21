import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

const targetSchema = z.object({
  type: z.enum(['coordinates', 'css', 'xpath']).describe('Method to locate: "css" (most reliable), "xpath", or "coordinates"'),
  value: z.union([
    z.string().describe('CSS selector or XPath to element'),
    z.object({ 
      x: z.number().describe('X coordinate in pixels'), 
      y: z.number().describe('Y coordinate in pixels') 
    }).describe('Exact pixel coordinates'),
  ]).describe('The selector string or {x, y} coordinates object'),
});

export function registerHoverTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'hover_element',
    'Move mouse over an element without clicking. Use this to reveal dropdown menus, tooltips, hover-only buttons, or to trigger CSS :hover states.',
    {
      target: targetSchema.describe('Element or position to hover over'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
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
