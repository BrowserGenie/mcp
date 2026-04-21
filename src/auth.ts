import { BridgeResponse } from './types.js';

export function createAuthError(): BridgeResponse {
  return {
    success: false,
    error: {
      code: 'AUTH_FAILED',
      message: 'Invalid API key. Generate or check your API key in the extension popup.',
    },
  };
}
