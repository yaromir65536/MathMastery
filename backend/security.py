"""
MathsMastery — passwords and login sessions

Passwords are never stored. Instead we store a "salted hash":
  - salt: random bytes, different for every user
  - hash: the result of mixing password + salt 200,000 times (PBKDF2)
To check a password at login we repeat the same mixing and compare.
Even if someone copied the database they could not read the passwords,
and the many rounds make guessing them very slow.
"""

import hashlib
import hmac
import secrets

ITERATIONS = 200_000


def hash_password(password):
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    # Store everything needed to check the password later in one string.
    return f"pbkdf2_sha256${ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password, stored):
    try:
        algorithm, iterations, salt_hex, digest_hex = stored.split("$")
    except ValueError:
        return False
    if algorithm != "pbkdf2_sha256":
        return False

    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(iterations)
    )
    # compare_digest takes the same time whether the first or last
    # character differs, so attackers can't learn anything from timing.
    return hmac.compare_digest(digest.hex(), digest_hex)


# A password hash that matches nothing. Used when someone logs in with an
# email that doesn't exist, so that answer takes as long as a wrong
# password and doesn't reveal which emails have accounts.
DUMMY_HASH = hash_password(secrets.token_hex(16))


def new_session_token():
    """A long random value the browser keeps in a cookie while logged in."""
    return secrets.token_urlsafe(32)


def hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
