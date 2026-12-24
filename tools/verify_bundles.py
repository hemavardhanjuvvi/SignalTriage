# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
"""Check SignalTriage's BPv7 export with pyD3TN, the Python library of the uD3TN project.
Usage: node tools/sample-bundles.js | python3 tools/verify_bundles.py   (pip install pyd3tn==0.15.2 cbor2==5.8.0)"""
import io, json, sys
import cbor2
from cbor2._decoder import CBORDecoder  # pure Python: reads exactly one item
from pyd3tn.bundle7 import Bundle, CRCType

data = sys.stdin.buffer.read()
stream, count = io.BytesIO(data), 0
while stream.tell() < len(data):
    start = stream.tell()
    CBORDecoder(stream).decode()
    raw = data[start:stream.tell()]
    b = Bundle.parse(raw)
    p = b.primary_block
    assert p.crc_type == CRCType.CRC16 and p.calculate_crc() == p.crc_provided, 'primary CRC'
    pb = b.payload_block
    assert pb.crc_type == CRCType.CRC16 and pb.calculate_crc() == pb.crc_provided, 'payload CRC'
    assert bytes(b) == raw, 'pyD3TN re-encoding differs'
    body = json.loads(pb.data)
    assert body['exercise'] is True and 'zone' not in json.dumps(body)
    assert str(p.destination).startswith('dtn://') and p.lifetime > 0
    count += 1
print(f'{count} bundles verified by pyD3TN')
