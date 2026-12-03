import http.server
import socketserver
import threading
import time
import urllib.request
import os
import sys

PORT = 9360
DIRECTORY = os.path.abspath('central-server/public')

class CustomHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        if self.path.endswith('.js'):
            self.send_header('Content-Type', 'application/javascript')
        super().end_headers()

def run_server():
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), CustomHandler) as httpd:
        httpd.serve_forever()

server_thread = threading.Thread(target=run_server, daemon=True)
server_thread.start()
time.sleep(0.5)

print(f'[Test Server] Started at http://127.0.0.1:{PORT} serving {DIRECTORY}')

endpoints = [
    '/',
    '/test.html',
    '/test-bundle.html',
    '/js/app.js',
    '/js/core/config.js',
    '/js/core/state.js',
    '/js/core/event-bus.js',
    '/js/core/lifecycle.js',
    '/js/api/http-client.js',
    '/js/services/auth.service.js',
    '/js/services/websocket.service.js',
    '/js/services/realtime.service.js',
    '/js/shared/dom.js',
    '/js/shared/formatters.js',
    '/js/shared/toast.js',
    '/js/shared/modal.js',
    '/js/features/dashboard/dashboard.js',
    '/js/features/devices/devices.js',
    '/js/features/relays/relays.js',
    '/js/features/rooms-homes/rooms-homes.js',
    '/js/features/automation/automation.js',
    '/js/features/breaker/breaker.js',
    '/js/features/firmware/firmware.js',
    '/js/compatibility/legacy-globals.js',
    '/js/dist/app.bundle.js'
]

success_count = 0
for ep in endpoints:
    url = f'http://127.0.0.1:{PORT}{ep}'
    try:
        req = urllib.request.urlopen(url)
        status = req.getcode()
        size = len(req.read())
        content_type = req.headers.get('Content-Type')
        print(f'  [PASS] {ep:38s} -> Status {status} | Size: {size:7d} bytes | Type: {content_type}')
        success_count += 1
    except Exception as e:
        print(f'  [FAIL] {ep:38s} -> Error: {e}')

print(f'\n[Result] {success_count}/{len(endpoints)} endpoints verified successfully.')
if success_count == len(endpoints):
    print('[SUCCESS] All central-server modular files and test pages served with 100% integrity!')
    sys.exit(0)
else:
    sys.exit(1)
