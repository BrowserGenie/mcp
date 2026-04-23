import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerAccessibilityTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'browser_snapshot',
    'Get a text-based accessibility tree snapshot of the page. This shows the page structure with ARIA roles, names, and states — ideal for understanding page layout when you cannot see screenshots.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'browser_snapshot',
        params: {},
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: result.data as string }] };
    }
  );

  server.tool(
    'get_element_layout',
    'Get layout information for a specific element or all visible elements on the page. Returns bounding rectangles, overflow, z-index, position, display, visibility, and opacity.',
    {
      selector: z.string().optional().describe('CSS selector for a specific element'),
      includeAll: z.boolean().optional().describe('Return layout for all visible elements (default: false)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, includeAll, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_element_layout',
        params: { selector, includeAll },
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
    'detect_layout_issues',
    'Detect layout problems like overflow, element overlap, viewport clipping, and z-index stacking issues.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'detect_layout_issues',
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
    'compare_snapshots',
    'Compare two page state snapshots (from browser_snapshot or read_page_html) and return the differences. Use this to verify state changes after an action.',
    {
      before: z.string().describe('First snapshot string (captured before action)'),
      after: z.string().describe('Second snapshot string (captured after action)'),
      mode: z.enum(['dom', 'text']).optional().default('text').describe('Comparison mode: text (line-by-line) or dom (element-level)'),
    },
    async ({ before, after, mode }) => {
      if (mode === 'dom') {
        // Simple DOM diff approach: compare tag sequences
        const beforeTags: string[] = before.match(/<[^>]+>/g) || [];
        const afterTags: string[] = after.match(/<[^>]+>/g) || [];
        const added = afterTags.filter((t) => !beforeTags.includes(t));
        const removed = beforeTags.filter((t) => !afterTags.includes(t));
        return {
          content: [{
            type: 'text',
            text: `DOM Diff:\nAdded (${added.length}):\n${added.slice(0, 50).join('\n')}\n\nRemoved (${removed.length}):\n${removed.slice(0, 50).join('\n')}`,
          }],
        };
      }

      // Text mode: line-by-line diff
      const beforeLines = before.split('\n');
      const afterLines = after.split('\n');
      const changes: string[] = [];
      const maxLen = Math.max(beforeLines.length, afterLines.length);
      for (let i = 0; i < maxLen; i++) {
        if (beforeLines[i] !== afterLines[i]) {
          if (beforeLines[i] === undefined) {
            changes.push(`+ ${afterLines[i]}`);
          } else if (afterLines[i] === undefined) {
            changes.push(`- ${beforeLines[i]}`);
          } else {
            changes.push(`- ${beforeLines[i]}`);
            changes.push(`+ ${afterLines[i]}`);
          }
        }
      }
      return {
        content: [{
          type: 'text',
          text: `Text Diff (${changes.length} changes):\n${changes.slice(0, 200).join('\n')}`,
        }],
      };
    }
  );

  server.tool(
    'get_accessibility_tree',
    'Get the raw accessibility tree as structured JSON. Companion to browser_snapshot which returns formatted text. Optionally filter to a subtree with a selector.',
    {
      selector: z.string().optional().describe('CSS selector to filter to a subtree'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_accessibility_tree',
        params: { selector },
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
    'diff_page_source',
    'Compare two HTML strings structurally and return the differences (added nodes, removed nodes, attribute changes, text changes). Use this to detect DOM changes after an action.',
    {
      beforeHtml: z.string().describe('HTML string captured before action'),
      afterHtml: z.string().describe('HTML string captured after action'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ beforeHtml, afterHtml, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'diff_page_source',
        params: { beforeHtml, afterHtml },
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
