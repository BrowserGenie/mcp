import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { describeProfiles, displayName, resolveProfile } from '../profiles.js';
import {
  ChromeInstall, checkLaunchUrl, describeChromeProfiles, findChrome, findChromeProfile, launchChrome, readChromeProfiles,
} from '../chrome-launcher.js';

const LAUNCH_WAIT_MS = 20_000;
const LAUNCH_POLL_MS = 500;

let chromeInstall: Promise<ChromeInstall | null> | null = null;
/** Chrome's location doesn't change while the server runs, so look it up once. */
function cachedChromeInstall(): Promise<ChromeInstall | null> {
  chromeInstall ??= findChrome().then((r) => {
    if (r.ok) return r.value;
    chromeInstall = null; // retry next time
    return null;
  });
  return chromeInstall;
}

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

      const install = await cachedChromeInstall();
      const chromeProfiles = install ? await readChromeProfiles(install) : null;
      if (chromeProfiles?.ok && chromeProfiles.value.length > 0) {
        content.push({
          type: 'text' as const,
          text: `Chrome profiles that launch_profile can open (Chrome's own names): ${describeChromeProfiles(chromeProfiles.value)}.`,
        });
      }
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

  server.tool(
    'launch_profile',
    'Open a Chrome window in a Chrome profile that is not currently open, and wait for BrowserGenie in that profile to connect. Accepts the profile name as shown in Chrome or its folder name (list_profiles lists them). If the profile is already connected, nothing is launched (and `url`, if given, opens in a new tab there).',
    {
      profile: z.string().describe('Chrome profile name as shown in Chrome (e.g. "Work"), its folder name (e.g. "Profile 1"), or the name/ID of an already-connected BrowserGenie profile'),
      url: z.string().optional().describe('Optional http(s) URL to open in the new window'),
      apiKey: z.string().optional().describe('API key for authentication if enabled (only used when the profile is already connected and `url` is given)'),
    },
    async ({ profile, url, apiKey }) => {
      const fail = (message: string) => ({ content: [{ type: 'text' as const, text: `Error: ${message}` }], isError: true });
      if (url) {
        const urlError = checkLaunchUrl(url);
        if (urlError) return fail(urlError);
      }

      const before = await bridge.listProfiles();
      if (!before.success) return fail(before.error.message);

      // Already connected? Then there's nothing to launch.
      const existing = resolveProfile(before.profiles, profile);
      if (existing.ok) {
        let text = `Profile ${describeProfiles([existing.profile])} is already open and connected; nothing was launched.`;
        if (url) {
          const tab = await bridge.sendCommand({ command: 'new_tab', params: { url }, apiKey, profile: existing.profile.profileId });
          if (!tab.success) return fail(`${text} Opening ${url} failed: ${tab.error?.message}`);
          text += ` Opened ${url} in a new tab: ${JSON.stringify(tab.data)}`;
        }
        return { content: [{ type: 'text' as const, text }] };
      }

      const install = await findChrome();
      if (!install.ok) return fail(install.message);
      const chromeProfiles = await readChromeProfiles(install.value);
      if (!chromeProfiles.ok) return fail(chromeProfiles.message);
      const target = findChromeProfile(chromeProfiles.value, profile);
      if (!target.ok) {
        return fail(`${target.message} (BrowserGenie profile names are set in the extension popup and can differ from Chrome's; launch_profile needs Chrome's name or folder.)`);
      }

      const connectedBefore = new Set(before.profiles.filter((p) => p.connected).map((p) => p.profileId));
      const launched = await launchChrome(install.value, target.value, url);
      if (!launched.ok) return fail(launched.message);

      const chromeLabel = `"${target.value.name}" (${target.value.directory})`;
      const deadline = Date.now() + LAUNCH_WAIT_MS;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, LAUNCH_POLL_MS));
        const now = await bridge.listProfiles();
        if (!now.success) continue;
        const fresh = now.profiles.filter((p) => p.connected && !connectedBefore.has(p.profileId));
        if (fresh.length === 0) continue;
        const sameName = fresh.filter((p) => p.profileName.trim().toLowerCase() === target.value.name.trim().toLowerCase());
        const connected = sameName.length === 1 ? sameName[0] : fresh.length === 1 ? fresh[0] : null;
        if (!connected) {
          return { content: [{ type: 'text' as const, text: `Opened Chrome profile ${chromeLabel}. New BrowserGenie connections: ${describeProfiles(fresh)}.` }] };
        }
        let text = `Opened Chrome profile ${chromeLabel}. BrowserGenie connected as ${describeProfiles([connected])}; use that ID or name as \`profile\`.`;
        if (!connected.profileName) text += ' Its extension has no profile name yet; the user can set one in the extension popup.';
        return { content: [{ type: 'text' as const, text }] };
      }
      return {
        content: [{
          type: 'text' as const,
          text: `Opened Chrome profile ${chromeLabel}, but no new BrowserGenie connection appeared within ${LAUNCH_WAIT_MS / 1000}s. ` +
            'If that profile was already open, it may already be connected under another name (see list_profiles). ' +
            'Otherwise, check that the BrowserGenie extension is installed and enabled in that profile.',
        }],
        isError: true,
      };
    }
  );
}
