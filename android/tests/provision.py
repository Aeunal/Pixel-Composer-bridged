import base64, json, os, sys
from pathlib import Path
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from seal import seal

key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
public=base64.b64encode(key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
values=['https://example.invalid/v1','qwen-test',os.urandom(40).hex(),public]
data=seal(values)
assert all(field.encode() not in data for field in values)
secret=key.decrypt(data[:256],padding.OAEP(mgf=padding.MGF1(hashes.SHA1()),algorithm=hashes.SHA256(),label=None))
assert json.loads(AESGCM(secret).decrypt(data[256:268],data[268:],b'pcm-assistant-1'))==dict(zip(('url','model','token'),values))
try:
    seal(['http://example.invalid']+values[1:])
    raise AssertionError('cleartext endpoint accepted')
except ValueError:
    pass
print('Device-bound configuration round trip passed')
