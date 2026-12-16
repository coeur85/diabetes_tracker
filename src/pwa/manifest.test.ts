import { manifest } from './manifest';

describe('web app manifest', () => {
  it('is an installable standalone app', () => {
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.id).toBe('/');
    expect(manifest.name).toBe('Diabetes Tracker');
  });

  it('has a 512 any icon and a 512 maskable icon', () => {
    const icons = manifest.icons ?? [];
    expect(icons.some((i) => i.sizes === '512x512' && i.purpose === 'any')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
    expect(icons.some((i) => i.sizes === '192x192')).toBe(true);
  });
});
