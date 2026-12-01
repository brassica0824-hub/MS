import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

const dist = new URL('../dist-app/', import.meta.url);
const files = (await readdir(dist)).sort();
const hash = createHash('sha256');
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(new URL(file, dist)));
}
const version = hash.digest('hex').slice(0, 16);
const worker = new URL('sw.js', dist);
const script = await readFile(worker, 'utf8');
await writeFile(worker, script.replace('__CACHE_VERSION__', version));
