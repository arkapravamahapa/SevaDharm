import logging
import os
from typing import Optional
from dotenv import load_dotenv
from supabase import Client, create_client

load_dotenv()

logger = logging.getLogger(__name__)

SUPABASE_URL = (os.getenv("SUPABASE_URL") or "").strip().strip('"').strip("'")
SUPABASE_KEY = (
    (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or "").strip().strip('"').strip("'")
)

supabase: Optional[Client] = None

if SUPABASE_URL and SUPABASE_KEY:
    try:
        supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
    except Exception as exc:
        logger.error("Failed to initialize Supabase client: %s", exc)
        supabase = None
else:
    logger.warning("Supabase credentials missing in .env; running with supabase=None.")


def get_supabase_client() -> Client:
    if supabase is None:
        raise RuntimeError("Supabase client is not configured.")
    return supabase