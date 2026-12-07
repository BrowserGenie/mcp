import { execFile, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

export interface ChromeInstall {
  /** Chrome executable, as a path this process can run. */
  executable: string;
  /** Chrome's "User Data" folder, as a path this process can read. */
  userDataDir: string;
}

export interface ChromeProfile {
  /** Folder name inside User Data, e.g. "Default" or "Profile 1". */
  directory: string;
  /** Name shown in Chrome's profile menu. */
  name: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; message: string };

function isWsl(): boolean {
  if (process.platform !== 'linux') return false;
  if (process.env.WSL_DISTRO_NAME) return true;
  try {
    return /microsoft/i.test(readFileSync('/proc/version', 'utf8'));
  } catch {
    return false;
  }
}

/** %LOCALAPPDATA% of the Windows user, as a WSL path. */
async function windowsLocalAppDataFromWsl(): Promise<string | null> {
  try {
    // Run from a Windows drive so cmd.exe doesn't complain about a UNC working directory.
    const { stdout } = await run('cmd.exe', ['/c', 'echo %LOCALAPPDATA%'], { cwd: '/mnt/c', timeout: 5_000 });
    const windowsPath = stdout.trim();
    if (!windowsPath || windowsPath.includes('%')) return null;
    const { stdout: wslPath } = await run('wslpath', ['-u', windowsPath], { timeout: 5_000 });
    return wslPath.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Find Chrome and its User Data folder. Under WSL this finds the Windows Chrome, since that is
 * where the extension usually runs. CHROME_PATH and CHROME_USER_DATA_DIR override detection.
 */
export async function findChrome(): Promise<Result<ChromeInstall>> {
  let executables: string[] = [];
  let userDataDir: string | null = null;

  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA ?? '';
    executables = [local, process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)']]
      .filter((dir): dir is string => !!dir)
      .map((dir) => join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    userDataDir = local ? join(local, 'Google', 'Chrome', 'User Data') : null;
  } else if (isWsl()) {
    const local = await windowsLocalAppDataFromWsl();
    executables = [
      '/mnt/c/Program Files/Google/Chrome/Application/chrome.exe',
      '/mnt/c/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      ...(local ? [`${local}/Google/Chrome/Application/chrome.exe`] : []),
    ];
    userDataDir = local ? `${local}/Google/Chrome/User Data` : null;
  } else if (process.platform === 'darwin') {
    executables = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      join(homedir(), 'Applications', 'Google Chrome.app', 'Contents', 'MacOS', 'Google Chrome'),
    ];
    userDataDir = join(homedir(), 'Library', 'Application Support', 'Google', 'Chrome');
  } else {
    executables = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/opt/google/chrome/chrome'];
    userDataDir = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'google-chrome');
  }

  const executable = process.env.CHROME_PATH || executables.find((p) => existsSync(p));
  userDataDir = process.env.CHROME_USER_DATA_DIR || userDataDir;

  if (!executable) {
    return { ok: false, message: `Could not find Chrome (looked in: ${executables.join(', ') || 'nowhere'}). Set CHROME_PATH to the Chrome executable.` };
  }
  if (!userDataDir || !existsSync(userDataDir)) {
    return { ok: false, message: `Could not find Chrome's User Data folder${userDataDir ? ` at ${userDataDir}` : ''}. Set CHROME_USER_DATA_DIR.` };
  }
  return { ok: true, value: { executable, userDataDir } };
}

/** The profiles Chrome knows about, from the "Local State" file in its User Data folder. */
export async function readChromeProfiles(install: ChromeInstall): Promise<Result<ChromeProfile[]>> {
  const file = join(install.userDataDir, 'Local State');
  try {
    const state = JSON.parse(await readFile(file, 'utf8'));
    const cache = (state?.profile?.info_cache ?? {}) as Record<string, { name?: string }>;
    const profiles = Object.entries(cache)
      .map(([directory, info]) => ({ directory, name: info?.name || directory }))
      .sort((a, b) => a.directory.localeCompare(b.directory, undefined, { numeric: true }));
    return { ok: true, value: profiles };
  } catch (err) {
    return { ok: false, message: `Could not read Chrome's profile list from ${file}: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export function describeChromeProfiles(profiles: ChromeProfile[]): string {
  return profiles.map((p) => `"${p.name}" (${p.directory})`).join(', ') || 'none';
}

/** Match a Chrome profile by its display name or folder name, case-insensitively. */
export function findChromeProfile(profiles: ChromeProfile[], wanted: string): Result<ChromeProfile> {
  const key = wanted.trim().toLowerCase();
  let matches = profiles.filter((p) => p.directory.toLowerCase() === key);
  if (matches.length === 0) matches = profiles.filter((p) => p.name.trim().toLowerCase() === key);
  if (matches.length === 1) return { ok: true, value: matches[0] };
  if (matches.length > 1) {
    return { ok: false, message: `Several Chrome profiles are named "${wanted}": ${describeChromeProfiles(matches)}. Use the folder name instead.` };
  }
  return { ok: false, message: `No Chrome profile matches "${wanted}". Chrome profiles: ${describeChromeProfiles(profiles)}.` };
}

/** Extra Chrome switches from CHROME_LAUNCH_ARGS, split on whitespace. */
export function extraLaunchArgs(): string[] {
  return (process.env.CHROME_LAUNCH_ARGS ?? '').split(/\s+/).filter(Boolean);
}

/**
 * Open a Chrome window in the given profile. If Chrome is already running, the running
 * instance opens the window and this process exits right away.
 */
export function launchChrome(install: ChromeInstall, profile: ChromeProfile, url?: string): Promise<Result<void>> {
  // Besides the user's own CHROME_LAUNCH_ARGS, only the profile folder (from Chrome's own
  // Local State) and a validated http(s) URL are passed, as separate arguments with no shell,
  // so a tool call can't smuggle in extra Chrome switches.
  const args = [...extraLaunchArgs(), `--profile-directory=${profile.directory}`];
  if (url) args.push(url);

  return new Promise((resolve) => {
    try {
      const child = spawn(install.executable, args, {
        detached: true,
        stdio: 'ignore',
        // Windows executables started from WSL want a Windows working directory.
        cwd: install.executable.startsWith('/mnt/') ? '/mnt/c' : undefined,
      });
      child.once('error', (err) => resolve({ ok: false, message: `Could not start Chrome (${install.executable}): ${err.message}` }));
      child.once('spawn', () => {
        child.unref();
        resolve({ ok: true, value: undefined });
      });
    } catch (err) {
      resolve({ ok: false, message: `Could not start Chrome (${install.executable}): ${err instanceof Error ? err.message : String(err)}` });
    }
  });
}

/** Returns an error message unless `url` is an absolute http(s) URL. */
export function checkLaunchUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return null;
  } catch { /* fall through */ }
  return `url must be a full http:// or https:// address, got "${url}".`;
}
