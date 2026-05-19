import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';
import { writeFile, mkdir } from 'fs/promises';
import { resolve, dirname } from 'path';
import { homedir } from 'os';

type ContentItem =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string };

async function saveImage(base64: string, saveTo: string, mimeType: string): Promise<string> {
  const ext = mimeType === 'image/jpeg' ? '.jpg' : '.png';
  // Expand ~ to home directory
  const expanded = saveTo.startsWith('~') ? homedir() + saveTo.slice(1) : saveTo;
  let filePath = resolve(expanded);
  if (!filePath.endsWith('.png') && !filePath.endsWith('.jpg') && !filePath.endsWith('.jpeg')) {
    filePath += ext;
  }
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, Buffer.from(base64, 'base64'));
  return filePath;
}

export function registerScreenshotTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'screenshot_viewport',
    'Take a screenshot of what\'s currently visible in the browser window. Uses CDP Page.captureScreenshot by default so modals and high-z-index overlays stack correctly — prior versions rendered the underlying drawer and hid modals. Falls back to chrome.tabs.captureVisibleTab when CDP is unavailable. Use `saveTo` to write the image to a file on disk instead of (or in addition to) returning it inline.',
    {
      format: z.enum(['png', 'jpeg']).optional().describe('Image format: png (default, lossless) or jpeg (smaller file size)'),
      quality: z.number().min(0).max(100).optional().describe('JPEG quality 0-100 (higher = better quality, larger file)'),
      method: z.enum(['auto', 'cdp', 'tabs']).optional().describe('Capture backend. "auto" (default) tries CDP first for accurate modal/stacking rendering, then tabs API as fallback. "cdp" forces CDP, "tabs" forces captureVisibleTab.'),
      saveTo: z.string().optional().describe('File path to save the screenshot on disk (e.g. "/tmp/shot.png" or "~/Desktop/before.png"). Directory is created automatically. Extension is added if omitted. When set, the image is saved AND returned inline.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ format, quality, method, saveTo, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'screenshot_viewport',
        params: { format, quality, method },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      const data = result.data as { image: string; mimeType: string };
      const content: ContentItem[] = [];
      if (saveTo) {
        const savedPath = await saveImage(data.image, saveTo, data.mimeType);
        content.push({ type: 'text', text: `Screenshot saved to: ${savedPath}` });
      }
      content.push({ type: 'image', data: data.image, mimeType: data.mimeType });
      return { content };
    }
  );

  server.tool(
    'screenshot_full_page',
    'Take a screenshot of the ENTIRE page, including content you need to scroll down to see. Automatically scrolls and stitches images together. The original scroll position is restored after capture so the page state is unchanged. Use this when you need to see everything on the page. Use `saveTo` to write the image to a file on disk.',
    {
      format: z.enum(['png', 'jpeg']).optional().describe('Image format: png (default, lossless) or jpeg (smaller file size)'),
      quality: z.number().min(0).max(100).optional().describe('JPEG quality 0-100 (higher = better quality, larger file)'),
      saveTo: z.string().optional().describe('File path to save the screenshot on disk. Directory is created automatically. Extension is added if omitted.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ format, quality, saveTo, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'screenshot_full_page',
        params: { format, quality },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      const data = result.data as { image: string; mimeType: string };
      const content: ContentItem[] = [];
      if (saveTo) {
        const savedPath = await saveImage(data.image, saveTo, data.mimeType);
        content.push({ type: 'text', text: `Screenshot saved to: ${savedPath}` });
      }
      content.push({ type: 'image', data: data.image, mimeType: data.mimeType });
      return { content };
    }
  );

  server.tool(
    'screenshot_element',
    'Take a screenshot of a specific element only. Provide a CSS selector or XPath to capture just that element. Use `saveTo` to write the image to a file on disk.',
    {
      selector: z.string().describe('CSS selector or XPath for the element to screenshot'),
      selectorType: z.enum(['css', 'xpath']).optional().default('css').describe('Selector type'),
      format: z.enum(['png', 'jpeg']).optional().describe('Image format: png (default) or jpeg'),
      quality: z.number().min(0).max(100).optional().describe('JPEG quality 0-100'),
      saveTo: z.string().optional().describe('File path to save the screenshot on disk. Directory is created automatically. Extension is added if omitted.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, selectorType, format, quality, saveTo, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'screenshot_element',
        params: { selector, selectorType, format, quality },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      const data = result.data as { image: string; mimeType: string };
      const content: ContentItem[] = [];
      if (saveTo) {
        const savedPath = await saveImage(data.image, saveTo, data.mimeType);
        content.push({ type: 'text', text: `Screenshot saved to: ${savedPath}` });
      }
      content.push({ type: 'image', data: data.image, mimeType: data.mimeType });
      return { content };
    }
  );
}
