"""Count normal on-screen macOS windows of the isolated benchmark only."""
import ctypes as c

cg = c.CDLL('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics')
cf = c.CDLL('/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation')
ptr = c.c_void_p


def bind(lib, name, result, *args):
    f = getattr(lib, name)
    f.restype, f.argtypes = result, args
    return f


snapshot = bind(cg, "CGWindowListCopyWindowInfo", ptr, c.c_uint32, c.c_uint32)
count = bind(cf, "CFArrayGetCount", c.c_long, ptr)
item = bind(cf, "CFArrayGetValueAtIndex", ptr, ptr, c.c_long)
lookup = bind(cf, "CFDictionaryGetValue", ptr, ptr, ptr)
number = bind(cf, "CFNumberGetValue", c.c_bool, ptr, c.c_int, ptr)
release = bind(cf, "CFRelease", None, ptr)
keys = {key: ptr.in_dll(cg, "kCGWindow" + key) for key in ("OwnerPID", "Layer", "Number")}


def integer(row, name):
    value = c.c_int()
    entry = lookup(row, keys[name])
    if entry and number(entry, 9, c.byref(value)):
        return value.value


def on_screen(pids):
    # On-screen, excluding desktop elements. No titles, images or other
    # applications' window identifiers are collected.
    windows = snapshot(1 | 16, 0)
    if not windows:
        raise RuntimeError("WindowServer unavailable")
    try:
        result = {}
        for index in range(count(windows)):
            row = item(windows, index)
            pid = integer(row, "OwnerPID")
            if pid in pids and integer(row, "Layer") in (0, 3):
                result.setdefault(pid, []).append(integer(row, "Number"))
        return {pid: sorted(ids) for pid, ids in result.items()}
    finally:
        release(windows)
