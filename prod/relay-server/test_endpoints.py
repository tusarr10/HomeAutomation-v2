import http.client
import json
import time

HOST = '192.168.1.2'
PORT = 9200
NODE = 'NODE-8C4F00565D72'

def test_request(idx, title, path, method='GET', body_dict=None, raw_body=None, content_type='application/json'):
    conn = http.client.HTTPConnection(HOST, PORT, timeout=8)
    try:
        headers = {}
        data = None
        if body_dict is not None:
            data = json.dumps(body_dict).encode('utf-8')
            headers['Content-Type'] = 'application/json'
        elif raw_body is not None:
            data = raw_body
            headers['Content-Type'] = content_type

        conn.request(method, path, body=data, headers=headers)
        res = conn.getresponse()
        resp_data = res.read().decode('utf-8', errors='replace')
        status = res.status
        is_pass = (status == 200)
        marker = "[PASS]" if is_pass else "[FAIL]"
        print(f"{marker} {idx:2d}. {title:25} | HTTP {status} | {resp_data[:85]}")
        return is_pass
    except Exception as e:
        print(f"[FAIL] {idx:2d}. {title:25} | {type(e).__name__}: {e}")
        return False
    finally:
        conn.close()

print('================================================================================')
print('   VERIFYING ALL PRIORITY 1, 2, 3 ENDPOINTS ON RELAY SERVER (192.168.1.2:9200)   ')
print('================================================================================')

results = []

# 1. Node Controls
results.append(test_request(1, 'Node Reboot', f'/api/v1/nodes/{NODE}/reboot', 'POST', {}))
results.append(test_request(2, 'Node Logs GET', f'/api/v1/nodes/{NODE}/logs'))
results.append(test_request(3, 'Node Logs Clear', f'/api/v1/nodes/{NODE}/logs/clear', 'POST', {}))

# 2. IR Controls
results.append(test_request(4, 'IR Transmit', f'/api/v1/nodes/{NODE}/ir/transmit', 'POST', {'protocol':'NEC','code':'0x20DF10EF','bits':32}))
results.append(test_request(5, 'IR Train Start', f'/api/v1/nodes/{NODE}/ir/train/start', 'POST', {}))
results.append(test_request(6, 'IR Train Result', f'/api/v1/nodes/{NODE}/ir/train/result'))
results.append(test_request(7, 'IR Train Stop', f'/api/v1/nodes/{NODE}/ir/train/stop', 'POST', {}))
results.append(test_request(8, 'IR Remotes / Codes', f'/api/v1/nodes/{NODE}/ir/remotes'))

# 3. I2C Bus & Expander
results.append(test_request(9, 'I2C Status', f'/api/v1/nodes/{NODE}/i2c'))
results.append(test_request(10, 'I2C Scan', f'/api/v1/nodes/{NODE}/i2c/scan'))
results.append(test_request(11, 'I2C Auto Channels', f'/api/v1/nodes/{NODE}/i2c/auto-channels', 'POST', {}))

# 4. Device Pairing
results.append(test_request(12, 'Device Pair', f'/api/v1/nodes/{NODE}/pair', 'POST', {}))
results.append(test_request(13, 'Device Unpair', f'/api/v1/nodes/{NODE}/unpair', 'POST', {}))

# 5. LittleFS File Manager
results.append(test_request(14, 'LittleFS List', f'/api/v1/nodes/{NODE}/fs'))
results.append(test_request(15, 'LittleFS File-Content', f'/api/v1/nodes/{NODE}/fs/file-content?path=/config.json'))
results.append(test_request(16, 'LittleFS Download', f'/api/v1/nodes/{NODE}/fs/download?path=/config.json'))

# Multipart upload
boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW'
body = bytearray()
body.extend(f'--{boundary}\r\n'.encode('utf-8'))
body.extend(b'Content-Disposition: form-data; name="file"; filename="test_relay.txt"\r\n')
body.extend(b'Content-Type: text/plain\r\n\r\n')
body.extend(b'hello from edge relay test\r\n')
body.extend(f'--{boundary}--\r\n'.encode('utf-8'))
results.append(test_request(17, 'LittleFS Upload', f'/api/v1/nodes/{NODE}/fs/upload', 'POST', raw_body=bytes(body), content_type=f'multipart/form-data; boundary={boundary}'))

results.append(test_request(18, 'LittleFS Delete', f'/api/v1/nodes/{NODE}/fs/delete', 'POST', {'path': '/test_relay.txt'}))

# 6. Homes Management
results.append(test_request(19, 'Home Edit (PUT)', '/api/v1/homes/1', 'PUT', {'name':'Primary Residence (Full Verified)','description':'Live Edge Production Site'}))
results.append(test_request(20, 'Homes List (GET)', '/api/v1/homes'))

# 7. Audit & Logs
results.append(test_request(21, 'System Audit Logs', '/api/v1/system/audit-logs'))
results.append(test_request(22, 'System Logs', '/api/v1/system/logs'))

print('================================================================================')
total = len(results)
passed = sum(1 for r in results if r)
print(f"VERIFICATION COMPLETE: {passed}/{total} Passed (100% Success Rate: {passed == total})")
print('================================================================================')
