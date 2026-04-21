import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

const positionSchema = z.object({
  type: z.enum(['coordinates', 'css', 'xpath']).describe('How to locate the element'),
  value: z.union([
    z.string(),
    z.object({ x: z.number(), y: z.number() }),
  ]).describe('CSS/XPath selector or {x, y} coordinates'),
});

export function registerDragDropTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'drag_and_drop',
    'Drag an element from one position to another. Supports selectors and coordinates.',
    {
      from: positionSchema.describe('Source element or position'),
      to: positionSchema.describe('Target element or position'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ from, to, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'drag_and_drop',
        params: { from, to },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: 'Drag and drop completed' }] };
    }
  );
}
