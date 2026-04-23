import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerMacroTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'start_recording_macro',
    'Start recording user actions (clicks, typing, navigation) in a tab. Inject the macro recorder content script.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'start_recording_macro',
        params: {},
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
    'stop_recording_macro',
    'Stop recording and return the macro JSON with recorded events.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'stop_recording_macro',
        params: {},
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
    'replay_macro',
    'Replay a recorded macro with optional speed multiplier. Events are replayed with original timing preserved.',
    {
      events: z.array(z.object({
        type: z.string(),
        timestamp: z.number(),
        selector: z.string().optional(),
        x: z.number().optional(),
        y: z.number().optional(),
        key: z.string().optional(),
        text: z.string().optional(),
        value: z.string().optional(),
      })).describe('Recorded events from stop_recording_macro'),
      speed: z.number().optional().default(1.0).describe('Speed multiplier (1.0 = original speed, 2.0 = twice as fast)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ events, speed, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'replay_macro',
        params: { events, speed },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT + (events.length * 2000),
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );
}
