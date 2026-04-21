import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

export function registerKeyboardTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'press_key',
    'Press a keyboard key (e.g., "Enter", "Tab", "Escape", "a", "F5"). Supports modifier keys.',
    {
      key: z.string().describe('Key to press (e.g., "Enter", "Tab", "a", "ArrowDown")'),
      modifiers: z.array(z.enum(['Control', 'Shift', 'Alt', 'Meta'])).optional().describe('Modifier keys to hold'),
      selector: z.string().optional().describe('CSS or XPath selector to focus before pressing the key'),
      selectorType: z.enum(['css', 'xpath']).optional().describe('Selector type (default: css)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ key, modifiers, selector, selectorType, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'press_key',
        params: { key, modifiers, selector, selectorType },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      const modStr = modifiers?.length ? modifiers.join('+') + '+' : '';
      return { content: [{ type: 'text', text: `Pressed ${modStr}${key}` }] };
    }
  );

  server.tool(
    'type_text',
    'Type text character by character into the currently focused element',
    {
      text: z.string().describe('Text to type'),
      delay: z.number().optional().describe('Delay between keystrokes in ms (default: 50)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ text, delay, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'type_text',
        params: { text, delay },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Typed "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"` }] };
    }
  );
}
