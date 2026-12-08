import secrets


def generate_confirmation_code(prefix: str = "AUR") -> str:
    return f"{prefix}-{secrets.token_hex(3).upper()}"
