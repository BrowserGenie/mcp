import { WebSocketServer, WebSocket } from 'ws';
import { BridgeCommand, BridgeResponse, PendingRequest, DEFAULT_TIMEOUT } from './types.js';

type ClientRole = 'extension' | 'mcp' | 'unknown';

interface BrokerClient {
  ws: WebSocket;
  role: ClientRole;
  id: string;
}

/**
 * WebSocketBridge can operate in two modes to support multiple concurrent MCP sessions:
 *
 *   - Broker: first MCP process binds the port. It accepts the Chrome extension as well as
 *     additional MCP processes that connect as clients. It routes requests/responses between
 *     MCP clients and the extension.
 *   - Client: if the port is already in use, the MCP process connects to the existing broker
 *     over WebSocket, identifies itself as an MCP client, and forwards commands through it.
 *
 * In either mode, the public API (`sendCommand`, `isConnected`, `close`) is the same so tool
 * handlers don't care which mode they are running in.
 *
 * If the broker process exits, client-mode MCPs auto-promote by retrying the port bind.
 */
export class WebSocketBridge {
  private port: number;
  private mode: 'broker' | 'client' | 'starting' = 'starting';
  private ready: Promise<void>;

  // Broker-mode state
  private wss: WebSocketServer | null = null;
  private extensionClient: WebSocket | null = null;
  private mcpClients = new Map<string, BrokerClient>();
  private requestOrigin = new Map<string, string>(); // requestId -> mcpClient.id (only forwarded requests)

  // Client-mode state
  private clientWs: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  // Shared state for locally-originating requests
  private pending = new Map<string, PendingRequest>();

  constructor(port: number) {
    this.port = port;
    this.ready = this.start();
  }

  private async start(): Promise<void> {
    // Try to bind the port first — if we succeed, we become the broker.
    const boundAsBroker = await this.tryBindAsBroker();
    if (boundAsBroker) {
      this.mode = 'broker';
      return;
    }
    // Otherwise, connect as a client to whoever currently owns the port.
    this.mode = 'client';
    this.connectAsClient();
  }

  private tryBindAsBroker(): Promise<boolean> {
    return new Promise((resolve) => {
      const server = new WebSocketServer({ port: this.port });
      let settled = false;
      server.once('listening', () => {
        if (settled) return;
        settled = true;
        this.wss = server;
        this.attachBrokerHandlers();
        console.error(`[MCP Bridge] Broker mode — WebSocket server listening on port ${this.port}`);
        resolve(true);
      });
      server.once('error', (err: NodeJS.ErrnoException) => {
        if (settled) return;
        settled = true;
        if (err.code === 'EADDRINUSE') {
          console.error(`[MCP Bridge] Port ${this.port} in use — running as MCP client`);
        } else {
          console.error('[MCP Bridge] Server error, falling back to client mode:', err.message);
        }
        try { server.close(); } catch { /* noop */ }
        resolve(false);
      });
    });
  }

  private attachBrokerHandlers(): void {
    if (!this.wss) return;
    this.wss.on('connection', (ws) => {
      const client: BrokerClient = { ws, role: 'unknown', id: crypto.randomUUID() };
      let registered = false;

      ws.on('message', (data) => {
        try {
          const msg = JSON.parse(data.toString());

          // First message must identify the client's role
          if (!registered && msg.type === 'hello') {
            client.role = msg.role === 'extension' ? 'extension' : 'mcp';
            registered = true;
            if (client.role === 'extension') {
              if (this.extensionClient && this.extensionClient !== ws) {
                try { this.extensionClient.close(); } catch { /* noop */ }
              }
              this.extensionClient = ws;
              console.error('[MCP Bridge] Extension connected');
            } else {
              this.mcpClients.set(client.id, client);
              console.error(`[MCP Bridge] MCP client connected (${this.mcpClients.size} total)`);
            }
            return;
          }

          // Legacy: treat an unsolicited non-hello message as an extension message
          if (!registered) {
            client.role = 'extension';
            registered = true;
            this.extensionClient = ws;
          }

          if (client.role === 'extension' && msg.type === 'response') {
            this.routeResponseFromExtension(msg);
          } else if (client.role === 'mcp' && msg.type === 'request') {
            // Track origin so we can route the matching response back
            this.requestOrigin.set(msg.id, client.id);
            this.forwardRequestToExtension(msg, client.id);
          }
        } catch (err) {
          console.error('[MCP Bridge] Failed to parse message:', err);
        }
      });

      ws.on('close', () => {
        if (client.role === 'extension' && this.extensionClient === ws) {
          this.extensionClient = null;
          console.error('[MCP Bridge] Extension disconnected');
          this.rejectAllPending('Extension disconnected');
          // Inform all MCP clients about pending requests they were waiting on
          for (const [requestId, originId] of this.requestOrigin) {
            const c = this.mcpClients.get(originId);
            if (c && c.ws.readyState === WebSocket.OPEN) {
              c.ws.send(JSON.stringify({
                id: crypto.randomUUID(), type: 'response', requestId,
                success: false, error: { code: 'CONNECTION_LOST', message: 'Extension disconnected' },
              }));
            }
          }
          this.requestOrigin.clear();
        } else if (client.role === 'mcp') {
          this.mcpClients.delete(client.id);
          // Discard origin entries for this client
          for (const [reqId, originId] of this.requestOrigin) {
            if (originId === client.id) this.requestOrigin.delete(reqId);
          }
        }
      });

      ws.on('error', (err) => {
        console.error(`[MCP Bridge] Client (${client.role}) error:`, err.message);
      });
    });
  }

