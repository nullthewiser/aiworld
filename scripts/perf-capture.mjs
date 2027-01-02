// Everything a browser can tell about one run, beside its numbers. Works on any Chromium: this machine, the
// desktop app or a phone over remote debugging. Headers, bodies and address queries are left out, so no sign-in travels.
import { writeFileSync } from 'node:fs';

const bare = (address) => address.split(/[?#]/)[0];

export async function capture(context, page, name) {
  const listening = [];
  const on = (event, handler) => { page.on(event, handler); listening.push([event, handler]); };
  const lines = [];
  const network = [];
  on('console', (message) => lines.push(`${message.type()} ${message.text()}`));
  on('pageerror', (error) => lines.push(`pageerror ${error.stack ?? error.message}`));
  on('requestfailed', (request) => lines.push(`requestfailed ${bare(request.url())} ${request.failure()?.errorText ?? ''}`));
  on('requestfinished', async (request) => {
    const answer = await request.response();
    const sizes = await request.sizes();
    const timing = request.timing();
    network.push({ startedDateTime: new Date(timing.startTime).toISOString(), time: Math.max(0, timing.responseEnd), request: { method: request.method(), url: bare(request.url()) }, response: { status: answer?.status() ?? 0, bodySize: sizes.responseBodySize }, timings: timing });
  });
  const devtools = await context.newCDPSession(page);
  await devtools.send('Profiler.enable');
  await devtools.send('Profiler.start');
  await context.tracing.start({ screenshots: true, snapshots: false });
  const save = async () => {
    // The same window is used for the next run.
    listening.forEach(([event, handler]) => { page.off(event, handler); });
    await page.screenshot({ path: `${name}.png`, fullPage: true });
    const { profile } = await devtools.send('Profiler.stop');
    writeFileSync(`${name}.cpuprofile`, JSON.stringify(profile));
    await context.tracing.stop({ path: `${name}.trace.zip` });
    writeFileSync(`${name}.console.log`, lines.join('\n') + '\n');
    // The HAR 1.2 shape, so any HAR viewer opens it.
    writeFileSync(`${name}.har`, JSON.stringify({ log: { version: '1.2', creator: { name: 'aiworld-perf', version: '1' }, entries: network } }, null, 2));
  };
  return { save };
}
