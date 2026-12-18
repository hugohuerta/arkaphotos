// ARKAPHOTO · tests/origen.test.js · utilidades puras de api/ (sin red ni Supabase)
// Uso: node --test   (desde la raíz; descubre tests/*.test.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { pow2, alterna, conExt, hostPermitido, ESCALA, PREFERENCIA } from '../api/_origen.js';
import { dimensiones } from '../api/_dims.js';

test('pow2: potencia de 2 que cubre n, con tope 32', () => {
  assert.deepEqual([1, 2, 3, 5, 9, 16, 17, 32, 40].map(pow2), [1, 2, 4, 8, 16, 16, 32, 32, 32]);
});

test('escala de sondeo y preferencia de extensión', () => {
  assert.deepEqual(ESCALA, [32, 16, 8, 4, 2]);
  assert.deepEqual(PREFERENCIA, ['png', 'jpg']);
  assert.equal(alterna('png'), 'jpg');
  assert.equal(alterna('jpg'), 'png');
});

test('conExt: cambia solo la extensión final', () => {
  assert.equal(conExt('https://h/x/1-abc-3.jpg', 'png'), 'https://h/x/1-abc-3.png');
  assert.equal(conExt('https://h/x/1-abc-3.JPEG', 'png'), 'https://h/x/1-abc-3.png');
  assert.equal(conExt('https://h/x.jpg/1-abc-3.png', 'jpg'), 'https://h/x.jpg/1-abc-3.jpg');
});

test('hostPermitido: lista vacía = cualquiera; con lista, host exacto o subdominio', () => {
  const previo = process.env.ALLOWED_FETCH_HOSTS;
  try {
    delete process.env.ALLOWED_FETCH_HOSTS;
    assert.equal(hostPermitido('cualquiera.test'), true);
    process.env.ALLOWED_FETCH_HOSTS = 'origen.test, otro.test';
    assert.equal(hostPermitido('origen.test'), true);
    assert.equal(hostPermitido('sub.origen.test'), true);
    assert.equal(hostPermitido('noorigen.test'), false);
    assert.equal(hostPermitido('origen.test.malo.test'), false);
  } finally {
    if (previo === undefined) delete process.env.ALLOWED_FETCH_HOSTS; else process.env.ALLOWED_FETCH_HOSTS = previo;
  }
});

test('dimensiones: cabecera PNG, JPEG y archivo desconocido', () => {
  const png = Buffer.alloc(24); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
  png.writeUInt32BE(1024, 16); png.writeUInt32BE(768, 20);
  assert.deepEqual(dimensiones(png), { ancho: 1024, alto: 768 });
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0x58, 0x03, 0x20, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]);
  assert.deepEqual(dimensiones(jpg), { alto: 600, ancho: 800 });
  assert.deepEqual(dimensiones(Buffer.from('no es una imagen')), { ancho: null, alto: null });
});
