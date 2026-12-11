import { existsSync, readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';

const STENCIL_PACKAGES = ['@stencil/cli', '@stencil/core'];

/**
 * For internal use only.
 *
 * Finds the `stencil` CLI entry point by walking up `node_modules` from `fromDir`, as `npx` would.
 * Within one directory level, `@stencil/cli` is preferred over `@stencil/core`.
 *
 * `package.json` is read from disk because `@stencil/core` doesn't expose it via `exports`.
 *
 * @param fromDir Directory to start searching from.
 * @returns Absolute path to the CLI entry point, or `undefined` if not found (e.g. Yarn PnP).
 */
export const resolveStencilBin = (fromDir: string): string | undefined => {
  let dir = resolve(fromDir);
  while (true) {
    for (const pkgName of STENCIL_PACKAGES) {
      const pkgDir = join(dir, 'node_modules', pkgName);
      const pkgJsonPath = join(pkgDir, 'package.json');
      if (!existsSync(pkgJsonPath)) continue;
      try {
        const { bin } = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
        const binPath = typeof bin === 'string' ? bin : bin?.stencil;
        if (binPath) {
          const fullPath = join(pkgDir, binPath);
          if (existsSync(fullPath)) return fullPath;
        }
      } catch {
        // Unreadable package.json - keep looking
      }
    }
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
};

/**
 * For internal use only.
 *
 * Builds a shell command that runs the `stencil` CLI. Runs the resolved entry point with the current
 * Node binary rather than `npx`: on Windows, `npx` goes through `.cmd` shims whose `%~dp0` can
 * resolve to the working directory (a cmd.exe quirk), producing paths like `<project>\..\@stencil\core\bin\stencil.mjs`.
 *
 * @param args Arguments to pass to the `stencil` CLI.
 * @param fromDir Directory to start searching for the CLI from.
 * @returns The shell command.
 */
export const getStencilCommand = (args: string, fromDir: string): string => {
  const binPath = resolveStencilBin(fromDir);
  if (!binPath) return `npx stencil ${args}`;
  return `"${process.execPath}" "${binPath}" ${args}`;
};
