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

export function registerGestureTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'double_tap',
    'Simulate double-tap at coordinates or on an element. Useful for testing double-tap-to-zoom, double-tap-to-edit, or other mobile interactions.',
    {
      target: targetSchema.describe('Element or position to double-tap'),
      interval: z.number().optional().default(80).describe('Interval between taps in ms (default: 80ms)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ target, interval, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'double_tap',
        params: { target, interval },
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
    'swipe',
    'Simulate touch swipe from point A to point B with duration. Ensure viewport is set to mobile/touch enabled first via emulate_device or resize_viewport.',
    {
      from: z.object({ x: z.number(), y: z.number() }).describe('Start coordinates'),
      to: z.object({ x: z.number(), y: z.number() }).describe('End coordinates'),
      duration: z.number().optional().default(500).describe('Swipe duration in ms'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ from, to, duration, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'swipe',
        params: { from, to, duration },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT + (duration || 500),
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'long_press',
    'Simulate long-press at coordinates or on an element. Useful for context menus or selection.',
    {
      target: targetSchema.describe('Element or position to long-press'),
      duration: z.number().optional().default(800).describe('Press duration in ms'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ target, duration, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'long_press',
        params: { target, duration },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT + (duration || 800),
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'pinch',
    'Simulate pinch zoom with two touch points converging or diverging. Positive startRadius > endRadius = pinch in (zoom out). Negative = pinch out (zoom in).',
    {
      center: z.object({ x: z.number(), y: z.number() }).describe('Center point of the pinch gesture'),
      startRadius: z.number().optional().default(100).describe('Initial distance of fingers from center'),
      endRadius: z.number().optional().default(50).describe('Final distance of fingers from center'),
      duration: z.number().optional().default(500).describe('Pinch duration in ms'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ center, startRadius, endRadius, duration, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'pinch',
        params: { center, startRadius, endRadius, duration },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT + (duration || 500),
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );
}
