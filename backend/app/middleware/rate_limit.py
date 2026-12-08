import time
from collections import defaultdict
from fastapi import HTTPException, Request, status

_rate_buckets: dict[str, list[float]] = defaultdict(list)


def check_chat_rate_limit(request: Request, user_id: int, max_requests: int = 25, window_seconds: int = 60) -> None:
    key = f"user:{user_id}" if user_id else f"ip:{request.client.host if request.client else 'unknown'}"
    now = time.time()
    timestamps = [t for t in _rate_buckets[key] if now - t < window_seconds]
    if len(timestamps) >= max_requests:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please wait briefly before sending another concierge message.",
        )
    timestamps.append(now)
    _rate_buckets[key] = timestamps
