import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

const targetSchema = z.object({
  type: z.enum(['coordinates', 'css', 'xpath']).describe('How to locate the element'),
  value: z.union([
    z.string().describe('CSS selector or XPath expression'),
    z.object({
      x: z.number().describe('X coordinate'),
      y: z.number().describe('Y coordinate'),
    }).describe('Coordinates'),
  ]).describe('The selector string or {x, y} coordinates'),
});

export function registerClickTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'click_element',
    'Click on an element by CSS selector, XPath, or coordinates. Simulates a real user click (mousedown + mouseup + click events).',
    {
      target: targetSchema.describe('How to find the element to click'),
      button: z.enum(['left', 'right', 'middle']).optional().describe('Mouse button (default: left)'),
      doubleClick: z.boolean().optional().describe('Double-click instead of single click'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ target, button, doubleClick, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'click_element',
        params: { target, button, doubleClick },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Clicked on ${target.type === 'coordinates' ? `(${(target.value as any).x}, ${(target.value as any).y})` : target.value}` }] };
    }
  );
}
