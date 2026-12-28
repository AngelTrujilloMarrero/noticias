import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isEventsRequest,
  parseEventsPayload,
  proxyEvents,
} from '../server/lib/eventsProxy.js';

function createResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    end(chunk) {
      this.body = String(chunk || '');
    },
  };
}

describe('proxy de la agenda de verbenas', () => {
  it('reconoce la ruta /eventos y valida el JSON', () => {
    assert.equal(isEventsRequest('/eventos'), true);
    assert.equal(isEventsRequest('/eventos/otro'), false);
    assert.deepEqual(parseEventsPayload('{"events":[]}'), { events: [] });
    assert.throws(() => parseEventsPayload('<html>reto</html>'), /no es JSON/);
    assert.throws(() => parseEventsPayload('{"otra":1}'), /no contiene la agenda/);
  });

  it('devuelve la agenda en JSON o un 502 si el origen falla', async () => {
    const ok = createResponse();
    await proxyEvents({}, ok, {
      download: async () => JSON.stringify({ events: [{ id: 'uno' }] }),
    });
    assert.equal(ok.statusCode, 200);
    assert.match(ok.headers['content-type'], /application\/json/);
    assert.deepEqual(JSON.parse(ok.body), { events: [{ id: 'uno' }] });

    const failed = createResponse();
    await proxyEvents({}, failed, {
      download: async () => '<html>bloqueado</html>',
    });
    assert.equal(failed.statusCode, 502);
    assert.match(failed.headers['content-type'], /application\/json/);
    assert.match(JSON.parse(failed.body).error, /no es JSON/);
  });
});
