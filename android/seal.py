"""Package a device-bound assistant configuration for Actions builds."""
import base64
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit


def seal(values):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding, rsa
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    url, model, token, public = [s.strip() for s in values]
    parsed = urlsplit(url)
    if (parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password
            or parsed.query or parsed.fragment or any(ord(c) < 32 for c in url+model+token)
            or not model or not token):
        raise ValueError()
    key = serialization.load_der_public_key(base64.b64decode(public, validate=True))
    if not isinstance(key, rsa.RSAPublicKey) or key.key_size != 2048:
        raise ValueError()
    config = json.dumps(dict(url=url.rstrip('/'), model=model, token=token)).encode()
    if len(config) > 8192:
        raise ValueError()
    rand = AESGCM.generate_key(256)
    wrapped = key.encrypt(rand, padding.OAEP(mgf=padding.MGF1(hashes.SHA1()), algorithm=hashes.SHA256(), label=None))
    iv = os.urandom(12)
    return wrapped + iv + AESGCM(rand).encrypt(iv, config, b'pcm-assistant-1')


if __name__ == '__main__':
    credentials = [os.getenv(name, '') for name in ('AI_BASE_URL','AI_MODEL','AI_API_KEY','AI_DEVICE_PUBLIC_KEY')]
    if not any(credentials):
        print('Assistant is unconfigured. Building offline editor.')
    elif not all(credentials):
        sys.exit('Incomplete assistant configuration. Set all four AI secrets or clear them.')
    else:
        try:
            Path(sys.argv[1]).write_bytes(seal(credentials))
        except Exception:
            sys.exit('Cannot seal assistant configuration. Check HTTPS base URL, model, token and device public key.')
