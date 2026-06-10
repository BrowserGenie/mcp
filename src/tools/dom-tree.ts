import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerDomTreeTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'get_dom_tree',
    'Get a compact, token-efficient representation of the current page DOM tree. Shows elements with their ARIA roles, text content, bounding boxes, visibility, and clickability. Use this instead of screenshots to understand page layout and locate elements — it uses ~200-800 tokens vs 3000-5000 for a screenshot.',
    {
      format: z.enum(['compact', 'json']).optional().default('compact').describe('Output format: compact plain text (default, token-efficient) or JSON (programmatic)'),
      filter: z.string().optional().describe('Case-insensitive substring to filter nodes by tag, role, name, id, class, attribute, or CSS property. Only matching subtrees are included.'),
      selector: z.string().optional().describe('CSS selector to scope the tree to a specific subtree.'),
      interestingOnly: z.boolean().optional().default(true).describe('When true (default), skip generic presentational nodes (divs/spans with no role/name/state) to drastically reduce token usage.'),
      maxChars: z.number().optional().default(40000).describe('Max characters returned per call (default 40000, min 4000, max 500000). Paginate with offset if truncated.'),
      offset: z.number().optional().default(0).describe('Start position within the full snapshot. Use nextOffset from a previous call to continue.'),
      depth: z.number().optional().default(10).describe('Maximum tree depth to include.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ format, filter, selector, interestingOnly, maxChars, offset, depth, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_dom_tree',
        params: { format, filter, selector, interestingOnly, maxChars, offset, depth },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      const data = result.data as {
        format: string;
        snapshot: string;
        totalChars: number;
        returnedChars: number;
        offset: number;
        nextOffset: number | null;
        truncated: boolean;
        hint?: string;
      };
      const header = `[${data.format} snapshot ${data.offset}-${data.offset + data.returnedChars} of ${data.totalChars} chars${data.truncated ? `, nextOffset=${data.nextOffset}` : ', complete'}]\n`;
      const hint = data.hint ? `\n\n${data.hint}` : '';
      return { content: [{ type: 'text', text: header + data.snapshot + hint }] };
    }
  );

  server.tool(
    'get_dom_node',
    'Get full details for a single DOM node by its stable ref (e.g. "e1", "e2"). Use after get_dom_tree or find_dom_nodes to inspect a specific element.',
    {
      ref: z.string().describe('Node ref from the DOM tree (e.g. "e1")'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ ref, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_dom_node',
        params: { ref },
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
    'find_dom_nodes',
    'Search the live DOM tree by HTML tag name, CSS property value, ARIA role, text content, class name, or attribute. Returns matching element refs for precise targeting. Much cheaper than a screenshot for locating elements.',
    {
      query: z.string().describe('Search string — matches against tag, role, name, id, class, attributes, and computed CSS properties. Case-insensitive.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ query, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'find_dom_nodes',
        params: { query },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      const data = result.data as Array<{ ref: string; tag: string; role?: string; name?: string; summary: string }>;
      if (!data || data.length === 0) {
        return { content: [{ type: 'text', text: 'No matching nodes found.' }] };
      }
      const lines = data.map((n) => `- ${n.summary}`).join('\n');
      return { content: [{ type: 'text', text: `Found ${data.length} node(s):\n${lines}` }] };
    }
  );

  server.tool(
    'get_dom_history',
    'Get the last N DOM tree changes and user actions recorded by the watcher (max 20). Useful for debugging what changed after a series of actions.',
    {
      count: z.number().optional().default(20).describe('Number of history entries to return (1-20, default 20)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ count, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_dom_history',
        params: { count },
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
    'get_dom_diff',
    'Compare the current DOM tree against a previous snapshot from history. Use to verify what changed after an action without taking a new screenshot. Returns counts and summaries of removed, added, and changed nodes.',
    {
      stepsBack: z.number().optional().default(1).describe('How many history steps back to compare against (1-19, default 1)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ stepsBack, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_dom_diff',
        params: { stepsBack },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      const data = result.data as {
        removedCount: number;
        addedCount: number;
        changedCount: number;
        removed: string[];
        added: Array<{ ref: string; tag: string; role?: string; name?: string }>;
        changed: Array<{ ref: string; tag: string; role?: string; name?: string }>;
      };
      const lines = [
        `DOM Diff (vs ${stepsBack} step${stepsBack > 1 ? 's' : ''} ago):`,
        `  Removed: ${data.removedCount}`,
        `  Added:   ${data.addedCount}`,
        `  Changed: ${data.changedCount}`,
      ];
      if (data.removed.length > 0) lines.push(`Removed refs: ${data.removed.join(', ')}`);
      if (data.added.length > 0) lines.push(`Added: ${data.added.map((n) => `${n.tag}[${n.role || ''}] @${n.ref}`).join(', ')}`);
      if (data.changed.length > 0) lines.push(`Changed: ${data.changed.map((n) => `${n.tag}[${n.role || ''}] @${n.ref}`).join(', ')}`);
      return { content: [{ type: 'text', text: lines.join('\n') }] };
    }
  );

  server.tool(
    'watch_dom',
    'Enable or disable the DOM tree watcher for this tab. When enabled (default), the watcher keeps the tree in sync with mutations and records history.',
    {
      enable: z.boolean().optional().default(true).describe('true to start watching, false to pause'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ enable, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'watch_dom',
        params: { enable },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `DOM watcher ${(result.data as { watching: boolean }).watching ? 'enabled' : 'disabled'}.` }] };
    }
  );

  server.tool(
    'get_dom_clickable',
    'List all elements that are currently visible AND clickable (not blocked by modal overlays). Use before clicking to verify the target is interactive. Returns refs, tags, roles, names, and bounding boxes.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_dom_clickable',
        params: {},
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      const data = result.data as {
        count: number;
        nodes: Array<{ ref: string; tag: string; role?: string; name?: string; rect: { x: number; y: number; width: number; height: number } }>;
      };
      if (data.count === 0) {
        return { content: [{ type: 'text', text: 'No clickable elements found. A modal or overlay may be blocking interaction.' }] };
      }
      const lines = data.nodes.map(
        (n) => `- ${n.tag}${n.role ? `[${n.role}]` : ''}${n.name ? ` "${n.name.substring(0, 60)}"` : ''} [ref=${n.ref}] [x=${Math.round(n.rect.x)},y=${Math.round(n.rect.y)},w=${Math.round(n.rect.width)},h=${Math.round(n.rect.height)}]`
      );
      return { content: [{ type: 'text', text: `${data.count} clickable element(s):\n${lines.join('\n')}` }] };
    }
  );
}
