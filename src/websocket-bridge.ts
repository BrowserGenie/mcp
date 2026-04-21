import { WebSocketServer, WebSocket } from 'ws';
import { BridgeCommand, BridgeResponse, PendingRequest, DEFAULT_TIMEOUT } from './types.js';

export class WebSocketBridge {
  private wss: WebSocketServer;
  private client: WebSocket | null = null;
  private pending = new Map<string, PendingRequest>();
  private port: number;

  constructor(port: number) {
    this.port = port;
    this.wss = new WebSocketServer({ port });

    this.wss.on('connection', (ws) => {
      if (this.client) {
        this.client.close();
      }
      this.client = ws;
      console.error(`[MCP Bridge] Extension connected on port ${this.port}`);

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          if (message.type === 'response' && message.requestId) {
            const pending = this.pending.get(message.requestId);
            if (pending) {
              clearTimeout(pending.timer);
              this.pending.delete(message.requestId);
              pending.resolve({
                success: message.success,
                data: message.data,
                error: message.error,
              });
            }
          }
        } catch (err) {
          console.error('[MCP Bridge] Failed to parse message:', err);
        }
      });

      ws.on('close', () => {
        console.error('[MCP Bridge] Extension disconnected');
        if (this.client === ws) {
          this.client = null;
        }
        this.rejectAllPending('Extension disconnected');
      });

      ws.on('error', (err) => {
        console.error('[MCP Bridge] WebSocket error:', err.message);
      });
    });

    this.wss.on('listening', () => {
      console.error(`[MCP Bridge] WebSocket server listening on port ${this.port}`);
    });
  }

  isConnected(): boolean {
    return this.client !== null && this.client.readyState === WebSocket.OPEN;
  }

  async sendCommand(cmd: BridgeCommand): Promise<BridgeResponse> {
    if (!this.isConnected()) {
      return {
        success: false,
        error: {
          code: 'NOT_CONNECTED',
          message: 'Chrome extension is not connected. Ensure the extension is installed, enabled, and the browser is running.',
        },
      };
    }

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

      const message = {
        id,
        type: 'request',
        command: cmd.command,
        params: cmd.params,
        tabId: cmd.tabId,
        apiKey: cmd.apiKey,
        timestamp: Date.now(),
      };

      this.client!.send(JSON.stringify(message));
    });
  }

  private rejectAllPending(reason: string): void {
    for (const [id, pending] of this.pending) {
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
    if (this.client) {
      this.client.close();
      this.client = null;
    }
    return new Promise((resolve) => {
      this.wss.close(() => resolve());
    });
  }
}
