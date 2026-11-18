"""Synthetic PNG fixture for private-photo tests; never a camera acceptance image."""
from pathlib import Path
import struct,zlib,hashlib
out=Path('/Users/joseescobar/Documents/NEXXT/.local/m5-20261110/source/evidence-test.png')
assert not out.exists()
def chunk(kind,data):return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
w,h=240,160
raw=b''.join(b'\0'+b''.join(bytes((225,241,232) if (x//20+y//20)%2 else (32,109,78)) for x in range(w)) for y in range(h))
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,2,0,0,0))+chunk(b'tEXt',b'Description\0ENSAYO VISUAL: synthetic private-photo fixture, not physical camera evidence')+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
out.write_bytes(png);out.chmod(0o600)
print('Created new synthetic photo fixture SHA256='+hashlib.sha256(png).hexdigest())
