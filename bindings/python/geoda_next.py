"""Optional numeric backend with pygeoda's break names and argument order."""
import ctypes as ct
import operator
from pathlib import Path

Int = ct.c_int32
Double = ct.c_double
IntPtr = ct.POINTER(Int)
DoublePtr = ct.POINTER(Double)


class GeoDaBreaks:
    def __init__(self, library):
        self._library = ct.CDLL(str(Path(library).resolve(strict=True)))
        self._run = self._library.geoda_breaks_v1
        self._run.argtypes = [IntPtr, IntPtr, DoublePtr, IntPtr, DoublePtr, IntPtr]
        self._run.restype = None

    def _cuts(self, method, k, data, undefs=None):
        k = operator.index(k)
        if not 2 <= k <= 256:
            raise ValueError("Expected 2 to 256 classes")
        values = list(data)
        n = len(values)
        if not 0 < n <= 2147483647:
            raise ValueError("Expected a nonempty data column")
        if undefs is not None:
            mask = list(undefs)
            if mask and len(mask) != n:
                raise ValueError("Missing mask must match the column length")
            for index, missing in enumerate(mask):
                if missing:
                    values[index] = None
        buf = (Double * n)(*(float("nan") if v is None else v for v in values))
        count = Int(k - 1)
        out = (Double * count.value)()
        self._run(Int(method), Int(k), buf, Int(n), out, ct.byref(count))
        if count.value < 0:
            raise ValueError("Cannot calculate breaks (GeoDa status %d)" % count.value)
        return tuple(out[:count.value])

    def quantile_breaks(self, k, data, **kwargs):
        return self._cuts(1, k, data, **kwargs)

    def natural_breaks(self, k, data, **kwargs):
        return self._cuts(2, k, data, **kwargs)

    def hinge15_breaks(self, data, **kwargs):
        return self._cuts(3, 6, data, **kwargs)

    def hinge30_breaks(self, data, **kwargs):
        return self._cuts(4, 6, data, **kwargs)

    def percentile_breaks(self, data, **kwargs):
        return self._cuts(5, 6, data, **kwargs)

    def stddev_breaks(self, data, **kwargs):
        return self._cuts(6, 6, data, **kwargs)

    def equal_breaks(self, k, data, **kwargs):
        return self._cuts(7, k, data, **kwargs)
