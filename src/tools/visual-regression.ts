import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

export function registerVisualRegressionTools(server: McpServer, _bridge: WebSocketBridge) {
  server.tool(
    'compare_screenshots',
    'Compare two screenshots pixel-by-pixel using pixelmatch. Returns match percentage, mismatched pixel count, and a diff image.',
    {
      beforeImage: z.string().describe('Base64-encoded PNG image (before)'),
      afterImage: z.string().describe('Base64-encoded PNG image (after)'),
      threshold: z.number().optional().default(0.1).describe('Perceptual difference threshold (0-1). Smaller is more sensitive.'),
      includeDiffImage: z.boolean().optional().default(true).describe('Return a base64 diff image highlighting mismatches'),
    },
    async ({ beforeImage, afterImage, threshold, includeDiffImage }) => {
      try {
        const beforeBuffer = Buffer.from(beforeImage, 'base64');
        const afterBuffer = Buffer.from(afterImage, 'base64');

        const beforePng = PNG.sync.read(beforeBuffer);
        const afterPng = PNG.sync.read(afterBuffer);

        const { width, height } = beforePng;
        if (afterPng.width !== width || afterPng.height !== height) {
          return {
            content: [{ type: 'text', text: `Error: Image dimensions do not match. Before: ${width}x${height}, After: ${afterPng.width}x${afterPng.height}` }],
            isError: true,
          };
        }

        const diff = new PNG({ width, height });
        const mismatchedPixels = pixelmatch(
          beforePng.data,
          afterPng.data,
          diff.data,
          width,
          height,
          { threshold, includeAA: true }
        );

        const totalPixels = width * height;
        const matchPercentage = Math.round(((totalPixels - mismatchedPixels) / totalPixels) * 10000) / 100;

        let diffImageBase64: string | undefined;
        if (includeDiffImage) {
          diffImageBase64 = PNG.sync.write(diff).toString('base64');
        }

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  matchPercentage,
                  mismatchedPixels,
                  totalPixels,
                  threshold,
                  diffImageBase64,
                  passed: mismatchedPixels === 0,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err: any) {
        return {
          content: [{ type: 'text', text: `Error comparing screenshots: ${err.message}` }],
          isError: true,
        };
      }
    }
  );
}
