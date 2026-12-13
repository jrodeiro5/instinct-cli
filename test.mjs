import assert from 'node:assert/strict';
import { findSecret, isWhatsApp, tagOf, isIncoming, matchReply, collectBurst, filterByTag, sanitizeMediaId, mediaExtFromMime, pickMessageText, header, parsePre, isPaused, rateError } from './instinct.mjs';
import { createMcpServer } from './mcp.mjs';

assert.equal(header('claude', '1295'), '[claude #1295]');
assert.equal(header('agy', '#x'), '[agy #x]');
assert.equal(header('claude'), '[claude]');
assert.ok(findSecret('my key sk-abcdefghijklmnopqrstuvwxyz123'));
assert.ok(findSecret('token: abcdefgh12345')); // gitleaks:allow (fake fixture)
assert.equal(findSecret('commit 3e8eecf7 on feat/enrich-org-368'), null);
assert.deepEqual(parsePre('[20:36, 12/8/2026] Instinct: '), { time: '20:36', date: '12/8/2026', author: 'Instinct' });
const J = 'Ana';
assert.equal(isPaused([{ author: J, text: '#pause' }]), true);
assert.equal(isPaused([{ author: J, text: '#pause' }, { author: J, text: '#unpause' }]), false);
assert.equal(isPaused([{ author: J, text: '#pause' }, { author: J, text: '[claude]\n#unpause' }]), true);
assert.equal(isPaused([{ author: 'Instinct', text: '#pause' }]), false);
assert.match(rateError([1000], 5000), /cooldown/);
assert.equal(rateError([1000], 30_000), null);
assert.match(rateError(Array.from({ length: 30 }, (_, i) => i * 60_000), 31 * 60_000), /daily cap/);
assert.ok(findSecret('whsec_' + 'a'.repeat(20)));
assert.ok(findSecret('fc-' + '0123456789abcdef'.repeat(2)));
assert.ok(findSecret('sk_live_' + 'A1'.repeat(10)));
assert.equal(tagOf('#cli-test Got it.'), 'cli-test');
assert.equal(tagOf('  #claude can you…?'), 'claude');
assert.equal(tagOf('Hello without a tag'), null);
assert.equal(isWhatsApp('https://web.whatsapp.com/'), true);
assert.equal(isWhatsApp('https://web.whatsapp.com/send?phone=1'), true);
assert.equal(isWhatsApp('https://web.whatsapp.com.evil.example/'), false);
assert.equal(isWhatsApp('https://web.whatsapp.com@evil.example/'), false);
assert.equal(isWhatsApp('about:blank'), false);
// #4: outgoing / echoed agent headers never match as incoming replies
assert.equal(isIncoming({ dir: 'in', author: 'Instinct', text: '#676\nHere is the list' }), true);
assert.equal(isIncoming({ dir: 'out', author: 'Instinct', text: '#676\nEcho' }), false);
assert.equal(isIncoming({ dir: 'in', author: 'Instinct', text: '[agy #676]\nEchoed prompt' }), false);
assert.equal(matchReply({ dir: 'in', author: 'Instinct', text: '[agy #676]\nEchoed prompt' }, '#676'), false);
assert.equal(matchReply({ dir: 'in', author: 'Instinct', text: '#676\nAnswer' }, '#676'), true);
assert.equal(matchReply({ dir: 'in', author: 'Instinct', text: '#1212\nOther thread' }, '#676'), false);
const burst = collectBurst([
  { id: '1', dir: 'in', author: 'Instinct', text: '#676\nPart 1' },
  { id: '2', dir: 'in', author: 'Instinct', text: 'Part 2 without tag' },
  { id: '3', dir: 'in', author: 'Instinct', text: '#1212\nOther thread' },
  { id: '4', dir: 'out', author: 'Instinct', text: '#676\nOutgoing' },
], new Set(), '#676');
assert.deepEqual(burst.map((m) => m.id), ['1', '2']);
// Quoted replies: ignore quoted preview span and return the reply body
assert.equal(pickMessageText([{ quoted: true, text: '[agy #42]\nPrompt' }, { quoted: false, text: '#42\nAnswer' }]), '#42\nAnswer');
assert.equal(pickMessageText([{ quoted: false, text: '[agy #42]\nPrompt' }, { quoted: false, text: '#42\nReply body' }]), '#42\nReply body');
assert.equal(pickMessageText([], 'fallback text'), 'fallback text');
// Tag filtering for instinct read --tag
assert.deepEqual(
  filterByTag([
    { id: '1', text: '[agy #42]\nQuestion' },
    { id: '2', text: '#42\nAnswer' },
    { id: '3', text: '#99\nUnrelated' },
  ], '42').map((m) => m.id),
  ['1', '2']
);
assert.equal(filterByTag([{ id: '1', text: 'hi' }], undefined).length, 1);
// Media filename sanitization and MIME extension mapping
assert.equal(sanitizeMediaId('../../etc/passwd'), '______etc_passwd');
assert.equal(mediaExtFromMime('image/png'), 'png');
assert.equal(mediaExtFromMime('image/webp'), 'webp');
assert.equal(mediaExtFromMime('image/jpeg'), 'jpg');
// FastMCP server + Skills over MCP catalog loads cleanly
const mcpServer = await createMcpServer();
assert.ok(mcpServer);
console.log('ok');
