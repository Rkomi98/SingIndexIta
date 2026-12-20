"""Check the snapshot against independent raw-source aggregates."""
import csv
import json
import math
from collections import defaultdict
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'public/data'
data = json.loads((root / 'indicators.json').read_text())
metrics = {m['id']: m for m in data['metrics']}
assert len(metrics) == 8
observations = 0
for metric in metrics.values():
    assert metric['sources'] and metric['caveat']
    for series in metric['series']:
        points = series['points']
        assert len(points) >= 2
        assert [p['period'] for p in points] == sorted(set(p['period'] for p in points))
        for p in points:
            assert math.isfinite(p['value']) and p['value'] >= 0
            assert metric['sources'][p.get('source', 0)]['url'].startswith('https://')
        observations += len(points)
    rows = list(csv.DictReader((root / (metric['id'] + '.csv')).open()))
    assert len(rows) == sum(len(s['points']) for s in metric['series'])

# Reconcile complete sums from raw source files, without the data builder.
students = defaultdict(int)
for r in csv.DictReader((root / 'raw/mur-classi.csv').open(encoding='cp1252'), delimiter=';'):
    if r['ClasseNUMERO'] in ('L-31', '26') and r['AnnoA'] >= '2010':
        students[r['AnnoA']] += int(r['Immatricolati'])
assert {p['period']: p['value'] for p in metrics['universita']['series'][0]['points']} == dict(students)
pushes = [r for r in csv.DictReader((root / 'raw/github-pushes.csv').open()) if r['iso2_code'] == 'IT']
assert sum(int(r['git_pushes']) for r in pushes) == sum(p['value'] for p in metrics['software']['series'][0]['points'])
papers = json.loads((root / 'raw/openalex.json').read_text())
assert sum(r['count'] for r in papers['group_by']) == sum(p['value'] for p in metrics['ricerca']['series'][0]['points'])
assert not any(p['period'] == '2022' for p in metrics['adozione']['series'][0]['points'])
assert len(metrics['domanda']['series'][0]['points']) == 4
assert metrics['domanda']['series'][0]['points'][1]['flag'] == 'break'
assert metrics['universita']['series'][0]['points'][-1]['value'] == 9872
print(f'Validated {len(metrics)} indicators, {observations} observations, 8 CSV files and raw-source reconciliation.')
