import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebSocketBridge } from '../websocket-bridge.js';
import { registerNavigationTools } from './navigation.js';
import { registerTabManagementTools } from './tab-management.js';
import { registerKeyboardTools } from './keyboard.js';
import { registerScreenshotTools } from './screenshot.js';
import { registerClickTools } from './click.js';
import { registerInputTools } from './input.js';
import { registerDragDropTools } from './drag-drop.js';
import { registerHoverTools } from './hover.js';

import { registerDevtoolsSourcesTools } from './devtools-sources.js';
import { registerDevtoolsModifyTools } from './devtools-modify.js';
import { registerDevtoolsNetworkTools } from './devtools-network.js';
import { registerDevtoolsStorageTools } from './devtools-storage.js';
import { registerDevtoolsConsoleTools } from './devtools-console.js';

export function registerAllTools(server: McpServer, bridge: WebSocketBridge) {
  registerNavigationTools(server, bridge);
  registerTabManagementTools(server, bridge);
  registerKeyboardTools(server, bridge);
  registerScreenshotTools(server, bridge);
  registerClickTools(server, bridge);
  registerInputTools(server, bridge);
  registerDragDropTools(server, bridge);
  registerHoverTools(server, bridge);

  registerDevtoolsSourcesTools(server, bridge);
  registerDevtoolsModifyTools(server, bridge);
  registerDevtoolsNetworkTools(server, bridge);
  registerDevtoolsStorageTools(server, bridge);
  registerDevtoolsConsoleTools(server, bridge);
}
