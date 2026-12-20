"""Build the published snapshot. --refresh re-downloads machine-readable sources.

Manual observations are transcribed in public/data/editorial.json with per-point
citations. No missing year is interpolated. Only complete calendar years are
included in OpenAlex. MUR dates denote the beginning of the academic year.
"""
import csv
import json
import subprocess
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'public/data/raw'
URLS = {
    'adoption.json': 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/isoc_eb_ai?geo=IT&geo=EU27_2020&indic_is=E_AI_TANY&size_emp=GE10&unit=PC_ENT&nace_r2=C10-S951_X_K',
    'employment.json': 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_a64_e?geo=IT&nace_r2=J62_J63&unit=THS_PER&na_item=EMP_DC&sinceTimePeriod=2010',
    'productivity.json': 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_lp_ulc?geo=IT&na_item=RLPR_HW&unit=I15&sinceTimePeriod=2010',
    'github-pushes.csv': 'https://raw.githubusercontent.com/github/innovationgraph/main/data/git_pushes.csv',
    'openalex.json': 'https://api.openalex.org/works?filter=institutions.country_code:it,publication_year:2010-2025,type:article&group_by=publication_year&per_page=200',
    'mur-classi.csv': 'https://dati-ustat.mur.gov.it/dataset/14aeb712-4665-4311-9e90-3e13639e8f50/resource/9bb0cf6d-1d4e-47f3-8ae9-0c665617b158/download/17_immatricolatixclasse.csv',
}
if '--refresh' in sys.argv:
    # Download to a temporary file. A failed transfer never overwrites a snapshot.
    for name, url in URLS.items():
        temp = RAW / (name + '.tmp')
        subprocess.run(['curl', '--fail', '--location', '--retry', '2', '--max-time', '90', '--silent', '--show-error', url, '-o', str(temp)], check=True)
        if name.endswith('.json'):
            parsed = json.loads(temp.read_text())
            if 'error' in parsed or not ('value' in parsed or 'group_by' in parsed):
                raise ValueError(f'Invalid response for {name}')
        temp.replace(RAW / name)

def load(name):
    return json.loads((RAW / name).read_text())

def eurostat(name, **filters):
    d = load(name)
    result = []
    for flat, value in d['value'].items():
        remainder = int(flat)
        keys = {}
        for dim, size in reversed(list(zip(d['id'], d['size']))):
            index = remainder % size
            remainder //= size
            keys[dim] = next(k for k, v in d['dimension'][dim]['category']['index'].items() if v == index)
        if all(keys[k] == v for k, v in filters.items()):
            point = {'period': keys['time'], 'value': value}
            status = d.get('status', {}).get(flat)
            if status:
                point['flag'] = status
            result.append(point)
    return sorted(result, key=lambda p: p['period'])

def source(label, name, url=None):
    return {'label': label, 'url': url or URLS[name], 'snapshot': '/data/raw/' + name}

metrics = []
def add(id, title, category, unit, decimals, frequency, question, description, caveat, sources, series, **extra):
    metrics.append(dict(id=id, title=title, category=category, unit=unit, decimals=decimals, frequency=frequency, question=question, description=description, caveat=caveat, sources=sources, series=series, **extra))

add('adozione', 'Imprese che utilizzano AI', 'Adozione', '%', 1, 'Annuale',
    'Quanto è entrata l’AI nelle imprese italiane?',
    'Quota di imprese con almeno 10 addetti che utilizzano almeno una delle tecnologie AI rilevate. Confronto con l’Unione europea a 27 Paesi.',
    'Il perimetro esclude diversi settori e le imprese sotto i 10 addetti. La definizione delle tecnologie rilevate evolve. Il 2022 manca nella serie e viene mostrato come intervallo senza osservazioni. La serie armonizzata scaricata arriva al 2025.',
    [source('Eurostat · isoc_eb_ai', 'adoption.json')],
    [{'name': 'Italia', 'points': eurostat('adoption.json', geo='IT')}, {'name': 'UE 27', 'points': eurostat('adoption.json', geo='EU27_2020')}])

editorial = json.loads((ROOT / 'public/data/editorial.json').read_text())
add('mercato', 'Il mercato italiano dell’AI', 'Adozione', 'mln €', 0, 'Annuale',
    'Quanto si investe in soluzioni di intelligenza artificiale?',
    'Valore del mercato italiano dell’Artificial Intelligence stimato dall’Osservatorio Artificial Intelligence del Politecnico di Milano. Valori a prezzi correnti.',
    'Stime di mercato trascritte dai comunicati annuali. Il perimetro include l’export dei fornitori italiani. Gli importi sono nominali e non misurano il rendimento degli investimenti. Sono riportati solo gli anni verificati.',
    editorial['market']['sources'], [{'name': 'Italia', 'points': editorial['market']['points']}], collection='Trascrizione da comunicati')

add('occupazione', 'Occupati nei servizi informatici', 'Lavoro', 'mila persone', 1, 'Annuale',
    'Come cambia l’occupazione nel settore del software?',
    'Occupazione interna totale nelle attività di programmazione, consulenza informatica e servizi d’informazione. Conti nazionali, NACE Rev. 2 J62–J63.',
    'Comprende dipendenti e autonomi del settore. Non identifica gli sviluppatori impiegati in altri settori, né consente un’analisi per età. Fonte Eurostat al posto delle tavole INPS per disporre di una serie scaricabile omogenea.',
    [source('Eurostat · nama_10_a64_e', 'employment.json')], [{'name': 'Italia', 'points': eurostat('employment.json')}])

