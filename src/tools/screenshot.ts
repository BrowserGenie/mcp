import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerScreenshotTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'screenshot_viewport',
    'Take a screenshot of what\'s currently visible in the browser window. Uses CDP Page.captureScreenshot by default so modals and high-z-index overlays stack correctly — prior versions rendered the underlying drawer and hid modals. Falls back to chrome.tabs.captureVisibleTab when CDP is unavailable.',
    {
      format: z.enum(['png', 'jpeg']).optional().describe('Image format: png (default, lossless) or jpeg (smaller file size)'),
      quality: z.number().min(0).max(100).optional().describe('JPEG quality 0-100 (higher = better quality, larger file)'),
      method: z.enum(['auto', 'cdp', 'tabs']).optional().describe('Capture backend. "auto" (default) tries CDP first for accurate modal/stacking rendering, then tabs API as fallback. "cdp" forces CDP, "tabs" forces captureVisibleTab.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ format, quality, method, tabId, apiKey }) => {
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
      return {
        content: [{
          type: 'image',
          data: data.image,
          mimeType: data.mimeType,
        }],
      };
    }
  );

  server.tool(
    'screenshot_full_page',
    'Take a screenshot of the ENTIRE page, including content you need to scroll down to see. Automatically scrolls and stitches images together. Use this when you need to see everything on the page.',
    {
      format: z.enum(['png', 'jpeg']).optional().describe('Image format: png (default, lossless) or jpeg (smaller file size)'),
      quality: z.number().min(0).max(100).optional().describe('JPEG quality 0-100 (higher = better quality, larger file)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ format, quality, tabId, apiKey }) => {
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
      return {
        content: [{
          type: 'image',
          data: data.image,
          mimeType: data.mimeType,
        }],
      };
    }
  );

  server.tool(
    'screenshot_element',
    'Take a screenshot of a specific element only. Provide a CSS selector or XPath to capture just that element.',
    {
      selector: z.string().describe('CSS selector or XPath for the element to screenshot'),
      selectorType: z.enum(['css', 'xpath']).optional().default('css').describe('Selector type'),
      format: z.enum(['png', 'jpeg']).optional().describe('Image format: png (default) or jpeg'),
      quality: z.number().min(0).max(100).optional().describe('JPEG quality 0-100'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, selectorType, format, quality, tabId, apiKey }) => {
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
      return {
        content: [{
          type: 'image',
          data: data.image,
          mimeType: data.mimeType,
        }],
      };
    }
  );
}
