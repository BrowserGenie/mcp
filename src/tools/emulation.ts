import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

const DEVICE_PRESETS: Record<string, { width: number; height: number; dpr: number; mobile: boolean; touch: boolean; ua: string }> = {
  'iphone-14': { width: 390, height: 844, dpr: 3, mobile: true, touch: true, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1' },
  'pixel-7': { width: 412, height: 915, dpr: 2.625, mobile: true, touch: true, ua: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36' },
  'ipad-pro': { width: 1024, height: 1366, dpr: 2, mobile: true, touch: true, ua: 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Safari/604.1' },
  'desktop-1080': { width: 1920, height: 1080, dpr: 1, mobile: false, touch: false, ua: '' },
  'desktop-1440': { width: 2560, height: 1440, dpr: 1, mobile: false, touch: false, ua: '' },
};

export function registerEmulationTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'resize_viewport',
    'Resize the browser viewport to specific dimensions. Use this to test responsive layouts at different screen sizes.',
    {
      width: z.number().describe('Viewport width in pixels'),
      height: z.number().describe('Viewport height in pixels'),
      deviceScaleFactor: z.number().optional().describe('Device pixel ratio (default: 1)'),
      mobile: z.boolean().optional().describe('Whether to emulate mobile (default: false)'),
      userAgent: z.string().optional().describe('Custom user agent string'),
      touch: z.boolean().optional().describe('Enable touch emulation (default: false)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ width, height, deviceScaleFactor, mobile, userAgent, touch, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'resize_viewport',
        params: { width, height, deviceScaleFactor, mobile, userAgent, touch },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Viewport resized to ${width}x${height}` }] };
    }
  );

  server.tool(
    'emulate_device',
    'Emulate a specific device preset (iPhone 14, Pixel 7, iPad Pro, desktop). Automatically sets viewport, DPR, user agent, and touch emulation.',
    {
      device: z.enum(['iphone-14', 'pixel-7', 'ipad-pro', 'desktop-1080', 'desktop-1440'] as [string, ...string[]]).describe('Device preset name'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ device, tabId, apiKey }) => {
      const preset = DEVICE_PRESETS[device];
      if (!preset) {
        return { content: [{ type: 'text', text: `Unknown device: ${device}` }], isError: true };
      }
      const result = await bridge.sendCommand({
        command: 'emulate_device',
        params: {
          width: preset.width,
          height: preset.height,
          deviceScaleFactor: preset.dpr,
          mobile: preset.mobile,
          touch: preset.touch,
          userAgent: preset.ua,
        },
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: `Emulating ${device}: ${preset.width}x${preset.height}` }] };
    }
  );

  server.tool(
    'reset_viewport',
    'Reset viewport emulation to the browser\'s default size and user agent.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'reset_viewport',
        params: {},
        tabId,
        apiKey,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: 'Viewport reset to default' }] };
    }
  );

  server.tool(
    'get_active_media_queries',
    'Check which CSS media queries are currently active and which breakpoints match the current viewport.',
    {
      breakpoints: z.array(z.number()).optional().describe('Custom breakpoints to test (default: [320, 375, 428, 480, 640, 768, 1024, 1280, 1440, 1920])'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ breakpoints, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_active_media_queries',
        params: { breakpoints },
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
    'get_viewport_info',
    'Get current viewport dimensions, device pixel ratio, viewport meta tag, screen info, and user agent.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_viewport_info',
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
}
