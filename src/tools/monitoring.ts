import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerMonitoringTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'monitor_storage_events',
    'Monitor localStorage and sessionStorage changes. IMPORTANT: Due to the Web Storage API spec, storage events only fire in OTHER tabs — same-tab changes are NOT captured. Start monitoring, get recorded events (from all tabs of same origin), or stop monitoring.',
    {
      action: z.enum(['start', 'stop', 'get']).describe('Start monitoring, stop, or get recorded events'),
      storageType: z.enum(['local', 'session', 'both']).optional().default('both').describe('Which storage type to monitor'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ action, storageType, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'monitor_storage_events',
        params: { action, storageType },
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
    'monitor_cookie_changes',
    'Monitor cookie changes across all tabs. Start monitoring, get recorded changes, or stop. Optionally filter by domain.',
    {
      action: z.enum(['start', 'stop', 'get']).describe('Start, stop, or get recorded changes'),
      domain: z.string().optional().describe('Filter by domain'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ action, domain, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'monitor_cookie_changes',
        params: { action, domain },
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
    'monitor_console_events',
    'Real-time console event monitoring. Start monitoring, get events since last read, or stop. Filter by log level.',
    {
      action: z.enum(['start', 'stop', 'get']).describe('Start, stop, or get events since last read'),
      levels: z.array(z.enum(['log', 'warn', 'error', 'info'])).optional().default(['error', 'warn']).describe('Log levels to capture'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ action, levels, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'monitor_console_events',
        params: { action, levels },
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
}
