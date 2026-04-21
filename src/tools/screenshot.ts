import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerScreenshotTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'screenshot_viewport',
    'Capture a screenshot of the visible browser viewport',
    {
      format: z.enum(['png', 'jpeg']).optional().describe('Image format (default: png)'),
      quality: z.number().min(0).max(100).optional().describe('JPEG quality 0-100 (only for jpeg format)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
    },
    async ({ format, quality, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'screenshot_viewport',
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
    'screenshot_full_page',
    'Capture a full-page screenshot including content below the fold (requires scrolling)',
    {
      format: z.enum(['png', 'jpeg']).optional().describe('Image format (default: png)'),
      quality: z.number().min(0).max(100).optional().describe('JPEG quality 0-100 (only for jpeg format)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to active tab)'),
      apiKey: z.string().optional().describe('API key for authentication'),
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
}
