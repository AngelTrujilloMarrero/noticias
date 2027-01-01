import http2 from 'node:http2';
import vm from 'node:vm';
import { EVENTS_SECTION } from '../../src/config/sections.js';

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const REQUEST_TIMEOUT_MS = 12_000;
const MAX_CHALLENGE_ATTEMPTS = 2;

/** Guarda las cookies de una respuesta `Set-Cookie` para reenviarlas después. */
export function storeCookies(jar, setCookie) {
  const values = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  for (const value of values) {
    const pair = String(value).split(';')[0];
    const separator = pair.indexOf('=');
    if (separator <= 0) continue;
    const name = pair.slice(0, separator).trim();
    const cookieValue = pair.slice(separator + 1).trim();
    if (name) jar.set(name, cookieValue);
  }
}

function cookieHeader(jar) {
  return Array.from(jar, ([name, value]) => `${name}=${value}`).join('; ');
}

/** Petición GET por HTTP/2: el origen cierra las conexiones HTTP/1.1 automatizadas. */
function httpGet(url, { jar, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const session = http2.connect(target.origin);
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      session.close();
      if (error) reject(error);
      else resolve(value);
    };
    const timer = setTimeout(
      () => finish(new Error('Tiempo de espera agotado al pedir la agenda')),
      REQUEST_TIMEOUT_MS,
    );

    session.on('error', (error) => finish(error));
    const cookie = jar ? cookieHeader(jar) : '';
    const requestHeaders = {
      ':method': 'GET',
      ':path': `${target.pathname}${target.search}`,
      'user-agent': USER_AGENT,
      'accept-language': 'es-ES,es;q=0.9,en;q=0.8',
      ...headers,
    };
    if (cookie) requestHeaders.cookie = cookie;

    const request = session.request(requestHeaders);
    const chunks = [];
    let statusCode = 0;
    let responseHeaders = {};

    request.on('response', (received) => {
      statusCode = received[':status'] || 0;
      responseHeaders = received;
    });
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      if (jar) storeCookies(jar, responseHeaders['set-cookie']);
      finish(null, {
        statusCode,
        headers: responseHeaders,
        text: Buffer.concat(chunks).toString('utf8'),
      });
    });
    request.on('error', (error) => finish(error));
    request.end();
  });
}

async function requestFollowing(url, options, redirects = 3) {
  let current = url;
  for (let step = 0; step <= redirects; step += 1) {
    const response = await httpGet(current, options);
    const location = response.headers.location;
    const isRedirect = response.statusCode >= 300 && response.statusCode < 400;
    if (!isRedirect || !location || step === redirects) return response;
    current = new URL(location, current).href;
  }
  return null;
}

function createFakeDocument(onSubmit) {
  const createNode = (tag) => ({
    tagName: String(tag).toUpperCase(),
    children: [],
    style: '',
    appendChild(child) {
      this.children.push(child);
      return child;
    },
  });
  const root = createNode('div');
  root.id = 'dgg6faofch8g';

  return {
    createElement(tag) {
      const node = createNode(tag);
      if (String(tag).toLowerCase() === 'form') {
        node.submit = () => {
          const fields = {};
          const collect = (element) => {
            if (String(element.tagName).toLowerCase() === 'input') {
              const name = element.name || element.id;
              if (name) fields[name] = element.value ?? '';
            }
            for (const child of element.children) collect(child);
          };
          collect(node);
          onSubmit({
            action: node.action || node.getAttribute?.('action') || '',
            method: node.method || 'GET',
            fields,
          });
        };
      }
      return node;
    },
    getElementById(id) {
      return id === root.id ? root : null;
    },
    addEventListener(name, callback) {
      if (name === 'DOMContentLoaded') callback();
    },
  };
}

/**
 * Ejecuta el reto JavaScript de Imunify360 en un DOM mínimo y devuelve el
 * formulario que el navegador enviaría para obtener la cookie de acceso.
 */
export function solveChallenge(html) {
  const scripts = [...String(html || '').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])
    .filter((code) => code.trim());
  const code = scripts[scripts.length - 1];
  if (!code) throw new Error('La respuesta bloqueada no contiene el reto');

  let submission = null;
  const document = createFakeDocument((value) => {
    submission = value;
  });
  const PluginArray = function PluginArray() {};
  const Plugin = function Plugin() {};
  const MimeTypeArray = function MimeTypeArray() {};
  const MimeType = function MimeType() {};
  const navigator = {
    userAgent: USER_AGENT,
    appVersion: USER_AGENT,
    language: 'es-ES',
    languages: ['es-ES', 'es'],
    plugins: Object.create(PluginArray.prototype),
    mimeTypes: Object.create(MimeTypeArray.prototype),
  };
  const sandbox = {
    console,
    URLSearchParams,
    navigator,
    PluginArray,
    Plugin,
    MimeTypeArray,
    MimeType,
    document,
    outerWidth: 1280,
    outerHeight: 800,
    addEventListener() {},
    setTimeout(callback) {
      callback();
    },
    XMLHttpRequest: class {
      open() {}
      send() {}
    },
    location: { reload() {} },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;

  try {
    vm.runInNewContext(code, sandbox, { timeout: 1000 });
  } catch (error) {
    if (!submission?.action) {
      throw new Error(`No se pudo completar el reto de acceso: ${error?.message || error}`, {
        cause: error,
      });
    }
  }
  if (!submission?.action) throw new Error('No se pudo completar el reto de acceso');
  return submission;
}

function parseEventsText(text) {
  try {
    const data = JSON.parse(text);
    return data && Array.isArray(data.events) ? data : null;
  } catch {
    return null;
  }
}

async function resolveChallenge(response, jar, request) {
  const submission = solveChallenge(response.text);
  const actionUrl = new URL(submission.action, EVENTS_SECTION.sourceUrl).href;
  const params = new URLSearchParams(submission.fields).toString();
  const separator = actionUrl.includes('?') ? '&' : '?';

  await request(
    `${actionUrl}${separator}${params}`,
    {
      jar,
      headers: {
        accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        referer: EVENTS_SECTION.sourceUrl,
      },
    },
    3,
  );
}

/** Descarga la agenda resolviendo el reto de acceso del origen si es necesario. */
export async function fetchEventsAgenda({
  request = requestFollowing,
  sourceUrl = EVENTS_SECTION.sourceUrl,
} = {}) {
  const jar = new Map();
  const headers = { accept: 'application/json, text/plain, */*' };
  let response = await request(sourceUrl, { jar, headers });

  for (let attempt = 0; attempt < MAX_CHALLENGE_ATTEMPTS; attempt += 1) {
    if (parseEventsText(response.text)) return response.text;
    await resolveChallenge(response, jar, request);
    response = await request(sourceUrl, { jar, headers });
  }

  return response.text;
}

export const __testing = { REQUEST_TIMEOUT_MS, MAX_CHALLENGE_ATTEMPTS };
