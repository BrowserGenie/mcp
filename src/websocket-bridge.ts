import { WebSocketServer, WebSocket } from 'ws';
import { BridgeCommand, BridgeResponse, PendingRequest, ProfileInfo, DEFAULT_TIMEOUT } from './types.js';
import { ALL_PROFILES, ProfileResolution, describeProfiles, profileContext, resolveProfile } from './profiles.js';

type ClientRole = 'extension' | 'mcp' | 'unknown';

interface BrokerClient {
  ws: WebSocket;
  role: ClientRole;
  id: string;
}

/** One connected extension, i.e. one Chrome profile. */
interface ExtensionConnection {
  ws: WebSocket;
  profileId: string;
  profileName: string;
}

const LIST_PROFILES_TIMEOUT = 5_000;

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
 * The broker accepts one extension connection per Chrome profile, keyed by the `profileId`
 * the extension sends in its hello. Every request carries an optional `profile` selector
 * (ID or name), which the broker resolves to one of those connections. Each MCP process
 * keeps its own default profile (see `selectProfile`).
 *
 * If the broker process exits, client-mode MCPs auto-promote by retrying the port bind.
 */
export class WebSocketBridge {
  private port: number;
  private mode: 'broker' | 'client' | 'starting' = 'starting';
  private ready: Promise<void>;

  // Broker-mode state
  private wss: WebSocketServer | null = null;
  private extensions = new Map<string, ExtensionConnection>(); // profileId -> live connection
  private knownProfiles = new Map<string, { profileId: string; profileName: string }>(); // every profile seen
  private mcpClients = new Map<string, BrokerClient>();
  private requestOrigin = new Map<string, string>(); // requestId -> mcpClient.id (only forwarded requests)
  private requestTarget = new Map<string, ExtensionConnection>(); // requestId -> extension it was sent to

  // Client-mode state
  private clientWs: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  // Shared state for locally-originating requests
  private pending = new Map<string, PendingRequest>();

  // Default profile for this MCP process (profile ID), set by select_profile
  private selectedProfileId: string | undefined;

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
      let extension: ExtensionConnection | null = null;
      let registered = false;

