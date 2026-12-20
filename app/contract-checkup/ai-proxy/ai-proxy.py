#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
合同体检 · 本机转发（L2）
用途：浏览器直连模型服务商被跨域（CORS）挡住时，用本机这一小段转发绕过去。
特征：只监听 127.0.0.1，不改写请求，不记录内容，不落盘，不保存 key。
用法：双击 ai-proxy.bat（Windows）或 `python ai-proxy.py`；
      跑起来后回到网页，服务地址填 http://127.0.0.1:8787，勾「经本机转发」。
"""
import json
import sys
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
PORT = 8787

# 允许的页面来源：本地文件页（null）、本产品域名（新主站＋旧域名）、本机调试端口
ALLOW_ORIGINS = {
    "null",
    "https://doc-review-web.app.workbuddy.host",
    "https://contract-checkup-10523.app.workbuddy.host",
}
ALLOW_ORIGIN_PREFIX = ("http://127.0.0.1", "http://localhost")


def origin_ok(origin: str) -> bool:
    if not origin:
        return True            # 非浏览器请求（curl 等）不带 Origin
    if origin in ALLOW_ORIGINS:
        return True
    return origin.startswith(ALLOW_ORIGIN_PREFIX)


class Handler(BaseHTTPRequestHandler):
    server_version = "tijian-ai-proxy/1.0"
    protocol_version = "HTTP/1.1"

    def _cors(self, origin: str) -> None:
        self.send_header("Access-Control-Allow-Origin", origin or "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header(
            "Access-Control-Allow-Headers", "Content-Type, Authorization, X-AI-Target"
        )
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Vary", "Origin")

    def _plain(self, code: int, text: str, origin: str = "") -> None:
        body = text.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._cors(origin)
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:  # noqa: N802
        origin = self.headers.get("Origin", "")
        if not origin_ok(origin):
            self._plain(403, "origin not allowed", origin)
            return
        self.send_response(204)
        self._cors(origin)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        if self.path in ("/", "/health"):
            self._plain(
                200,
                "合同体检 · 本机转发已就绪\n"
                "地址：http://%s:%d/v1/chat/completions\n"
                "回到网页，服务地址填 http://%s:%d，勾「经本机转发」。\n"
                % (HOST, PORT, HOST, PORT),
                self.headers.get("Origin", ""),
            )
            return
        self._plain(404, "not found", self.headers.get("Origin", ""))

    def do_POST(self) -> None:  # noqa: N802
        origin = self.headers.get("Origin", "")
        if not origin_ok(origin):
            self._plain(403, "origin not allowed", origin)
            return

        target = (self.headers.get("X-AI-Target") or "").strip()
        if not target.lower().startswith(("http://", "https://")):
            self._plain(400, "缺少 X-AI-Target（真实的服务商地址）", origin)
            return

        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > 8 * 1024 * 1024:
            self._plain(400, "请求体为空或过大", origin)
            return

        raw = self.rfile.read(length)

        fwd = {"Content-Type": "application/json"}
        auth = self.headers.get("Authorization")
        if auth:
            fwd["Authorization"] = auth

        req = urllib.request.Request(target, data=raw, headers=fwd, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=300) as resp:
                body = resp.read()
                code = resp.status
                ctype = resp.headers.get("Content-Type", "application/json")
        except urllib.error.HTTPError as e:
            body = e.read()
            code = e.code
            ctype = e.headers.get("Content-Type", "application/json") if e.headers else "application/json"
        except Exception as e:  # 网络/证书/超时
            self._plain(502, "转发失败：%s" % e, origin)
            return

        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self._cors(origin)
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):  # 只记方法+路径+状态，不记内容
        sys.stderr.write("[%s] %s\n" % (self.log_date_time_string(), fmt % args))


def main() -> None:
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    print("合同体检 · 本机转发已就绪")
    print("  监听 127.0.0.1:%d（仅本机可访问）" % PORT)
    print("  回到网页，服务地址填 http://127.0.0.1:%d，勾「经本机转发」" % PORT)
    print("  关闭这个窗口即停止。Ctrl+C 也可。")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
