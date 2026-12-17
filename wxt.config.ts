import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type UserManifest } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: (env) => ({
    // Display name only; the npm package name stays lowercase ("dogear").
    name: 'Dogear',
    host_permissions: ['https://go.dev/*', 'https://doc.rust-lang.org/*'],
    permissions: ['storage', 'scripting'],
    // Lets permissions.request() ask for a narrow origin subset at runtime
    // (custom books added via the options page) without granting <all_urls>
    // up front. MV3 (Chrome) uses optional_host_permissions for this; MV2
    // (both Firefox builds here) has no such split and takes a host pattern
    // directly under optional_permissions instead. These two keys are NOT
    // interchangeable within the same build: Chrome's MV3 validator rejects
    // a host pattern under optional_permissions as an "unknown permission"
    // (confirmed live, 2026-12-17) — so only one of the two is ever included,
    // chosen per build via env.manifestVersion, rather than declaring both
    // unconditionally and relying on WXT to strip the wrong one.
    ...(env.manifestVersion === 3
      ? { optional_host_permissions: ['*://*/*'] }
      : { optional_permissions: ['*://*/*'] as unknown as NonNullable<UserManifest['optional_permissions']> }),
    commands: {
      'open-last-read': {
        suggested_key: { default: 'Alt+Shift+R' },
        description: 'Open the last-read book',
      },
    },
    // Firefox-only; Chrome ignores this key.
    browser_specific_settings: {
      gecko: {
        id: 'bookmark-reader@dogear.local',
        strict_min_version: '115.0',
        // Required for new AMO submissions since Nov 2025. Dogear sends
        // nothing anywhere — everything stays in the browser's own
        // storage.sync/local — so this is an explicit "none", not an
        // omission.
        data_collection_permissions: { required: ['none'] },
      },
      gecko_android: {},
    },
  }),
});
