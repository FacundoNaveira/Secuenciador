import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { parseClientEnv } from '@/lib/env';
import {
  isSoftwareWebGLRenderer,
  isWebGLAvailable,
} from '@/utils/webglSupport';
import { App } from '@/App';

describe('parseClientEnv', () => {
  it('applies default values when env vars are omitted', () => {
    const parsed = parseClientEnv({});
    expect(parsed.VITE_APP_TITLE).toBe(
      'Club Fortín Barracas — Simulador 3D & Secuenciador'
    );
    expect(parsed.VITE_ENABLE_BLOOM).toBe(true);
  });

  it('parses VITE_ENABLE_BLOOM="false" as boolean false', () => {
    const parsed = parseClientEnv({
      VITE_APP_TITLE: 'Mi Simulador',
      VITE_ENABLE_BLOOM: 'false',
    });
    expect(parsed.VITE_APP_TITLE).toBe('Mi Simulador');
    expect(parsed.VITE_ENABLE_BLOOM).toBe(false);
  });

  it('throws on invalid VITE_ENABLE_BLOOM value', () => {
    expect(() =>
      parseClientEnv({
        VITE_ENABLE_BLOOM: 'yes',
      })
    ).toThrow(/Invalid client environment variables/i);

    expect(() =>
      parseClientEnv({
        VITE_ENABLE_BLOOM: '1',
      })
    ).toThrow(/Invalid client environment variables/i);
  });

  it('throws when VITE_APP_TITLE is empty or whitespace only', () => {
    expect(() =>
      parseClientEnv({
        VITE_APP_TITLE: '',
      })
    ).toThrow(/Invalid client environment variables/i);

    expect(() =>
      parseClientEnv({
        VITE_APP_TITLE: '   ',
      })
    ).toThrow(/Invalid client environment variables/i);
  });
});

describe('isWebGLAvailable', () => {
  it('returns false cleanly in jsdom without throwing', () => {
    expect(isWebGLAvailable()).toBe(false);
    expect(isSoftwareWebGLRenderer()).toBe(false);
  });
});

describe('App shell', () => {
  it('renders app-root, app-header with env title, and simulator-viewport', () => {
    render(createElement(App));
    expect(screen.getByTestId('app-root')).toBeInTheDocument();
    expect(screen.getByTestId('app-header')).toHaveTextContent(
      'Club Fortín Barracas — Simulador 3D & Secuenciador'
    );
    expect(screen.getByTestId('simulator-viewport')).toBeInTheDocument();
  });
});
