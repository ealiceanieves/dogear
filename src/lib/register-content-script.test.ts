import { describe, expect, it } from 'vitest';

import { toRelativePath } from './register-content-script';

describe('toRelativePath', () => {
  it('leaves an already-relative Chrome-style path untouched', () => {
    expect(toRelativePath('content-scripts/content.js')).toBe('content-scripts/content.js');
  });

  it('strips the moz-extension:// origin Firefox resolves getManifest() paths to', () => {
    expect(toRelativePath('moz-extension://c4c81830-0bb1-49b7-9099-c3df4c922d92/content-scripts/content.js')).toBe(
      'content-scripts/content.js',
    );
  });

  it('strips a chrome-extension:// origin the same way', () => {
    expect(toRelativePath('chrome-extension://ahdeklhkpmlfgnelpedfklijmkmkfecg/content-scripts/content.js')).toBe(
      'content-scripts/content.js',
    );
  });
});