  private routeResponseFromExtension(msg: { requestId: string; success: boolean; data?: unknown; error?: { code: string; message: string } }): void {
    const originId = this.requestOrigin.get(msg.requestId);
    if (originId) {
      this.requestOrigin.delete(msg.requestId);
      const client = this.mcpClients.get(originId);
      if (client && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify(msg));
      }
      return;
    }
    // No origin → response is for a locally-originating request (from this broker's own MCP server)
    const pending = this.pending.get(msg.requestId);
    if (pending) {
      clearTimeout(pending.timer);
      this.pending.delete(msg.requestId);
      pending.resolve({
        success: msg.success,
        data: msg.data,
        error: msg.error,
      });
    }
  }

  private forwardRequestToExtension(msg: Record<string, unknown>, originId: string): void {
    if (!this.extensionClient || this.extensionClient.readyState !== WebSocket.OPEN) {
      this.requestOrigin.delete(msg.id as string);
      const client = this.mcpClients.get(originId);
      if (client) {
        client.ws.send(JSON.stringify({
          id: crypto.randomUUID(),
          type: 'response',
          requestId: msg.id,
          success: false,
          error: { code: 'NOT_CONNECTED', message: 'Chrome extension is not connected.' },
        }));
      }
      return;
    }
    this.extensionClient.send(JSON.stringify(msg));
  }

  private connectAsClient(): void {
    if (this.clientWs) return;
    const url = `ws://localhost:${this.port}`;
    const ws = new WebSocket(url);
    this.clientWs = ws;

    ws.once('open', () => {
      ws.send(JSON.stringify({ type: 'hello', role: 'mcp' }));
      console.error('[MCP Bridge] Connected to existing broker as MCP client');
    });

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'response' && msg.requestId) {
          const pending = this.pending.get(msg.requestId);
          if (pending) {
            clearTimeout(pending.timer);
            this.pending.delete(msg.requestId);
            pending.resolve({
              success: msg.success,
              data: msg.data,
              error: msg.error,
            });
          }
        }
      } catch (err) {
        console.error('[MCP Bridge] Failed to parse broker message:', err);
      }
    });

    ws.on('close', () => {
      this.clientWs = null;
      this.rejectAllPending('Broker connection lost');
      // Try to promote ourselves into broker mode after a short delay
      if (this.mode === 'client') {
        if (this.reconnectTimer) return;
        this.reconnectTimer = setTimeout(async () => {
          this.reconnectTimer = null;
          const promoted = await this.tryBindAsBroker();
          if (promoted) {
            this.mode = 'broker';
          } else {
            this.mode = 'client';
            this.connectAsClient();
          }
        }, 500);
      }
    });

    ws.on('error', (err) => {
      console.error('[MCP Bridge] Broker connection error:', err.message);
    });
  }

  isConnected(): boolean {
    if (this.mode === 'broker') {
      return this.extensionClient !== null && this.extensionClient.readyState === WebSocket.OPEN;
    }
    if (this.mode === 'client') {
      return this.clientWs !== null && this.clientWs.readyState === WebSocket.OPEN;
    }
    return false;
  }

  async sendCommand(cmd: BridgeCommand): Promise<BridgeResponse> {
    await this.ready;

    if (this.mode === 'broker') {
      if (!this.extensionClient || this.extensionClient.readyState !== WebSocket.OPEN) {
        return {
          success: false,
          error: {
            code: 'NOT_CONNECTED',
            message: 'Chrome extension is not connected. Ensure the extension is installed, enabled, and the browser is running.',
          },
        };
      }
      return this.dispatch(cmd, (payload) => this.extensionClient!.send(JSON.stringify(payload)));
    }

    // client mode
    if (!this.clientWs || this.clientWs.readyState !== WebSocket.OPEN) {
      return {
        success: false,
        error: {
          code: 'NOT_CONNECTED',
          message: 'Not connected to broker / extension. The Chrome extension must be running.',
        },
      };
    }
    return this.dispatch(cmd, (payload) => this.clientWs!.send(JSON.stringify(payload)));
  }

  private dispatch(cmd: BridgeCommand, send: (payload: Record<string, unknown>) => void): Promise<BridgeResponse> {
    const id = crypto.randomUUID();
    const timeout = cmd.timeout ?? DEFAULT_TIMEOUT;

    return new Promise<BridgeResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({
          success: false,
          error: {
            code: 'TIMEOUT',
            message: `Command '${cmd.command}' timed out after ${timeout}ms`,
          },
        });
      }, timeout);

      this.pending.set(id, { resolve, reject, timer });

      send({
        id,
        type: 'request',
        command: cmd.command,
        params: cmd.params,
        tabId: cmd.tabId,
        apiKey: cmd.apiKey,
        timestamp: Date.now(),
      });
    });
  }

  private rejectAllPending(reason: string): void {
    for (const [, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.resolve({
        success: false,
        error: {
          code: 'CONNECTION_LOST',
          message: reason,
        },
      });
    }
    this.pending.clear();
  }

  async close(): Promise<void> {
    this.rejectAllPending('Server shutting down');
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.clientWs) {
      try { this.clientWs.close(); } catch { /* noop */ }
      this.clientWs = null;
    }
    if (this.wss) {
      // Close all client sockets
      for (const client of this.mcpClients.values()) {
        try { client.ws.close(); } catch { /* noop */ }
      }
      this.mcpClients.clear();
      if (this.extensionClient) {
        try { this.extensionClient.close(); } catch { /* noop */ }
        this.extensionClient = null;
      }
      await new Promise<void>((resolve) => this.wss!.close(() => resolve()));
      this.wss = null;
    }
  }
}
