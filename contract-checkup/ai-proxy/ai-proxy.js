#!/usr/bin/env node
/* 合同体检 · 本机转发（Node 版，与 ai-proxy.py 等价）
 * 只在 127.0.0.1:8787 监听；不改写、不记录、不落盘。
 * 用法：node ai-proxy.js
 */
'use strict';

const http = require('http');

const HOST = '127.0.0.1';
const PORT = 8787;
const ALLOW_ORIGINS = new Set([
  'null',
  'https://doc-review-web.app.workbuddy.host',
  'https://contract-checkup-10523.app.workbuddy.host',
]);

function originOk(origin) {
  if (!origin) return true;
  if (ALLOW_ORIGINS.has(origin)) return true;
  return origin.startsWith('http://127.0.0.1') || origin.startsWith('http://localhost');
}

function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-AI-Target');
  res.setHeader('Access-Control-Max-Age', '600');
  res.setHeader('Vary', 'Origin');
}

function plain(req, res, code, text) {
  cors(req, res);
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

const server = http.createServer((req, res) => {
  const origin = req.headers.origin || '';
  if (!originOk(origin)) return plain(req, res, 403, 'origin not allowed');

  if (req.method === 'OPTIONS') {
    cors(req, res);
    res.writeHead(204);
    return res.end();
  }

  if (req.method === 'GET' && (req.url === '/' || req.url === '/health')) {
    return plain(req, res, 200,
      '合同体检 · 本机转发已就绪\n' +
      `地址：http://${HOST}:${PORT}/v1/chat/completions\n` +
      `回到网页，服务地址填 http://${HOST}:${PORT}，勾「经本机转发」。\n`);
  }

  if (req.method !== 'POST') return plain(req, res, 404, 'not found');

  const target = String(req.headers['x-ai-target'] || '').trim();
  if (!/^https?:\/\//i.test(target)) {
    return plain(req, res, 400, '缺少 X-AI-Target（真实的服务商地址）');
  }

  const chunks = [];
  let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size > 8 * 1024 * 1024) {
      plain(req, res, 413, '请求体过大');
      req.destroy();
      return;
    }
    chunks.push(c);
  });

  req.on('end', async () => {
    const body = Buffer.concat(chunks);
    const headers = { 'Content-Type': 'application/json' };
    if (req.headers.authorization) headers['Authorization'] = req.headers.authorization;

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 300000);
    try {
      const up = await fetch(target, { method: 'POST', headers, body, signal: ac.signal });
      const buf = Buffer.from(await up.arrayBuffer());
      cors(req, res);
      res.writeHead(up.status, {
        'Content-Type': up.headers.get('content-type') || 'application/json',
        'Content-Length': buf.length,
      });
      res.end(buf);
    } catch (e) {
      plain(req, res, 502, '转发失败：' + (e && e.message ? e.message : e));
    } finally {
      clearTimeout(timer);
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log('合同体检 · 本机转发已就绪');
  console.log(`  监听 ${HOST}:${PORT}（仅本机可访问）`);
  console.log(`  回到网页，服务地址填 http://${HOST}:${PORT}，勾「经本机转发」`);
  console.log('  关闭这个窗口即停止。');
});
