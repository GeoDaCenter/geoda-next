"""Emit the standalone no-contraction GeoDa C++ reference, distinct from the GUI run."""
import argparse
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory

import tsne


SAMPLES = {
    'Oaxaca': ['ALTID', 'ppov_10', 'ppov_20'],
    'ItalyBanks': ['XKM', 'YKM', 'distnn'],
}


def reference(sample='Oaxaca'):
    driver = tsne.DRIVER
    with TemporaryDirectory() as tmp:
        path = Path(tmp) / 'errors.txt'
        tsne.DRIVER = '#include <fstream>\n' + driver.replace(
            'run.run(queue, log, result);',
            'run.run(queue, log, result);\n'
            f'    std::ofstream capture({json.dumps(str(path))});\n'
            '    for (const auto& msg : log) capture << msg;')
        try:
            ref = tsne.generate(data_path=tsne.ROOT / 'assets/demo' / (sample + '.geojson'),
                                fields=SAMPLES[sample],
                                configurations=[(30, .5, 350, 250, 123456789, 200)],
                                measure=lambda x, y: None)
        finally:
            tsne.DRIVER = driver
        case, = ref.pop('cases')
        for key in ['first', 'points']:
            case[key + 'SHA256'] = tsne.coordinate_hash(case.pop(key))
        case['trace'] = [[int(i), float(v)] for i, v in
                         re.findall(r'Iteration (\d+): error is ([0-9.e+-]+)', path.read_text())]
        del case['metrics']['overlap']
        return {**ref, **case}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sample', nargs='?', choices=SAMPLES, default='Oaxaca')
    print(json.dumps(reference(parser.parse_args().sample), indent=2))
