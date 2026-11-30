import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { displayName } from '../profiles.js';
import { PROFILE_PARAM_DESCRIPTION } from './profile-param.js';

export function registerTabManagementTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'list_tabs',
    'Get a list of ALL open browser tabs. Use this to find tab IDs, see what pages are open, or locate a specific website you need to interact with. Returns tab ID, URL, title, active status, and the Chrome profile the tab belongs to. Tab IDs are only unique within a profile, so pass the same `profile` when you use one.',
    {
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
      profile: z.string().optional().describe(`${PROFILE_PARAM_DESCRIPTION} Use "all" to list tabs from every connected profile.`),
    },
    async ({ apiKey }) => {
      const targets = await bridge.resolveTargets();
      if (!targets.ok) {
        return { content: [{ type: 'text', text: `Error: ${targets.error.message}` }], isError: true };
      }
      const results = await Promise.all(targets.profiles.map(async (p) => {
        const result = await bridge.sendCommand({
          command: 'list_tabs',
          params: {},
          apiKey,
          profile: p.profileId,
        });
        return { p, result };
      }));

      if (results.length === 1 && !results[0].result.success) {
        return { content: [{ type: 'text', text: `Error: ${results[0].result.error?.message}` }], isError: true };
      }
      const tabs: unknown[] = [];
      for (const { p, result } of results) {
        const label = { profileId: p.profileId, profileName: displayName(p) };
        if (!result.success) {
          tabs.push({ ...label, error: result.error?.message });
          continue;
        }
        for (const tab of (result.data as Record<string, unknown>[]) ?? []) {
          tabs.push({ ...tab, ...label });
        }
      }
      return { content: [{ type: 'text', text: JSON.stringify(tabs, null, 2) }] };
    }
  );

  server.tool(
    'select_tab',
    'Switch to a specific tab. Use this when you need to interact with a different open tab. Makes the tab active and brings its window to front.',
    {
      tabId: z.number().describe('ID of the tab to activate (get this from list_tabs)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'select_tab',
        params: { tabId },
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Activated tab ${tabId}` }] };
    }
  );

  server.tool(
    'new_tab',
    'Open a brand new browser tab. You can optionally provide a URL to navigate to immediately. Returns the new tab ID so you can interact with it.',
    {
      url: z.string().optional().describe('Optional URL to load in the new tab (e.g., "https://google.com")'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ url, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'new_tab',
        params: { url },
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data) }] };
    }
  );

  server.tool(
    'close_tab',
    'Close a specific browser tab. Use this to clean up tabs you no longer need. Be careful - closed tabs cannot be recovered through this tool!',
    {
      tabId: z.number().describe('ID of the tab to close (get this from list_tabs)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'close_tab',
        params: { tabId },
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Closed tab ${tabId}` }] };
    }
  );

  server.tool(
    'get_tab_state',
    'Capture URL, title, and a DOM hash for quick tab state comparison. Useful for verifying cross-tab state sync.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_tab_state',
        params: {},
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'assert_tabs_match',
    'Verify two tabs have the same state (URL, title, DOM hash). Useful for cross-tab state sync testing.',
    {
      tabIdA: z.number().describe('First tab ID'),
      tabIdB: z.number().describe('Second tab ID'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabIdA, tabIdB, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'assert_tabs_match',
        params: { tabIdA, tabIdB },
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'test_storage_sync',
    'Test cross-tab localStorage synchronization. Sets a value in tab A and checks if it appears in tab B.',
    {
      tabIdA: z.number().describe('Tab ID to set localStorage value in'),
      tabIdB: z.number().describe('Tab ID to verify localStorage value in'),
      key: z.string().describe('localStorage key to test'),
      value: z.string().describe('Value to set and expect'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabIdA, tabIdB, key, value, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'test_storage_sync',
        params: { tabIdA, tabIdB, key, value },
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );
}
