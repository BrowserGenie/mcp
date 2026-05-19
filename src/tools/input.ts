import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';

export function registerInputTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'input_and_type',
    'One-stop tool for filling text-based form fields. Automatically clicks the input, clears existing text, types your text, and optionally submits with Enter. Use this for search boxes, login forms, registration fields, etc. IMPORTANT: This tool only works for text inputs, textareas, and contenteditable elements. It will NOT work for file uploads — use set_input_files for those.', 
    {
      selector: z.string().describe('CSS selector or XPath to the input/textarea element'),
      selectorType: z.enum(['css', 'xpath']).optional().describe('Selector type: "css" (default) or "xpath"'),
      text: z.string().describe('Text to type into the input field'),
      clearFirst: z.boolean().optional().describe('Clear existing text before typing (default: true). Set to false to append.'),
      submit: z.boolean().optional().describe('Press Enter automatically after typing to submit forms'),
      nth: z.number().optional().describe('When the selector matches multiple elements, target the Nth one (0-indexed). Default: 0.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, selectorType, text, clearFirst, submit, nth, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'input_and_type',
        params: { selector, selectorType, text, clearFirst, submit, nth },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Typed "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}" into ${selector}` }] };
    }
  );

  server.tool(
    'select_from_autocomplete',
    'Type into a server-side autocomplete / combobox (Ant Design AutoComplete, MUI Autocomplete, Headless UI Combobox, etc.) and click the matching dropdown option. Use this instead of `input_and_type` + Enter when the component only accepts values selected from its dropdown (pressing Enter on free-text either submits the wrong filter or clears the field).',
    {
      selector: z.string().describe('CSS selector or XPath for the autocomplete input'),
      selectorType: z.enum(['css', 'xpath']).optional().describe('Selector type (default: "css")'),
      text: z.string().describe('Text to type to trigger the dropdown (typically a prefix of the option you want)'),
      optionText: z.string().optional().describe('Visible substring of the dropdown item to click. Case-insensitive. Defaults to `text` when omitted.'),
      optionSelector: z.string().optional().describe('CSS selector for dropdown option nodes. Defaults to a union that matches Ant Design, MUI, Headless UI, and generic role=option.'),
      nth: z.number().optional().describe('When multiple options match, pick the Nth (0-indexed).'),
      waitMs: z.number().optional().describe('How long to wait for the dropdown to render (default 1200ms).'),
      clearFirst: z.boolean().optional().describe('Clear existing value before typing (default: true).'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, selectorType, text, optionText, optionSelector, nth, waitMs, clearFirst, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'select_from_autocomplete',
        params: { selector, selectorType, text, optionText, optionSelector, nth, waitMs, clearFirst },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );
}
