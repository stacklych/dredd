// Backend for the claims end-to-end scenarios (features/openapi-versions.feature).
// `node app.js <case>` answers GET /items correctly for `good`, or breaks it in
// exactly one way for every other case. The rest of the API always conforms.
const http = require('http');

const BAD = process.argv[2] || 'good';
const PORT = 3000;

const item = (overrides = {}) => ({
  id: 1,
  name: 'a',
  email: 'a@b.ch',
  created: '2026-01-01T00:00:00Z',
  note: null,
  tags: ['x'],
  ...overrides,
});

function listItems(send, res) {
  switch (BAD) {
    case 'status':
      return send(500, [item()]);
    case 'missing': {
      const broken = item();
      delete broken.name;
      return send(200, [broken]);
    }
    case 'type':
      return send(200, [item({ id: 'one' })]);
    case 'format':
      return send(200, [item({ email: 'not-an-email' })]);
    case 'datetime':
      return send(200, [item({ created: 'yesterday' })]);
    case 'null':
      return send(200, [item({ name: null })]);
    case 'array':
      return send(200, item());
    case 'ctype':
      return send(200, JSON.stringify([item()]), 'text/plain');
    case 'header':
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify([item()]));
    case 'allof':
      return send(200, [item({ tags: 'x' })]);
    default:
      return send(200, [item()]);
  }
}

http
  .createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      const send = (status, body, contentType = 'application/json') => {
        res.writeHead(status, { 'content-type': contentType, 'x-rate': '10' });
        res.end(typeof body === 'string' ? body : JSON.stringify(body));
      };
      const { pathname } = new URL(req.url, 'http://127.0.0.1');
      if (req.method === 'GET' && pathname === '/items') {
        return listItems(send, res);
      }
      if (req.method === 'POST' && pathname === '/items') {
        return send(201, item());
      }
      const match = pathname.match(/^\/items\/(\d+)$/);
      if (match && req.method === 'GET') {
        return send(200, item({ id: Number(match[1]) }));
      }
      if (match && req.method === 'DELETE') {
        res.writeHead(204);
        return res.end();
      }
      return send(404, { error: 'not found' });
    });
  })
  .listen(PORT, '127.0.0.1');
