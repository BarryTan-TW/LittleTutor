import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const source = html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
// Same realm as the tests, so deepEqual can compare prototypes.
vm.runInThisContext(source, { filename: 'index.html#core' });

export default globalThis.LittleTutorCore;
