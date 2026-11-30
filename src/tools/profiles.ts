import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { describeProfiles, displayName } from '../profiles.js';

export function registerProfileTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'list_profiles',
    'List the Chrome profiles BrowserGenie is connected to. Each Chrome profile runs its own copy of the extension, with its own logins and cookies. Use a profile\'s ID or name with select_profile, or with the `profile` parameter that every tool accepts.',
    {
      apiKey: z.string().optional().describe('API key for authentication if enabled (used to count tabs)'),
    },
    async ({ apiKey }) => {
      const list = await bridge.listProfiles();
      if (!list.success) {
        return { content: [{ type: 'text', text: `Error: ${list.error.message}` }], isError: true };
      }
      const selectedId = bridge.getSelectedProfileId();
      const profiles = await Promise.all(list.profiles.map(async (p) => {
        let tabCount: number | null = null;
        if (p.connected) {
          const tabs = await bridge.sendCommand({ command: 'list_tabs', params: {}, apiKey, profile: p.profileId });
          if (tabs.success && Array.isArray(tabs.data)) tabCount = tabs.data.length;
        }
        return {
          profileId: p.profileId,
          profileName: displayName(p),
          connected: p.connected,
          tabCount,
          isSelected: p.profileId === selectedId,
        };
      }));

      const connected = list.profiles.filter((p) => p.connected);
      let note: string | undefined;
      if (connected.length > 1 && !selectedId) {
        note = 'Several profiles are connected and none is selected. Call select_profile, or pass `profile` on each call.';
      } else if (connected.length === 1 && !selectedId) {
        note = `Only one profile is connected, so commands go to "${displayName(connected[0])}" by default.`;
      }
      const content = [{ type: 'text' as const, text: JSON.stringify(profiles, null, 2) }];
      if (note) content.push({ type: 'text' as const, text: note });
      return { content };
    }
  );

  server.tool(
    'select_profile',
    'Choose the Chrome profile that later commands in this session go to by default. Accepts a profile ID or name from list_profiles. Omit `profile` to clear the selection. A `profile` parameter on an individual call still overrides this.',
    {
      profile: z.string().optional().describe('Profile ID or name (case-insensitive). Omit to clear the selection.'),
    },
    async ({ profile }) => {
      const result = await bridge.selectProfile(profile);
      if (!result.ok) {
        return { content: [{ type: 'text', text: `Error: ${result.error.message}` }], isError: true };
      }
      if (!result.profile) {
        return { content: [{ type: 'text', text: 'Cleared the selected profile.' }] };
      }
      return { content: [{ type: 'text', text: `Selected profile ${describeProfiles([result.profile])}.` }] };
    }
  );
}
