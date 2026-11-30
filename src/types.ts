export interface BridgeCommand {
  command: string;
  params: Record<string, unknown>;
  tabId?: number;
  apiKey?: string;
  timeout?: number;
  /** Profile ID or name. Overrides the per-call and session defaults. */
  profile?: string;
}

export interface ProfileInfo {
  profileId: string;
  profileName: string;
  connected: boolean;
}

export interface BridgeResponse {
  success: boolean;
  data?: unknown;
  error?: {
    code: string;
    message: string;
  };
}

export interface PendingRequest {
  resolve: (value: BridgeResponse) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export const DEFAULT_TIMEOUT = 30_000;
export const LONG_TIMEOUT = 60_000;
export const WEBSOCKET_PORT = parseInt(process.env.WEBSOCKET_PORT || '7890', 10);