add('domanda', 'Domanda di tecnici informatici', 'Lavoro', 'entrate', 0, 'Gennaio di ogni anno',
    'Le imprese cercano più o meno tecnici informatici?',
    'Entrate programmate a gennaio per tecnici informatici, telematici e delle telecomunicazioni, secondo il Sistema Informativo Excelsior.',
    'Confronto tra i soli mesi di gennaio, senza destagionalizzazione. Sono previsioni delle imprese, non assunzioni effettive. Serie breve. Il passaggio da CP2011 a CP2021 nel 2024 limita il confronto. Valori arrotondati alle decine.',
    editorial['demand']['sources'], [{'name': 'Italia', 'points': editorial['demand']['points']}], collection='Trascrizione da bollettini', shortHistory=True)

students = defaultdict(int)
for row in csv.DictReader((RAW / 'mur-classi.csv').open(encoding='cp1252'), delimiter=';'):
    # L-31 plus its predecessor class 26. Excludes information engineering L-8.
    if row['ClasseNUMERO'] in ('L-31', '26') and int(row['AnnoA'][:4]) >= 2010:
        students[row['AnnoA']] += int(row['Immatricolati'])
assert students, 'No computer science students found'
add('universita', 'Immatricolati in informatica', 'Formazione', 'studenti', 0, 'Anno accademico',
    'Gli studenti continuano a scegliere informatica?',
    'Prime immatricolazioni nelle classi Scienze e tecnologie informatiche L-31 e precedente classe 26. Somma di uomini e donne per anno accademico.',
    'L’anno sull’asse indica l’inizio dell’anno accademico. Il dato non include ingegneria informatica e non conta tutti gli iscritti. Gli anni più recenti possono essere aggiornati dal MUR.',
    [source('MUR · Immatricolati per classe', 'mur-classi.csv')], [{'name': 'Italia', 'points': [{'period': k, 'value': v} for k, v in sorted(students.items())]}])

add('produttivita', 'Produttività per ora lavorata', 'Economia', 'indice 2015 = 100', 1, 'Annuale',
    'Produciamo più valore per ogni ora di lavoro?',
    'Produttività reale del lavoro per ora lavorata, totale economia italiana. Indice con base 2015 uguale a 100.',
    'Misura aggregata influenzata dal ciclo economico, dalla composizione settoriale e da molte altre cause. Non permette di isolare il contributo dell’AI. La fonte segnala una discontinuità statistica nel 2010.',
    [source('Eurostat · nama_10_lp_ulc', 'productivity.json')], [{'name': 'Italia', 'points': eurostat('productivity.json')}])

pushes = [{'period': r['year'] + '-Q' + r['quarter'], 'value': int(r['git_pushes'])} for r in csv.DictReader((RAW / 'github-pushes.csv').open()) if r['iso2_code'] == 'IT']
add('software', 'Attività degli sviluppatori su GitHub', 'Software', 'push', 0, 'Trimestrale',
    'Sta aumentando l’attività di sviluppo software?',
    'Numero di git push effettuati su GitHub da sviluppatori localizzati in Italia, per trimestre. Un push può contenere più commit.',
    'La localizzazione segue la metodologia di GitHub. Un aumento dei push non equivale a un aumento di qualità o produttività. L’attività della piattaforma non rappresenta tutto il software prodotto in Italia.',
    [source('GitHub · Innovation Graph', 'github-pushes.csv', 'https://innovationgraph.github.com/economies/it')], [{'name': 'Italia', 'points': sorted(pushes, key=lambda p: p['period'])}])

papers = sorted([{'period': r['key'], 'value': r['count']} for r in load('openalex.json')['group_by']], key=lambda p: p['period'])
add('ricerca', 'Articoli con affiliazioni italiane', 'Ricerca', 'articoli', 0, 'Annuale',
    'Come evolve il volume della ricerca italiana?',
    'Articoli indicizzati in OpenAlex con almeno un’affiliazione istituzionale italiana. Conteggio intero del lavoro, anche nelle collaborazioni internazionali.',
    'La copertura di OpenAlex e le attribuzioni delle affiliazioni cambiano nel tempo. Sono esclusi gli altri tipi di pubblicazione e l’anno solare in corso. Il numero di articoli non misura la qualità scientifica né l’uso dell’AI.',
    [source('OpenAlex · Works API', 'openalex.json')], [{'name': 'Italia', 'points': papers}])

out = {'collectedAt': '2026-12-20', 'generatedAt': datetime.now(timezone.utc).isoformat(), 'metrics': metrics}
(ROOT / 'public/data/indicators.json').write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n')
for metric in metrics:
    with (ROOT / 'public/data' / (metric['id'] + '.csv')).open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['serie', 'periodo', 'valore', 'unita', 'flag', 'fonte'])
        for series in metric['series']:
            for p in series['points']:
                url = metric['sources'][p.get('source', 0)]['url']
                writer.writerow([series['name'], p['period'], p['value'], metric['unit'], p.get('flag', ''), url])
print('Built', len(metrics), 'indicators,', sum(len(s['points']) for m in metrics for s in m['series']), 'observations')
