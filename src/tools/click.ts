import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

const targetSchema = z.object({
  type: z.enum(['coordinates', 'css', 'xpath']).describe('Method to locate the element: "css" (most reliable), "xpath", or "coordinates"'),
  value: z.union([
    z.string().describe('CSS selector (e.g., "#submit-button") or XPath expression'),
    z.object({
      x: z.number().describe('X coordinate in pixels from left of viewport'),
      y: z.number().describe('Y coordinate in pixels from top of viewport'),
    }).describe('Exact pixel coordinates'),
  ]).describe('The selector string or {x, y} coordinates object'),
});

export function registerClickTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'click_element',
    'Click on any element on the page. Use this for buttons, links, checkboxes, dropdowns, or any interactive element. Simulates real human mouse behavior with Bézier curve movement, randomized delays, and natural press/release timing.',
    {
      target: targetSchema.describe('Target to click - prefer CSS selectors when possible'),
      button: z.enum(['left', 'right', 'middle']).optional().describe('Mouse button: left (default), right (context menu), or middle'),
      doubleClick: z.boolean().optional().describe('Set to true for double-click. Two rapid clicks (~40-100ms apart) are fired at the same position. Useful for opening files, selecting words, or triggering double-click handlers. Does NOT automatically handle focus/select behavior of the element — the element\'s own event handlers determine that.'),
      method: z.enum(['auto', 'cdp', 'js']).optional().describe('Click technique: "auto" (default) picks the best option per-element — uses JS .click() for hidden inputs (e.g. Ant Design opacity:0 checkboxes), very small buttons, and invisible overlays; uses CDP mouse events for normal clickable targets. "cdp" forces the Bézier-curve mouse simulation. "js" forces the pure-DOM click path (no mouse events).'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ target, button, doubleClick, method, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'click_element',
        params: { target, button, doubleClick, method },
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
