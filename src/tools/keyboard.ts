import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

export function registerKeyboardTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'press_key',
    'Press a single keyboard key with optional modifiers. Use this for special keys: Enter, Tab, Escape, arrows, function keys, or keyboard shortcuts. Does NOT type text - use type_text for that.',
    {
      key: z.string().describe('Key name: "Enter", "Tab", "Escape", "Backspace", "ArrowUp/Down/Left/Right", "a", "F1-F12"'),
      modifiers: z.array(z.enum(['Control', 'Shift', 'Alt', 'Meta', 'CmdOrCtrl', 'Accel'])).optional().describe('Modifier keys to hold. Use "CmdOrCtrl" (alias: "Accel") for shortcuts that should use ⌘ on macOS and Ctrl on Windows/Linux (e.g. select-all, copy, paste). Use "Control" / "Meta" explicitly if you need a specific key.'),
      selector: z.string().optional().describe('CSS/XPath selector to focus before pressing key - use this to avoid needing to click first'),
      selectorType: z.enum(['css', 'xpath']).optional().describe('Selector type: "css" (default) or "xpath"'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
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
    'Type regular text into the currently focused input field. Use this for typing usernames, passwords, search queries, form data, etc. Each character is typed individually like a real user.',
    {
      text: z.string().describe('Plain text to type (no special keys - use press_key for those)'),
      delay: z.number().optional().describe('Delay between keystrokes in ms (default: 50). Increase for slower inputs if needed.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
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