      ws.on('message', (data) => {
        try {
          const msg = JSON.parse(data.toString());

          // First message must identify the client's role
          if (!registered && msg.type === 'hello') {
            client.role = msg.role === 'extension' ? 'extension' : 'mcp';
            registered = true;
            if (client.role === 'extension') {
              extension = this.registerExtension(ws, client.id, msg.profileId, msg.profileName);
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
            extension = this.registerExtension(ws, client.id);
          }

          if (client.role === 'extension' && extension) {
            if (msg.type === 'response') {
              this.routeResponseFromExtension(msg, extension);
            } else if (msg.type === 'profile-update' && typeof msg.profileName === 'string') {
              extension.profileName = msg.profileName;
              this.knownProfiles.set(extension.profileId, { profileId: extension.profileId, profileName: msg.profileName });
              console.error(`[MCP Bridge] Profile ${extension.profileId} renamed to "${msg.profileName}"`);
            }
          } else if (client.role === 'mcp' && msg.type === 'request') {
            // Track origin so we can route the matching response back
            this.requestOrigin.set(msg.id, client.id);
            this.forwardRequestToExtension(msg, client.id);
          } else if (client.role === 'mcp' && msg.type === 'list-profiles') {
            ws.send(JSON.stringify({ type: 'profiles', requestId: msg.id, profiles: this.profileList() }));
          }
        } catch (err) {
          console.error('[MCP Bridge] Failed to parse message:', err);
        }
      });

      ws.on('close', () => {
        if (client.role === 'extension' && extension) {
          this.unregisterExtension(extension);
        } else if (client.role === 'mcp') {
          this.mcpClients.delete(client.id);
          // Discard origin entries for this client
          for (const [reqId, originId] of this.requestOrigin) {
            if (originId === client.id) {
              this.requestOrigin.delete(reqId);
              this.requestTarget.delete(reqId);
            }
          }
        }
      });

      ws.on('error', (err) => {
        console.error(`[MCP Bridge] Client (${client.role}) error:`, err.message);
      });
    });
  }

  private registerExtension(ws: WebSocket, connectionId: string, profileId?: unknown, profileName?: unknown): ExtensionConnection {
    // Extensions that predate profile support send no ID; give them one for this connection.
    const id = typeof profileId === 'string' && profileId ? profileId : `legacy-${connectionId}`;
    const name = typeof profileName === 'string' ? profileName : '';
    const conn: ExtensionConnection = { ws, profileId: id, profileName: name };

    // The same profile reconnecting (e.g. its service worker restarted) replaces its old socket.
    // Other profiles are left alone.
    const previous = this.extensions.get(id);
    if (previous && previous.ws !== ws) {
      try { previous.ws.close(); } catch { /* noop */ }
    }
    this.extensions.set(id, conn);
    this.knownProfiles.set(id, { profileId: id, profileName: name });
    console.error(`[MCP Bridge] Extension connected: ${describeProfiles([{ ...conn, connected: true }])} — ${this.extensions.size} profile(s) connected`);
    return conn;
  }

  private unregisterExtension(conn: ExtensionConnection): void {
    // Only drop the entry if it still points at this socket (it may have been replaced).
    if (this.extensions.get(conn.profileId) === conn) {
      this.extensions.delete(conn.profileId);
    }
    // Legacy connections get a fresh ID each time, so don't keep them around as "known".
    if (conn.profileId.startsWith('legacy-')) {
      this.knownProfiles.delete(conn.profileId);
    }
    console.error(`[MCP Bridge] Extension disconnected: ${describeProfiles([{ ...conn, connected: false }])} — ${this.extensions.size} profile(s) connected`);

    // Fail only the requests that were waiting on this connection.
    for (const [requestId, target] of this.requestTarget) {
      if (target !== conn) continue;
      this.requestTarget.delete(requestId);
      const error = { code: 'CONNECTION_LOST', message: 'Extension disconnected' };
      const originId = this.requestOrigin.get(requestId);
      if (originId) {
        this.requestOrigin.delete(requestId);
        const c = this.mcpClients.get(originId);
        if (c && c.ws.readyState === WebSocket.OPEN) {
          c.ws.send(JSON.stringify({ id: crypto.randomUUID(), type: 'response', requestId, success: false, error }));
        }
      } else {
        this.settlePending(requestId, { success: false, error });
      }
    }
  }

  private profileList(): ProfileInfo[] {
    return [...this.knownProfiles.values()].map((p) => {
      const live = this.extensions.get(p.profileId);
      return {
        profileId: p.profileId,
        profileName: live ? live.profileName : p.profileName,
        connected: !!live && live.ws.readyState === WebSocket.OPEN,
      };
    });
  }

  /** Broker only: find the live connection for a profile selector. */
  private resolveConnection(selector?: string): { conn: ExtensionConnection } | { error: NonNullable<BridgeResponse['error']> } {
    const resolution = resolveProfile(this.profileList(), selector);
    if (!resolution.ok) return { error: resolution.error };
    const conn = this.extensions.get(resolution.profile.profileId);
    if (!conn) {
      return { error: { code: 'NOT_CONNECTED', message: 'Chrome extension is not connected.' } };
    }
    return { conn };
  }

  private routeResponseFromExtension(
    msg: { requestId: string; success: boolean; data?: unknown; error?: { code: string; message: string } },
    from: ExtensionConnection,
  ): void {
    const target = this.requestTarget.get(msg.requestId);
    // Ignore responses from a profile the request was never sent to.
    if (target && target !== from) return;
    this.requestTarget.delete(msg.requestId);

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
    this.settlePending(msg.requestId, { success: msg.success, data: msg.data, error: msg.error });
  }

  private forwardRequestToExtension(msg: Record<string, unknown>, originId: string): void {
    const selector = typeof msg.profile === 'string' ? msg.profile : undefined;
    const route = this.resolveConnection(selector);
    if ('error' in route) {
      this.requestOrigin.delete(msg.id as string);
      const client = this.mcpClients.get(originId);
      if (client) {
        client.ws.send(JSON.stringify({
          id: crypto.randomUUID(),
          type: 'response',
          requestId: msg.id,
          success: false,
          error: route.error,
        }));
      }
      return;
    }
    this.requestTarget.set(msg.id as string, route.conn);
    route.conn.ws.send(JSON.stringify(msg));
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
          this.settlePending(msg.requestId, { success: msg.success, data: msg.data, error: msg.error });
        } else if (msg.type === 'profiles' && msg.requestId) {
          this.settlePending(msg.requestId, { success: true, data: msg.profiles });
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
      return [...this.extensions.values()].some((c) => c.ws.readyState === WebSocket.OPEN);
    }
    if (this.mode === 'client') {
      return this.clientWs !== null && this.clientWs.readyState === WebSocket.OPEN;
    }
    return false;
  }

  /** Every profile the broker has seen since it started, with its connection state. */
  async listProfiles(): Promise<{ success: true; profiles: ProfileInfo[] } | { success: false; error: NonNullable<BridgeResponse['error']> }> {
    await this.ready;
    if (this.mode === 'broker') {
      return { success: true, profiles: this.profileList() };
    }
    if (!this.clientWs || this.clientWs.readyState !== WebSocket.OPEN) {
      return { success: false, error: { code: 'NOT_CONNECTED', message: 'Not connected to broker / extension. The Chrome extension must be running.' } };
    }
    const ws = this.clientWs;
    const id = crypto.randomUUID();
    const result = await new Promise<BridgeResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({
          success: false,
          error: {
            code: 'TIMEOUT',
            message: 'The MCP process that owns the WebSocket port did not answer. It may be an older version without profile support; restart your MCP sessions.',
          },
        });
      }, LIST_PROFILES_TIMEOUT);
      this.pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ type: 'list-profiles', id }));
    });
    if (!result.success) return { success: false, error: result.error! };
    return { success: true, profiles: result.data as ProfileInfo[] };
  }

  /** The profile selector that applies right now: per-call `profile`, else this session's selection. */
  currentProfileSelector(): string | undefined {
    return profileContext.getStore() ?? this.selectedProfileId;
  }

  getSelectedProfileId(): string | undefined {
    return this.selectedProfileId;
  }

  /** Set (or with no selector, clear) the default profile for this MCP session. */
  async selectProfile(selector?: string): Promise<ProfileResolution | { ok: true; profile: null }> {
    if (selector === undefined || selector.trim() === '') {
      this.selectedProfileId = undefined;
      return { ok: true, profile: null };
    }
    const list = await this.listProfiles();
    if (!list.success) return { ok: false, error: list.error };
    const resolution = resolveProfile(list.profiles, selector);
    if (resolution.ok) this.selectedProfileId = resolution.profile.profileId;
    return resolution;
  }

  /**
   * Profiles a command should fan out to. Only list_tabs uses this, because it is the
   * only tool that accepts `profile: "all"`; everything else goes through sendCommand.
   */
  async resolveTargets(selector = this.currentProfileSelector()): Promise<{ ok: true; profiles: ProfileInfo[] } | { ok: false; error: NonNullable<BridgeResponse['error']> }> {
    const list = await this.listProfiles();
    if (!list.success) return { ok: false, error: list.error };
    if (selector?.trim().toLowerCase() === ALL_PROFILES) {
      const connected = list.profiles.filter((p) => p.connected);
      if (connected.length === 0) return resolveProfile(connected) as { ok: false; error: NonNullable<BridgeResponse['error']> };
      return { ok: true, profiles: connected };
    }
    const resolution = resolveProfile(list.profiles, selector);
    if (!resolution.ok) return resolution;
    return { ok: true, profiles: [resolution.profile] };
  }

  async sendCommand(cmd: BridgeCommand): Promise<BridgeResponse> {
    await this.ready;
    const selector = cmd.profile ?? this.currentProfileSelector();

    if (this.mode === 'broker') {
      const route = this.resolveConnection(selector);
      if ('error' in route) return { success: false, error: route.error };
      return this.dispatch(cmd, selector, (payload) => {
        this.requestTarget.set(payload.id as string, route.conn);
        route.conn.ws.send(JSON.stringify(payload));
      });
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
    return this.dispatch(cmd, selector, (payload) => this.clientWs!.send(JSON.stringify(payload)));
  }

  private dispatch(cmd: BridgeCommand, profile: string | undefined, send: (payload: Record<string, unknown>) => void): Promise<BridgeResponse> {
    const id = crypto.randomUUID();
    const timeout = cmd.timeout ?? DEFAULT_TIMEOUT;

    return new Promise<BridgeResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        this.requestTarget.delete(id);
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
        profile,
        timestamp: Date.now(),
      });
    });
  }

  private settlePending(requestId: string, response: BridgeResponse): void {
    const pending = this.pending.get(requestId);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending.delete(requestId);
    pending.resolve(response);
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
      for (const conn of this.extensions.values()) {
        try { conn.ws.close(); } catch { /* noop */ }
      }
      this.extensions.clear();
      await new Promise<void>((resolve) => this.wss!.close(() => resolve()));
      this.wss = null;
    }
  }
}
