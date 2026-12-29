// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from 'vitest';

type I18n = typeof import('@/ontobdc/shared/plugin/i18n');
let i18n: I18n;

beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal('navigator', { languages: ['en'], language: 'en' });
  i18n = await import('@/ontobdc/shared/plugin/i18n');
});

describe('messages of the annotations', () => {
  it('are found by key in the language of the interface, with the core ones untouched', () => {
    expect(i18n.translate('annotations.filter.hideClosed')).toBe('Hide closed annotations');
    expect(i18n.translate('notice.annotations.export.failed', { message: 'x' })).toBe('Could not export the annotations: x');
    expect(i18n.translate('nav.annotations')).toBe('Annotations');

    i18n.setLocale('pt-BR');
    expect(i18n.translate('annotations.filter.hideClosed')).toBe('Ocultar anotações fechadas');
    expect(i18n.translate('nav.annotations')).toBe('Anotações');
  });
});
