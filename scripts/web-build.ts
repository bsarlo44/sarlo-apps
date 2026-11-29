import type { Plugin } from 'vite';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
export function webBuild(mode: string): Plugin {
  const native = mode === 'native';
  let directory = '';
  return {
    name: 'steward-offline-shell',
    apply: 'build',
    configResolved(config) {
      directory = config.build.outDir;
    },
    transformIndexHtml(html) {
      return native ? html.replace(/\s*<(?:link|meta)[^>]*data-web-only[^>]*>/g, '') : html;
    },
    async closeBundle() {
      if (native) return;
      if (mode !== 'full') {
        await writeFile(
          join(directory, 'sw.js'),
          await readFile(new URL('./retire-worker.js', import.meta.url), 'utf8'),
        );
        return;
      }
      const files: string[] = [];
      const walk = async (folder: string) => {
        for (const item of await readdir(folder, { withFileTypes: true })) {
          const full = join(folder, item.name);
          if (item.isDirectory()) await walk(full);
          else files.push(relative(directory, full).replaceAll('\\', '/'));
        }
      };
      await walk(directory);
      const precache = files
        .filter((file) => !['sw.js', '_headers', '_redirects'].includes(file))
        .sort();
      const hash = createHash('sha256');
      for (const file of precache) {
        hash.update(file);
        hash.update(await readFile(join(directory, file)));
      }
      const version = hash.digest('hex').slice(0, 20);
      const template = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
      await writeFile(
        join(directory, 'sw.js'),
        template
          .replace('__STEWARD_VERSION__', JSON.stringify(version))
          .replace('__STEWARD_FILES__', JSON.stringify(precache)),
      );
    },
  };
}
