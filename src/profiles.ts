import { AsyncLocalStorage } from 'node:async_hooks';
import { BridgeResponse, ProfileInfo } from './types.js';

/** Special selector accepted by list_tabs to query every connected profile. */
export const ALL_PROFILES = 'all';

/**
 * Holds the `profile` argument of the tool call currently being handled, so
 * `WebSocketBridge.sendCommand` can route without every tool passing it along.
 */
export const profileContext = new AsyncLocalStorage<string | undefined>();

export function displayName(profile: { profileName: string }): string {
  return profile.profileName || '(unnamed)';
}

export function describeProfiles(profiles: ProfileInfo[]): string {
  if (profiles.length === 0) return 'none';
  return profiles.map((p) => `"${displayName(p)}" (${p.profileId})`).join(', ');
}

export type ProfileResolution =
  | { ok: true; profile: ProfileInfo }
  | { ok: false; error: NonNullable<BridgeResponse['error']> };

/**
 * Pick the profile a command should go to.
 *
 * `selector` is a profile ID or a profile name (case-insensitive). Without a
 * selector, the only connected profile is used; with several connected, the
 * caller must choose, so we return an error listing them instead of guessing.
 */
export function resolveProfile(profiles: ProfileInfo[], selector?: string): ProfileResolution {
  const connected = profiles.filter((p) => p.connected);

  if (selector === undefined || selector.trim() === '') {
    if (connected.length === 1) return { ok: true, profile: connected[0] };
    if (connected.length === 0) {
      return {
        ok: false,
        error: {
          code: 'NOT_CONNECTED',
          message: 'Chrome extension is not connected. Ensure the extension is installed, enabled, and the browser is running.',
        },
      };
    }
    return {
      ok: false,
      error: {
        code: 'PROFILE_REQUIRED',
        message: `Several Chrome profiles are connected: ${describeProfiles(connected)}. ` +
          'Pass the `profile` parameter (ID or name) or call select_profile first.',
      },
    };
  }

  const wanted = selector.trim();
  if (wanted.toLowerCase() === ALL_PROFILES) {
    return {
      ok: false,
      error: {
        code: 'INVALID_PROFILE',
        message: `profile "${ALL_PROFILES}" is only supported by list_tabs. Pick one profile: ${describeProfiles(connected)}.`,
      },
    };
  }

  let matches = profiles.filter((p) => p.profileId === wanted);
  if (matches.length === 0) {
    matches = profiles.filter((p) => p.profileName.trim().toLowerCase() === wanted.toLowerCase());
  }
  // A name can be reused after a profile reconnects under a new ID; prefer live ones.
  if (matches.length > 1 && matches.some((p) => p.connected)) {
    matches = matches.filter((p) => p.connected);
  }

  if (matches.length === 0) {
    return {
      ok: false,
      error: {
        code: 'PROFILE_NOT_FOUND',
        message: `No Chrome profile matches "${wanted}". Connected profiles: ${describeProfiles(connected)}.`,
      },
    };
  }
  if (matches.length > 1) {
    return {
      ok: false,
      error: {
        code: 'AMBIGUOUS_PROFILE',
        message: `Several Chrome profiles are named "${wanted}": ${describeProfiles(matches)}. Use the profile ID instead.`,
      },
    };
  }
  const profile = matches[0];
  if (!profile.connected) {
    return {
      ok: false,
      error: {
        code: 'PROFILE_DISCONNECTED',
        message: `Chrome profile ${describeProfiles([profile])} is not connected. ` +
          'Open a window in that profile, or choose another one. ' +
          `Connected profiles: ${describeProfiles(connected)}.`,
      },
    };
  }
  return { ok: true, profile };
}
