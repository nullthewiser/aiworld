// A tiny OpenAI-compatible server for tests: no model, no cost.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

export function fakeLlm({ status = 200, reply = 'swim', counted = true, message = 'no credit' } = {}) {
  const seen = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      seen.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(body || '{}') });
      res.writeHead(status, { 'content-type': 'application/json' });
      if (req.method === 'GET' && req.url?.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: 'fake' }] }));
      res.end(JSON.stringify(status === 200
        ? { id: 'x', object: 'chat.completion', created: 0, model: 'fake', choices: [{ index: 0, message: { role: 'assistant', content: reply }, finish_reason: 'stop' }], ...(counted ? { usage: { prompt_tokens: 1000, completion_tokens: 1000, total_tokens: 2000 } } : {}) }
        : { error: { message } }));
    });
  });
  return { server, seen, listen: (port = 0) => new Promise((ok) => server.listen(port, () => ok(`http://localhost:${server.address().port}/v1`))) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log(await fakeLlm({ reply: process.env.REPLY }).listen(Number(process.env.PORT ?? 11500)));
