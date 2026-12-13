import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { findSecret, isWhatsApp, tagOf, isIncoming, matchReply, collectBurst, filterByTag, sanitizeMediaId, mediaExtFromMime, pickMessageText, readMsgs, header, parsePre, isPaused, rateError, execCli } from './instinct.mjs';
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
// FastMCP server + Skills over MCP catalog loads cleanly and answers stdio JSON-RPC
const mcpServer = await createMcpServer(execCli);
assert.ok(mcpServer);
const mcpOut = await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ['instinct.mjs', 'mcp'], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '';
  let sentTools = false;
  const timer = setTimeout(() => { child.kill(); reject(new Error(`instinct mcp timed out; stdout=${out.slice(0, 300)}`)); }, 10_000);
  child.stdout.on('data', (d) => {
    out += d;
    if (!sentTools && out.includes('"id":1')) {
      sentTools = true;
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n');
    }
    if (out.includes('"id":2')) { clearTimeout(timer); child.stdin.end(); resolve(out); }
  });
  child.on('error', (e) => { clearTimeout(timer); reject(e); });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } }) + '\n');
});
assert.match(mcpOut, /io\.modelcontextprotocol\/skills/);
assert.match(mcpOut, /instinct_status/);
assert.match(mcpOut, /instinct_read/);
assert.match(mcpOut, /instinct_send/);

// DOM E2E test: readMsgs against headless Chrome with synthetic WhatsApp Web HTML fixture
const chromeBin = process.env.INSTINCT_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (fs.existsSync(chromeBin)) {
  const browser = await puppeteer.launch({ executablePath: chromeBin, headless: true, args: ['--no-sandbox'] });
  const savedMedia = [];
  try {
    const page = await browser.newPage();
    // 1x1 PNG data URL rendered at 64x64 to exercise media extraction
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
    await page.setContent(`
      <div id="main" style="white-space:pre-wrap">
        <div data-id="false_test_quoted_1">
          <div data-pre-plain-text="[12:00, 1/1/2026] Instinct: ">
            <div role="button"><span class="selectable-text">[agy #42]\nOriginal prompt</span></div>
            <span class="selectable-text">#42\nActual reply body</span>
          </div>
        </div>
        <div data-id="false_test_readmore_2">
          <div data-pre-plain-text="[12:01, 1/1/2026] Instinct: ">
            <span class="selectable-text" id="rm-text">Truncated</span>
            <button class="read-more-button" onclick="document.getElementById('rm-text').innerText='Full expanded text'">Read more</button>
          </div>
        </div>
        <div data-id="false_test_media_3">
          <div data-pre-plain-text="[12:02, 1/1/2026] Instinct: ">
            <img src="${png}" width="64" height="64" />
            <span class="selectable-text">#42\nScreenshot attached</span>
          </div>
        </div>
        <div data-id="false_test_image_only_4">
          <img src="${png}" width="64" height="64" />
        </div>
        <div class="message-out" data-id="3EB0_out_5">
          <div data-pre-plain-text="[12:03, 1/1/2026] Ana: ">
            <span class="selectable-text">[agy #42]\nOutgoing</span>
          </div>
        </div>
      </div>
    `);
    const msgs = await readMsgs(page);
    assert.equal(msgs.length, 5);
    assert.equal(msgs[0].text, '#42\nActual reply body');
    assert.equal(msgs[1].text, 'Full expanded text');
    assert.equal(msgs[2].text, '#42\nScreenshot attached');
    assert.equal(msgs[2].media?.length, 1);
    assert.ok(fs.existsSync(msgs[2].media[0]));
    assert.equal(msgs[3].text, '');
    assert.equal(msgs[3].dir, 'in');
    assert.equal(msgs[3].media?.length, 1);
    assert.ok(fs.existsSync(msgs[3].media[0]));
    assert.equal(msgs[4].dir, 'out');
    savedMedia.push(...msgs[2].media, ...msgs[3].media);
  } finally {
    await browser.close();
    for (const f of savedMedia) fs.rmSync(f, { force: true });
  }
}

// Keep version.txt, package.json, plugin manifests, and MCP server version in sync
const version = fs.readFileSync('version.txt', 'utf8').trim();
assert.match(version, /^\d+\.\d+\.\d+$/);
for (const f of ['package.json', 'plugin.json', 'gemini-extension.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json']) {
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).version, version, `${f} version mismatch`);
}
assert.match(mcpOut, new RegExp(`"version":"${version.replace(/\./g, '\\.')}"`));
console.log('ok');
