/* Minimal Chrome driver over the DevTools Protocol, so the tests need no packages. */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function until(check, what, timeout = 5000) {
  const end = Date.now() + timeout;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) throw new Error(`Timed out: ${what}`);
    await wait(30);
  }
}

export async function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  const server = createServer((request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname;
    const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
    try {
      const body = readFileSync(file);
      response.writeHead(200, { 'Content-Type': types[extname(file)] || 'text/plain' }).end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  return {
    url: `http://localhost:${server.address().port}/`,
    stop: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }),
  };
}

export async function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'littletutor-chrome-'));
  const chrome = spawn(process.env.CHROME || 'google-chrome', [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--host-resolver-rules=MAP localhost 127.0.0.1', 'about:blank',
  ], { stdio: 'ignore' });
  const exited = new Promise((resolve) => { chrome.once('exit', resolve); });
  const address = await until(() => {
    try { return readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { return null; }
  }, 'Chrome to start', 15000);
  const socket = new WebSocket(`ws://127.0.0.1:${address[0]}${address[1]}`);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });

  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id) { listeners.get(message.sessionId)?.(message); return; }
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  };
  const send = (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
    nextId += 1;
    pending.set(nextId, { resolve, reject });
    socket.send(JSON.stringify({ id: nextId, method, params, sessionId }));
  });

  async function open({ url, width, height, init }) {
    const { browserContextId } = await send('Target.createBrowserContext');
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    const errors = [];
    const requests = [];
    let loads = 0;
    listeners.set(sessionId, ({ method, params }) => {
      if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
      if (method === 'Network.requestWillBeSent') requests.push(params.request.url);
      if (method === 'Page.loadEventFired') loads += 1;
      if (method === 'Page.javascriptDialogOpening') call('Page.handleJavaScriptDialog', { accept: true });
    });
    await Promise.all(['Page', 'Runtime', 'Network'].map((domain) => call(`${domain}.enable`)));
    const resize = (w, h) => call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await resize(width, height);
    if (init) await call('Page.addScriptToEvaluateOnNewDocument', { source: init });

    const evaluate = async (expression) => {
      const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
      return result.value;
    };
    const mouse = (type, x, y) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    // Finds a selector or an exact label in the topmost dialog, and requires that it is not covered.
    const locate = (target) => evaluate(`(() => {
      const scope = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
      const target = ${JSON.stringify(target)};
      const name = (e) => e.getAttribute('aria-label') || e.textContent.trim();
      const found = [...scope.querySelectorAll('button, label, summary, a')].find((e) => name(e) === target && e.getClientRects().length)
        || (/^[#.\\[a-z]/i.test(target) ? scope.querySelector(target) : null);
      if (!found || found.disabled) return null;
      found.scrollIntoView({ block: 'center' });
      const box = found.getBoundingClientRect();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      return found.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
    })()`);
    const load = async (action) => {
      const before = loads;
      await action();
      await until(() => loads > before, 'page load');
    };
    const page = {
      errors, requests, resize, eval: evaluate, mouse, call,
      until: (expression, timeout) => until(() => evaluate(expression), expression, timeout),
      text: () => evaluate(`([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).innerText`),
      sees: (text) => page.until(`([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).innerText.includes(${JSON.stringify(text)})`),
      async click(target) {
        const { x, y } = await until(() => locate(target), `clickable "${target}"`);
        await mouse('mousePressed', x, y);
        await mouse('mouseReleased', x, y);
      },
      async type(selector, text) {
        await page.click(selector);
        await evaluate('document.activeElement.select()');
        await call('Input.insertText', { text });
      },
      goto: (address) => load(() => call('Page.navigate', { url: address })),
      reload: () => load(() => call('Page.reload')),
      async screenshot(name) {
        const { data } = await call('Page.captureScreenshot', { format: 'png' });
        const file = join(tmpdir(), `littletutor-${name}.png`);
        writeFileSync(file, Buffer.from(data, 'base64'));
        return file;
      },
      close: () => send('Target.disposeBrowserContext', { browserContextId }),
    };
    await page.goto(url);
    return page;
  }

  return {
    open,
    fileUrl: pathToFileURL(join(root, 'index.html')).href,
    async close() {
      send('Browser.close').catch(() => {});
      await exited;
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}
