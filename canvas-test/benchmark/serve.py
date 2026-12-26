#!/usr/bin/env python
# 无缓存静态服务（benchmark 页面改版后浏览器不再吃启发式缓存的假空白）
# 用法: python serve.py [端口] （默认 8400，从本目录启动）
import http.server
import sys

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8400
    http.server.test(HandlerClass=NoCacheHandler, port=port, bind="0.0.0.0")
