# Shared fixtures: base URL, Clerk session tokens (admin/member), app cleanup
import os
import re
import pytest
import requests
from pathlib import Path


def _env(path, key):
    for line in Path(path).read_text().splitlines():
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip().strip('"')
    return None


BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or _env("/app/frontend/.env", "REACT_APP_BACKEND_URL")).rstrip("/")
CLERK_SECRET = os.environ.get("CLERK_SECRET_KEY") or _env("/app/backend/.env", "CLERK_SECRET_KEY")
ADMIN_ID = "user_3MrAkQvcqG3Oquxh8pRfcis8UIO"
MEMBER_ID = "user_3MrAkUswt5kBl3FKVa258vBcQFu"
CH = {"Authorization": f"Bearer {CLERK_SECRET}", "User-Agent": "bhgk-tests", "Content-Type": "application/json"}


def clerk_jwt(user_id):
    s = requests.post("https://api.clerk.com/v1/sessions", headers=CH, json={"user_id": user_id}, timeout=20)
    s.raise_for_status()
    t = requests.post(f"https://api.clerk.com/v1/sessions/{s.json()['id']}/tokens", headers=CH,
                      json={"expires_in_seconds": 3600}, timeout=20)
    t.raise_for_status()
    return t.json()["jwt"]


@pytest.fixture(scope="session")
def base_url():
    return BASE_URL


@pytest.fixture(scope="session")
def admin_headers():
    try:
        return {"Authorization": f"Bearer {clerk_jwt(ADMIN_ID)}"}
    except Exception as e:
        pytest.skip(f"Clerk admin token failed: {e}")


@pytest.fixture(scope="session")
def member_headers():
    try:
        return {"Authorization": f"Bearer {clerk_jwt(MEMBER_ID)}"}
    except Exception as e:
        pytest.skip(f"Clerk member token failed: {e}")


@pytest.fixture(scope="session")
def created_app_ids():
    return []


@pytest.fixture(scope="session", autouse=True)
def cleanup(created_app_ids):
    yield
    if not created_app_ids:
        return
    try:
        h = {"Authorization": f"Bearer {clerk_jwt(ADMIN_ID)}"}
    except Exception:
        return
    for i in created_app_ids:
        requests.post(f"{BASE_URL}/api/admin/applications/{i}/delete", headers=h, json={"reason": "TEST cleanup"})
