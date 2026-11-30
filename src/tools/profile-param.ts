import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z, ZodRawShape } from 'zod';
import { profileContext } from '../profiles.js';

export const PROFILE_PARAM_DESCRIPTION =
  'Chrome profile to run this on: a profile ID or name from list_profiles. ' +
  'Defaults to the profile chosen with select_profile, or to the only connected profile.';

/**
 * Returns a view of `server` whose `tool()` adds an optional `profile` parameter to every
 * tool and makes its value available to `WebSocketBridge.sendCommand` for the duration of
 * the call. Tool handlers don't need to know about profiles at all.
 *
 * Only the `tool(name, description, paramsShape, callback)` form is supported, which is
 * the one every tool in this package uses.
 */
export function withProfileParam(server: McpServer): McpServer {
  const view = Object.create(server) as McpServer;
  view.tool = ((...args: unknown[]) => {
    const [name, description, shape, callback] = args as [string, string, ZodRawShape, (...a: any[]) => any];
    if (args.length !== 4 || typeof callback !== 'function') {
      throw new Error(`withProfileParam: tool "${name}" must use tool(name, description, shape, callback)`);
    }
    const fullShape = 'profile' in shape
      ? shape
      : { ...shape, profile: z.string().optional().describe(PROFILE_PARAM_DESCRIPTION) };
    return server.tool(name, description, fullShape, (params: { profile?: string }, extra: unknown) =>
      profileContext.run(params.profile, () => callback(params, extra)));
  }) as McpServer['tool'];
  return view;
}
