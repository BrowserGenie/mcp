import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WebSocketBridge } from '../websocket-bridge.js';
import { LONG_TIMEOUT } from '../types.js';

export function registerQaTools(server: McpServer, bridge: WebSocketBridge) {
  server.tool(
    'assert_element',
    'Assert a condition on an element. Returns whether the assertion passed, the actual value, and a message. Essential for automated testing workflows. Each assertion checks a specific property: exists / notExists check DOM presence; isVisible / isNotVisible check layout visibility (not just opacity); isEnabled / isDisabled check the disabled attribute; isFocused checks keyboard focus; isChecked / isNotChecked check checkbox state; textEquals / textContains compare visible text content; valueEquals compares input value; hasAttribute / hasClass check attributes.',
    {
      assertion: z.enum([
        'exists', 'notExists', 'isVisible', 'isNotVisible',
        'isEnabled', 'isDisabled', 'isFocused', 'isNotFocused',
        'isChecked', 'isNotChecked', 'isSelected', 'isNotSelected',
        'textEquals', 'textContains', 'valueEquals',
        'hasAttribute', 'hasClass', 'isValid', 'isInvalid',
      ]).describe('Type of assertion to check'),
      selector: z.string().describe('CSS selector for the element'),
      expected: z.string().optional().describe('Expected value for textEquals, textContains, or valueEquals'),
      attributeName: z.string().optional().describe('Attribute name for hasAttribute assertion'),
      className: z.string().optional().describe('Class name for hasClass assertion'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ assertion, selector, expected, attributeName, className, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'assert_element',
        params: { assertion, selector, expected, attributeName, className },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'check_form_validity',
    'Check HTML5 form validation state for a form or all form elements within a selector. Returns validity details per element including valueMissing, typeMismatch, patternMismatch, etc.',
    {
      selector: z.string().describe('CSS selector for form or form element'),
      checkAll: z.boolean().optional().describe('Check all form elements within the selector (default: true)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, checkAll, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'check_form_validity',
        params: { selector, checkAll },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'tab_to_next',
    'Simulate Tab key navigation and track focus movement. Returns previous and current focused element info, and whether focus wrapped around.',
    {
      direction: z.enum(['next', 'previous']).optional().default('next').describe('Tab direction'),
      shift: z.boolean().optional().describe('Hold Shift for reverse tab order'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ direction, shift, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'tab_to_next',
        params: { direction, shift },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'set_input_files',
    'Set files on a file input element for testing file uploads. Uses CDP DOM.setFileInputFiles for virtual file creation.',
    {
      selector: z.string().describe('CSS selector for file input element'),
      files: z.array(z.string()).describe('Array of file paths or { name, mimeType, content: base64 } objects'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, files, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'set_input_files',
        params: { selector, files },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'emulate_network_conditions',
    'Simulate slow or offline network conditions. Use this to test how pages behave on poor connections. Set reset=true to restore normal conditions.',
    {
      offline: z.boolean().optional().default(false).describe('Simulate offline mode'),
      latency: z.number().optional().describe('Additional latency in ms'),
      downloadThroughput: z.number().optional().describe('Download throughput in bytes/sec (e.g., 50000 for 50KB/s)'),
      uploadThroughput: z.number().optional().describe('Upload throughput in bytes/sec'),
      reset: z.boolean().optional().describe('Reset to normal network conditions'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ offline, latency, downloadThroughput, uploadThroughput, reset, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'emulate_network_conditions',
        params: { offline, latency, downloadThroughput, uploadThroughput, reset },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'intercept_requests',
    'Intercept and modify or block network requests. Use block to abort requests, modify to return custom responses, or clear to remove all intercepts.',
    {
      action: z.enum(['block', 'modify', 'allow', 'clear']).describe('Block requests, modify responses, allow all, or clear all intercepts'),
      urlPattern: z.string().optional().describe('URL pattern to match (substring)'),
      method: z.string().optional().describe('HTTP method to match'),
      statusCode: z.number().optional().describe('Override response status code (for modify)'),
      responseBody: z.string().optional().describe('Override response body (for modify)'),
      responseHeaders: z.record(z.string()).optional().describe('Override response headers'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ action, urlPattern, method, statusCode, responseBody, responseHeaders, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'intercept_requests',
        params: { action, urlPattern, method, statusCode, responseBody, responseHeaders },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'snapshot_page_state',
    'Capture a complete snapshot of the page state: HTML, localStorage, sessionStorage, cookies, scroll position, and form values. Use with restore_page_state to return to this exact state.',
    {
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'snapshot_page_state',
        params: {},
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'restore_page_state',
    'Restore a page from a previously captured snapshot. Navigates to the URL, restores storage, cookies, HTML, and scroll position.',
    {
      snapshot: z.object({
        url: z.string(),
        html: z.string().optional(),
        localStorage: z.record(z.string()).optional(),
        sessionStorage: z.record(z.string()).optional(),
        cookies: z.array(z.any()).optional(),
        scrollPosition: z.object({ x: z.number(), y: z.number() }).optional(),
      }).describe('Previously captured snapshot object'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ snapshot, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'restore_page_state',
        params: { snapshot },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: 'Page state restored' }] };
    }
  );

  server.tool(
    'wait_for_condition',
    'Wait until a JavaScript condition evaluates to true. Polls the expression at the specified interval until the timeout. Returns whether the condition was met and how long it took.',
    {
      expression: z.string().describe('JavaScript expression that returns truthy when condition is met'),
      timeout: z.number().optional().default(10000).describe('Max wait time in ms'),
      interval: z.number().optional().default(500).describe('Polling interval in ms'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ expression, timeout, interval, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'wait_for_condition',
        params: { expression, timeout, interval },
        tabId,
        apiKey,
        timeout: timeout + 5000,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'assert_no_console_errors',
    'Assert that there are no console errors (or specified level entries) for the tab. Returns error count, list of errors, and pass/fail.',
    {
      level: z.enum(['error', 'warn', 'log', 'info']).optional().default('error').describe('Console level to check'),
      clear: z.boolean().optional().default(false).describe('Clear logs after checking'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ level, clear, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'assert_no_console_errors',
        params: { level, clear },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'assert_no_network_errors',
    'Assert that there are no failed network requests (4xx, 5xx, or failed) for the tab. Returns failed count, list of failed requests, and pass/fail.',
    {
      clear: z.boolean().optional().default(false).describe('Clear network logs after checking'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ clear, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'assert_no_network_errors',
        params: { clear },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'get_network_errors',
    'Get only failed/errored network requests for the tab. Useful for debugging resource loading issues.',
    {
      clear: z.boolean().optional().default(false).describe('Clear network logs after retrieving'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ clear, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_network_errors',
        params: { clear },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'stress_test_refresh',
    'Refresh page N times with cache bypass, running an assertion after each refresh. Returns pass/fail per iteration. Useful for catching intermittent font bugs, race conditions, and cache-dependent issues.',
    {
      iterations: z.number().optional().default(5).describe('Number of refresh cycles'),
      assertionScript: z.string().optional().describe('JavaScript expression to evaluate after each reload (optional)'),
      waitAfterReload: z.number().optional().default(2000).describe('Time to wait after reload before assertion (ms)'),
      bypassCache: z.boolean().optional().default(true).describe('Bypass browser cache on each reload (default: true)'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ iterations, assertionScript, waitAfterReload, bypassCache, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'stress_test_refresh',
        params: { iterations, assertionScript, waitAfterReload, bypassCache },
        tabId,
        apiKey,
        timeout: (waitAfterReload || 2000) * (iterations || 5) + 30000,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'assert_css_property',
    'Assert that a computed CSS property value matches expected for an element.',
    {
      selector: z.string().describe('CSS selector for the element'),
      property: z.string().describe('CSS property name (e.g., "color", "display")'),
      expected: z.string().describe('Expected property value'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ selector, property, expected, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'assert_css_property',
        params: { selector, property, expected },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'assert_network_request_made',
    'Assert that a network request matching a pattern was made. Useful for verifying analytics, API calls, or resource loading.',
    {
      urlPattern: z.string().optional().describe('URL substring to match'),
      method: z.string().optional().describe('HTTP method to match (GET, POST, etc.)'),
      minCount: z.number().optional().default(1).describe('Minimum number of matching requests expected'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ urlPattern, method, minCount, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'assert_network_request_made',
        params: { urlPattern, method, minCount },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'assert_page_load_time',
    'Assert that the page load time (navigation timing loadEventEnd) is within a threshold.',
    {
      threshold: z.number().optional().default(3000).describe('Maximum acceptable load time in ms'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ threshold, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'assert_page_load_time',
        params: { threshold },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'get_all_issues',
    'Unified diagnostic tool that returns console errors, network errors, and broken resources in a single call. Use this for a quick health check. For deeper inspection of a specific category, use get_console_logs, get_network_errors, or audit_broken_resources individually. Note: resource inspection requires the CDP debugger to be attached. If Chrome DevTools is open on the tab, resource inspection may be skipped but console/network data will still be returned.',
    {
      includeConsole: z.boolean().optional().default(true).describe('Include console errors and warnings'),
      includeNetwork: z.boolean().optional().default(true).describe('Include failed network requests'),
      includeResources: z.boolean().optional().default(true).describe('Include broken images, stylesheets, and fonts'),
      clearAfter: z.boolean().optional().default(false).describe('Clear logs after retrieval'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ includeConsole, includeNetwork, includeResources, clearAfter, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'get_all_issues',
        params: { includeConsole, includeNetwork, includeResources, clearAfter },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  // ---------------------------------------------------------------------------
  // Advanced QA tools for detecting common SPA / UI bugs
  // ---------------------------------------------------------------------------

  server.tool(
    'test_multi_tab_sync',
    'Verify that localStorage, sessionStorage, or cookies written in one tab are reflected in a second tab opened to the same URL. Useful for detecting state-synchronization bugs in SPAs.',
    {
      storageType: z.enum(['localStorage', 'sessionStorage', 'cookies']).optional().default('localStorage').describe('Which storage mechanism to test'),
      keyToSet: z.string().optional().default('_browserGenieTestKey').describe('The key name to write and read back'),
      valueToSet: z.string().optional().default('sync-test-value').describe('The value to write'),
      waitMs: z.number().optional().default(2000).describe('How long to wait for the second tab to load before testing sync'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ storageType, keyToSet, valueToSet, waitMs, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'test_multi_tab_sync',
        params: { storageType, keyToSet, valueToSet, waitMs },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT + (waitMs || 2000),
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'test_drag_reorder',
    'Determine whether a list, grid, or table container supports drag-and-drop reordering by checking for drag handles, grab cursors, draggable attributes, or sortable event listeners. Works on any website with sortable lists, kanban boards, image galleries, or reorderable tables.',
    {
      containerSelector: z.string().optional().describe('CSS selector for the list container (e.g., "ul.todo-list"). If omitted, the tool auto-detects likely sortable containers.'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ containerSelector, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'test_drag_reorder',
        params: { containerSelector },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'test_long_text_overflow',
    'Type a very long string into any input, textarea, or contenteditable element and inspect the rendered page for clipping, horizontal overflow, and mid-word truncation. Works on any website with form fields, comment boxes, search bars, or editable content areas.',
    {
      inputSelector: z.string().describe('CSS selector for the input, textarea, or contenteditable element to fill'),
      text: z.string().optional().describe('Custom long text to type. If omitted, a default multi-word string is used.'),
      submit: z.boolean().optional().default(true).describe('Press Enter after typing to submit the form'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ inputSelector, text, submit, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'test_long_text_overflow',
        params: { inputSelector, text, submit },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'test_glyph_failure_race',
    'Refresh the page multiple times and inspect all rendered text (including icon fonts, symbols, and emoji) for replacement / tofu characters (e.g., □) that indicate font-loading race conditions or missing glyphs. Use this to detect intermittent font corruption on any website.',
    {
      iterations: z.number().optional().default(5).describe('Number of refresh cycles'),
      waitAfterReload: z.number().optional().default(1500).describe('Milliseconds to wait after each reload before inspecting text'),
      selectors: z.array(z.string()).optional().describe('Additional CSS selectors to scan beyond the default set (which includes icon libraries, spans, and buttons).'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ iterations, waitAfterReload, selectors, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'test_glyph_failure_race',
        params: { iterations, waitAfterReload, selectors },
        tabId,
        apiKey,
        timeout: (waitAfterReload || 1500) * (iterations || 5) + 30000,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );

  server.tool(
    'test_inline_edit_empty',
    'Double-click an inline-editable element (e.g. a list item label, a table cell, or any contenteditable), clear its text completely, submit the edit, and check whether the element is removed or saved as an empty item. Use this to detect the common UX bug where editing an item to empty does NOT delete it, leaving a blank entry.',
    {
      elementSelector: z.string().describe('CSS selector for the element to double-click (e.g., "li:first-child label", "td:first-child")'),
      useEnterToSubmit: z.boolean().optional().default(true).describe('Press Enter to submit the edit; if false, blur is used instead'),
      tabId: z.number().optional().describe('Target tab ID (defaults to currently active tab)'),
      apiKey: z.string().optional().describe('API key for authentication if enabled'),
    },
    async ({ elementSelector, useEnterToSubmit, tabId, apiKey }) => {
      const result = await bridge.sendCommand({
        command: 'test_inline_edit_empty',
        params: { elementSelector, useEnterToSubmit },
        tabId,
        apiKey,
        timeout: LONG_TIMEOUT,
      });
      if (!result.success) {
        return { content: [{ type: 'text', text: `Error: ${result.error?.message}` }], isError: true };
      }
      return { content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }] };
    }
  );
}
