"""Shared Limiter instance, importable by both main.py (to wire it onto the
app) and individual route modules (to decorate endpoints) without either
side importing the other."""

import os

from dotenv import load_dotenv
from slowapi import Limiter
from slowapi.util import get_remote_address

load_dotenv()

limiter = Limiter(key_func=get_remote_address, storage_uri=os.getenv("REDIS_URL"))
