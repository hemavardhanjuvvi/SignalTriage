# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
"""Offline soil packet generator. Compatible with CPython and MicroPython."""
def frame(station, sequence, moisture):
    fields = (station, sequence, moisture)
    if not all(type(x) is int for x in fields):
        raise ValueError("Use integers")
    if not (1 <= station <= 3 and 0 <= sequence <= 255 and 0 <= moisture <= 100):
        raise ValueError("Sensor value out of range")
    payload = bytes([0x4B, 1, station, sequence, moisture])
    crc = 0
    for byte in payload:
        crc ^= byte
        for _ in range(8):
            crc = ((crc << 1) ^ (7 if crc & 128 else 0)) & 255
    return ''.join('%02X' % x for x in payload + bytes([crc]))


if __name__ == '__main__':
    for seq, value in enumerate((22, 18, 33, 44, 28)):
        print(frame(1, seq + 1, value))
