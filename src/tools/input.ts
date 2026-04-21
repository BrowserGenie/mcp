import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

export function registerInputTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'input_and_type',
    'One-stop tool for filling form fields. Automatically clicks the input, clears existing text, types your text, and optionally submits with Enter. Use this for search boxes, login forms, registration fields, etc.',
    {
      selector: z.string().describe('CSS selector or XPath to the input/textarea element'),
      selectorType: z.enum(['css', 'xpath']).optional().describe('Selector type: "css" (default) or "xpath"'),
      text: z.string().describe('Text to type into the input field'),
      clearFirst: z.boolean().optional().describe('Clear existing text before typing (default: true). Set to false to append.'),
      submit: z.boolean().optional().describe('Press Enter automatically after typing to submit forms'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, selectorType, text, clearFirst, submit, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'input_and_type',
        params: { selector, selectorType, text, clearFirst, submit },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Typed "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}" into ${selector}` }] };
    }
  );
}
