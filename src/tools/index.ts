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

import { registerAccessibilityTools } from './accessibility.js';
import { registerEmulationTools } from './emulation.js';
import { registerElementTools } from './elements.js';
import { registerAuditTools } from './audit.js';
import { registerInteractionTools } from './interaction.js';
import { registerMonitoringTools } from './monitoring.js';
import { registerQaTools } from './qa.js';
import { registerGestureTools } from './gestures.js';
import { registerMacroTools } from './macros.js';
import { registerVisualRegressionTools } from './visual-regression.js';
import { registerDomTreeTools } from './dom-tree.js';
import { registerProfileTools } from './profiles.js';
import { withProfileParam } from './profile-param.js';

export function registerAllTools(mcpServer: McpServer, bridge: WebSocketBridge) {
  registerProfileTools(mcpServer, bridge);

  // Every other tool gets an optional `profile` parameter.
  const server = withProfileParam(mcpServer);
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

  registerAccessibilityTools(server, bridge);
  registerEmulationTools(server, bridge);
  registerElementTools(server, bridge);
  registerAuditTools(server, bridge);
  registerInteractionTools(server, bridge);
  registerMonitoringTools(server, bridge);
  registerQaTools(server, bridge);
  registerGestureTools(server, bridge);
  registerMacroTools(server, bridge);
  registerVisualRegressionTools(server, bridge);
  registerDomTreeTools(server, bridge);
}
