import json
import os
import urllib.error
import urllib.request


def main():
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for role in ("ADMIN", "CUSTOMER"):
        request = urllib.request.Request(
            "http://127.0.0.1:8080/api/v1/auth/register",
            data=json.dumps({
                "email": os.environ[f"E2E_{role}_EMAIL"],
                "password": os.environ[f"E2E_{role}_PASSWORD"],
                "firstName": "Integration",
                "lastName": "Fixture",
            }).encode(),
            headers={"Content-Type": "application/json"},
        )
        try:
            with opener.open(request, timeout=10) as response:
                if response.status != 201 or json.load(response).get("success") is not True:
                    raise SystemExit(f"{role} registration did not succeed")
        except urllib.error.HTTPError as error:
            raise SystemExit(f"{role} registration returned HTTP {error.code}") from None


if __name__ == "__main__":
    main()
