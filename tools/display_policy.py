"""Foreground benchmark opt-in, independent of the recommended test tier."""
import os


def allowed():
    return os.environ.get("GEODA_ALLOW_24_WINDOWS") == "1"


def require_display():
    if not allowed():
        raise SystemExit("24-window tests deferred. Use npm test for quiet checks. "
                         "Only for an explicit foreground run, prefix the command with GEODA_ALLOW_24_WINDOWS=1.")


if __name__ == "__main__":
    require_display()
