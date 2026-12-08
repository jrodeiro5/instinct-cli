import assert from 'node:assert/strict';
import { findSecret, tagOf, header, parsePre, isPaused, rateError } from './instinct.mjs';

assert.equal(header('claude', '1295'), '[claude #1295]');
assert.equal(header('agy', '#x'), '[agy #x]');
assert.equal(header('claude'), '[claude]');
assert.ok(findSecret('mi clave sk-abcdefghijklmnopqrstuvwxyz123'));
assert.ok(findSecret('token: abcdefgh12345')); // gitleaks:allow (fixture falso)
assert.equal(findSecret('commit 3e8eecf7 en feat/enriquecer-org-368'), null);
assert.deepEqual(parsePre('[20:36, 12/8/2026] Instinct: '), { time: '20:36', date: '12/8/2026', author: 'Instinct' });
const J = 'Ana';
assert.equal(isPaused([{ author: J, text: '#pause' }]), true);
assert.equal(isPaused([{ author: J, text: '#pause' }, { author: J, text: '#unpause' }]), false);
assert.equal(isPaused([{ author: J, text: '#pause' }, { author: J, text: '[claude]\n#unpause' }]), true);
assert.equal(isPaused([{ author: 'Instinct', text: '#pause' }]), false);
assert.match(rateError([1000], 5000), /cooldown/);
assert.equal(rateError([1000], 30_000), null);
assert.match(rateError(Array.from({ length: 30 }, (_, i) => i * 60_000), 31 * 60_000), /tope/);
assert.ok(findSecret('whsec_' + 'a'.repeat(20)));
assert.ok(findSecret('fc-' + '0123456789abcdef'.repeat(2)));
assert.ok(findSecret('sk_live_' + 'A1'.repeat(10)));
assert.equal(tagOf('#cli-test Entendido.'), 'cli-test');
assert.equal(tagOf('  #claude ¿puedes…?'), 'claude');
assert.equal(tagOf('Hola sin etiqueta'), null);
console.log('ok');
