import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

const targetSchema = z.object({
  type: z.enum(['coordinates', 'css', 'xpath']).describe('Method to locate: "css" (most reliable), "xpath", or "coordinates"'),
  value: z.union([
    z.string().describe('CSS selector or XPath to element'),
    z.object({
      x: z.number().describe('X coordinate in pixels'),
      y: z.number().describe('Y coordinate in pixels'),
    }).describe('Exact pixel coordinates'),
  ]).describe('The selector string or {x, y} coordinates object'),
});

export function registerInteractionTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'hover_and_inspect',
    'Hover over an element and capture any resulting DOM or style changes. Useful for testing dropdown menus, tooltips, and hover effects.',
    {
      target: targetSchema.describe('Element or position to hover over'),
      captureChanges: z.boolean().optional().default(true).describe('Capture and return DOM/style changes after hover'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ target, captureChanges, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'hover_and_inspect',
        params: { target, captureChanges },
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

  server.tool(
    'force_pseudo_state',
    'Force a CSS pseudo-state (hover, focus, active, visited, focus-within, focus-visible) on an element and read the resulting computed styles. Useful for testing CSS state styles without actual interaction.',
    {
      selector: z.string().describe('CSS selector for the element'),
      pseudoState: z.enum(['hover', 'focus', 'active', 'visited', 'focus-within', 'focus-visible']).describe('Pseudo-state to force'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, pseudoState, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'force_pseudo_state',
        params: { selector, pseudoState },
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

  server.tool(
    'get_tooltip_text',
    'Hover over an element and extract any tooltip text. Checks title attribute, aria-describedby, aria-labelledby, CSS tooltips, and custom tooltip components.',
    {
      target: targetSchema.describe('Element or position to hover over'),
      waitForTooltip: z.number().optional().default(200).describe('Time to wait after hover for tooltip animations (ms)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ target, waitForTooltip, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_tooltip_text',
        params: { target, waitForTooltip },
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
