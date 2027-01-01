python3 - <<'PY'
import struct, zlib

size = 1024
rows = bytearray()
for y in range(size):
    rows.append(0)
    for x in range(size):
        in_border = x < 64 or x >= size - 64 or y < 64 or y >= size - 64
        in_tile = 220 <= x < size - 220 and 220 <= y < size - 220
        if in_tile:
            r, g, b = 236, 246, 238
        elif in_border:
            r, g, b = 24, 58, 44
        else:
            r, g, b = 34, 94, 68
        rows.extend((r, g, b, 255))

def chunk(tag, data):
    return struct.pack("!I", len(data)) + tag + data + struct.pack("!I", zlib.crc32(tag + data) & 0xFFFFFFFF)

ihdr = struct.pack("!IIBBBBB", size, size, 8, 6, 0, 0, 0)
idat = zlib.compress(bytes(rows), level=6)
png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
with open("icons/icon-1024.png", "wb") as f:
    f.write(png)
PY

sips -z 512 512 icons/icon-1024.png --out icons/icon-512.png
sips -z 192 192 icons/icon-1024.png --out icons/icon-192.png
sips -z 180 180 icons/icon-1024.png --out icons/apple-touch-icon.png
echo "Icons ready in ./icons"
