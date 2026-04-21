#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { WebSocketBridge } from './websocket-bridge.js';
import { createServer } from './server.js';
import { WEBSOCKET_PORT } from './types.js';

const bridge = new WebSocketBridge(WEBSOCKET_PORT);
const server = createServer(bridge);

const transport = new StdioServerTransport();

async function main() {
  await server.connect(transport);
  console.error(`[MCP Server] Browser Automation MCP server running (WebSocket port: ${WEBSOCKET_PORT})`);
}

async function shutdown() {
  console.error('[MCP Server] Shutting down...');
  await bridge.close();
  await server.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch((err) => {
  console.error('[MCP Server] Fatal error:', err);
  process.exit(1);
});
