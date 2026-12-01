# Helper: print a Clerk sign-in ticket for UI tests. Usage: python clerk_ticket.py admin|member
import sys
import requests
from backend.tests.conftest import CH, ADMIN_ID, MEMBER_ID

uid = ADMIN_ID if (sys.argv[1:] or ["admin"])[0] == "admin" else MEMBER_ID
r = requests.post("https://api.clerk.com/v1/sign_in_tokens", headers=CH, json={"user_id": uid, "expires_in_seconds": 600})
print(r.json()["token"])
