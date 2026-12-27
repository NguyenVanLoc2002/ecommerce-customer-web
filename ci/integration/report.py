import json
import os
from pathlib import Path
import re
import subprocess
import sys
import xml.etree.ElementTree as ET

REPOSITORIES = {
    "customer": "NguyenVanLoc2002/ecommerce-customer-web",
    "backend": "NguyenVanLoc2002/ecommerce-backend",
    "admin": "NguyenVanLoc2002/ecommerce-admin-web",
}
BACKEND_SUITE = "com.locnguyen.ecommerce.integration.MockPaymentCommerceLifecycleIntegrationTest"
BACKEND_TEST = "mockPaymentCommerceLifecycle_reservesStockMarksPaymentPaidProcessesOrderAndShowsCustomerHistory"
OPTIONAL_BENCHMARKS = {"benchmarkCartAndOrderPreview", "benchmarkSharedDataset"}
ADMIN_SPEC = "src/features/auth/__tests__/login.api.test.ts"
CUSTOMER_SPEC = "e2e/mock-payment-purchase.spec.ts"
CUSTOMER_TEST = "purchases a product with Mock payment and persists the paid order"


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2) + "\n")


def manifest(output, checkouts):
    candidates = {}
    for role, checkout in zip(REPOSITORIES, checkouts, strict=True):
        expected = os.environ[f"{role.upper()}_SHA"]
        actual = subprocess.check_output(["git", "-C", checkout, "rev-parse", "HEAD"], text=True).strip()
        dirty = subprocess.check_output(["git", "-C", checkout, "status", "--porcelain"], text=True)
        if not re.fullmatch(r"[0-9a-f]{40}", expected) or actual != expected or dirty:
            raise ValueError(f"{role} checkout is dirty or does not match its pinned SHA")
        candidates[role] = {"repository": REPOSITORIES[role], "sha": actual}

    initiator = os.environ.get("INTEGRATION_INITIATOR", REPOSITORIES["customer"])
    trigger = next((entry for entry in candidates.values() if entry["repository"] == initiator), None)
    if not trigger:
        raise ValueError("Unknown initiating repository")
    run_id = os.environ.get("GITHUB_RUN_ID")
    run_attempt = os.environ.get("GITHUB_RUN_ATTEMPT")
    if run_id and (not run_id.isdigit() or not run_attempt or not run_attempt.isdigit()):
        raise ValueError("Invalid Actions run identity")
    write_json(output / "manifest.json", {
        "candidate": trigger,
        "repositories": candidates,
        "event": os.environ["GITHUB_EVENT_NAME"] if run_id else "local",
        "run_url": f"https://github.com/{initiator}/actions/runs/{run_id}/attempts/{run_attempt}" if run_id else None,
    })


def backend_counts(raw):
    suite = ET.parse(raw).getroot()
    cases = suite.findall("testcase")
    if suite.get("name") != BACKEND_SUITE or not cases:
        raise ValueError("Expected Backend lifecycle suite")
    statuses = []
    for case in cases:
        if case.find("skipped") is not None:
            statuses.append("benchmark-skipped" if case.get("name") in OPTIONAL_BENCHMARKS else "skipped")
        elif case.find("failure") is not None or case.find("error") is not None:
            statuses.append("failed")
        else:
            statuses.append("passed")
    if not any(case.get("name") == BACKEND_TEST for case in cases):
        raise ValueError("Missing Backend Mock payment lifecycle case")
    return statuses


def admin_counts(raw):
    report = json.loads(raw.read_text())
    suites = report["testResults"]
    if len(suites) != 1 or not suites[0]["name"].endswith(f"/{ADMIN_SPEC}"):
        raise ValueError("Expected Admin auth spec")
    return [case["status"] for case in suites[0]["assertionResults"]]


def customer_counts(raw):
    report = json.loads(raw.read_text())

    def specs(suites):
        for suite in suites:
            yield from suite["specs"]
            yield from specs(suite.get("suites", []))

    selected = list(specs(report["suites"]))
    if (len(selected) != 1 or selected[0]["file"] != Path(CUSTOMER_SPEC).name
            or selected[0]["title"] != CUSTOMER_TEST or len(selected[0]["tests"]) != 1):
        raise ValueError("Expected one live Mock purchase case")
    test = selected[0]["tests"][0]
    if len(test["results"]) != 1 or test["expectedStatus"] != "passed":
        return ["skipped"] if test["expectedStatus"] == "skipped" else ["failed"]
    return [test["results"][0]["status"]]


def report(output, role, raw):
    suite, count, expected = {
        "backend": (BACKEND_SUITE, backend_counts, None),
        "admin": (ADMIN_SPEC, admin_counts, 9),
        "customer": (CUSTOMER_SPEC, customer_counts, 1),
    }[role]
    try:
        statuses = count(raw)
    except (OSError, ValueError, KeyError, TypeError, ET.ParseError):
        write_json(output / f"{role}.json", {"suite": suite, "status": "missing or invalid report"})
        return 1
    passed = statuses.count("passed")
    skipped = sum(status in {"skipped", "pending", "todo", "disabled"} for status in statuses)
    benchmark_skips = statuses.count("benchmark-skipped")
    failed = len(statuses) - passed - skipped - benchmark_skips
    valid = passed > 0 and not failed and not skipped and (expected is None or len(statuses) == expected)
    write_json(output / f"{role}.json", {
        "suite": suite, "expected": expected, "ran": passed + failed,
        "passed": passed, "failed": failed, "skipped": skipped + benchmark_skips,
        "optional_benchmark_skips": benchmark_skips,
        "status": "pass" if valid else "fail",
    })
    return 0 if valid else 1


if __name__ == "__main__":
    command, output_dir, *args = sys.argv[1:]
    output_dir = Path(output_dir)
    if command == "manifest":
        try:
            manifest(output_dir, args)
        except (OSError, KeyError, ValueError, subprocess.CalledProcessError) as error:
            raise SystemExit(str(error)) from None
    elif command == "suite":
        raise SystemExit(report(output_dir, args[0], Path(args[1])))
    else:
        raise SystemExit("Unknown report command")
