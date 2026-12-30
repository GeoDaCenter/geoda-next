"""Print a reference from the pinned GeoDa source, outside the Rust code path."""
import json
from rates import generate

if __name__ == '__main__':
    report = generate('Ceara', (('gdp', 'pop'), ('acu_zik_3q', 'pop_zikv')), scale=1, classes=6)
    print(json.dumps(report, indent=2, allow_nan=False))
