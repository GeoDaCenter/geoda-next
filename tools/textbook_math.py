"""Reproduce the order of operations used for archived textbook data."""


def ordered_sum(values):
    # Python 3.12 changed float sum(). These reference calculations preserve
    # left-to-right addition so their serialized results match older runs.
    total = 0.0
    for value in values:
        total += value
    return total
