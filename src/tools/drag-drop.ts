import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

const positionSchema = z.object({
  type: z.enum(['coordinates', 'css', 'xpath']).describe('Method to locate: "css" (most reliable), "xpath", or "coordinates"'),
  value: z.union([
    z.string().describe('CSS selector or XPath to element'),
    z.object({ 
      x: z.number().describe('X coordinate in pixels'), 
      y: z.number().describe('Y coordinate in pixels') 
    }).describe('Exact pixel coordinates'),
  ]).describe('The selector string or {x, y} coordinates object'),
});

export function registerDragDropTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'drag_and_drop',
    'Drag an element from one location to another. Use this for sliders, sortable lists, file upload drop zones, or any drag-interactive elements. Simulates realistic human drag speed.',
    {
      from: positionSchema.describe('Source element/position to start dragging from'),
      to: positionSchema.describe('Target element/position to drop onto'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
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
