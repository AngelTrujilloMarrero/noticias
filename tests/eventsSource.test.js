import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  fetchEventsAgenda,
  solveChallenge,
  storeCookies,
} from '../server/lib/eventsSource.js';

const challengeHtml = `
<!doctype html>
<html>
  <body>
    <div id="dgg6faofch8g"></div>
    <script>
      document.addEventListener('DOMContentLoaded', function () {
        setTimeout(function () {
          var root = document.getElementById('dgg6faofch8g');
          var form = document.createElement('form');
          form.method = 'GET';
          form.action = '/reto';
          var input = document.createElement('input');
          input.name = 'wsidchk';
          input.value = '12345';
          input.type = 'hidden';
          form.appendChild(input);
          root.appendChild(form);
          form.submit();
        }, 1000);
      }, false);
    </script>
  </body>
</html>
`;

describe('descarga de la agenda de verbenas', () => {
  it('acumula las cookies del reto y las reenvía', () => {
    const jar = new Map([['previa', '1']]);
    storeCookies(jar, ['wsid=abc; Path=/; HttpOnly', 'otra=x=y; Secure']);
    assert.deepEqual(Object.fromEntries(jar), {
      previa: '1',
      wsid: 'abc',
      otra: 'x=y',
    });
    storeCookies(jar, 'wsid=nueva; Path=/');
    assert.equal(jar.get('wsid'), 'nueva');
  });

  it('resuelve el reto de acceso y devuelve el formulario esperado', () => {
    assert.deepEqual(solveChallenge(challengeHtml), {
      action: '/reto',
      method: 'GET',
      fields: { wsidchk: '12345' },
    });
    assert.throws(() => solveChallenge('<html>sin reto</html>'), /no contiene el reto/);
    assert.throws(
      () =>
        solveChallenge(
          '<script>document.addEventListener("DOMContentLoaded", function () {}, false);</script>',
        ),
      /no se pudo completar el reto/i,
    );
  });

  it('descarga la agenda tras superar el reto del origen', async () => {
    const calls = [];
    const request = async (url, options) => {
      calls.push({ url, headers: options.headers, jar: new Map(options.jar) });
      if (url.includes('/reto?')) {
        options.jar.set('wsid', 'sesion');
        return { statusCode: 200, headers: {}, text: 'ok' };
      }
      if (options.jar.get('wsid') === 'sesion') {
        return { statusCode: 200, headers: {}, text: '{"events":[]}' };
      }
      return { statusCode: 200, headers: {}, text: challengeHtml };
    };

    const text = await fetchEventsAgenda({ request });
    assert.equal(text, '{"events":[]}');
    assert.equal(calls.length, 3);
    assert.match(calls[1].url, /\/reto\?wsidchk=12345$/);
    assert.equal(calls[1].headers.referer, 'https://lavozdecanarias.com/verbena/eventos.php');
    assert.equal(calls[2].jar.get('wsid'), 'sesion');
  });
});
