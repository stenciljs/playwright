import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getStencilCommand, resolveStencilBin } from '../resolve-stencil-bin';

const writePackage = (root: string, name: string, bin: unknown, binFile?: string) => {
  const pkgDir = join(root, 'node_modules', name);
  mkdirSync(pkgDir, { recursive: true });
  writeFileSync(join(pkgDir, 'package.json'), JSON.stringify({ name, bin }));
  if (binFile) {
    mkdirSync(join(pkgDir, 'bin'), { recursive: true });
    writeFileSync(join(pkgDir, binFile), '');
  }
  return pkgDir;
};

describe('resolveStencilBin', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'stencil-playwright-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('resolves the bin from @stencil/core', () => {
    const pkgDir = writePackage(root, '@stencil/core', { stencil: './bin/stencil.mjs' }, 'bin/stencil.mjs');
    expect(resolveStencilBin(root)).toBe(join(pkgDir, 'bin/stencil.mjs'));
  });

  it('supports a string `bin` field', () => {
    const pkgDir = writePackage(root, '@stencil/core', './bin/stencil', 'bin/stencil');
    expect(resolveStencilBin(root)).toBe(join(pkgDir, 'bin/stencil'));
  });

  it('prefers @stencil/cli over @stencil/core at the same level', () => {
    writePackage(root, '@stencil/core', { stencil: './bin/stencil.mjs' }, 'bin/stencil.mjs');
    const cliDir = writePackage(root, '@stencil/cli', { stencil: './bin/stencil.mjs' }, 'bin/stencil.mjs');
    expect(resolveStencilBin(root)).toBe(join(cliDir, 'bin/stencil.mjs'));
  });

  it('walks up to a parent node_modules', () => {
    const pkgDir = writePackage(root, '@stencil/core', { stencil: './bin/stencil.mjs' }, 'bin/stencil.mjs');
    const nested = join(root, 'packages', 'app');
    mkdirSync(nested, { recursive: true });
    expect(resolveStencilBin(nested)).toBe(join(pkgDir, 'bin/stencil.mjs'));
  });

  it('skips a package whose bin file is missing', () => {
    writePackage(root, '@stencil/core', { stencil: './bin/stencil.mjs' });
    expect(resolveStencilBin(root)).toBeUndefined();
  });

  it('skips an unreadable package.json', () => {
    const pkgDir = join(root, 'node_modules', '@stencil/core');
    mkdirSync(pkgDir, { recursive: true });
    writeFileSync(join(pkgDir, 'package.json'), '{ not json');
    expect(resolveStencilBin(root)).toBeUndefined();
  });
});

describe('getStencilCommand', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'stencil-playwright-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('runs the resolved bin with the current node binary', () => {
    const pkgDir = writePackage(root, '@stencil/core', { stencil: './bin/stencil.mjs' }, 'bin/stencil.mjs');
    expect(getStencilCommand('build --dev', root)).toBe(
      `"${process.execPath}" "${join(pkgDir, 'bin/stencil.mjs')}" build --dev`,
    );
  });

  it('falls back to npx when the bin cannot be resolved', () => {
    expect(getStencilCommand('build --dev', root)).toBe('npx stencil build --dev');
  });
});
