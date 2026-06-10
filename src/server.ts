import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebSocketBridge } from './websocket-bridge.js';
import { registerAllTools } from './tools/index.js';

export function createServer(bridge: WebSocketBridge): McpServer {
  const server = new McpServer({
    name: 'browser-genie',
    version: '1.0.1',
  });

  registerAllTools(server, bridge);

  return server;
}
