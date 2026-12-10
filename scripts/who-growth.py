#!/usr/bin/env python3
"""Gera web/who-growth.json a partir das planilhas oficiais da OMS (só biblioteca padrão).

Uso: python3 scripts/who-growth.py PASTA_DAS_PLANILHAS

A pasta precisa ter as 6 planilhas "expanded tables" de percentis dos WHO Child Growth Standards
(https://www.who.int/tools/child-growth-standards/standards):
  wfa-girls-percentiles-expanded-tables.xlsx   wfa-boys-percentiles-expanded-tables.xlsx
  lhfa-girls-percentiles-expanded-tables.xlsx  lhfa-boys-percentiles-expanded-tables.xlsx
  hcfa-girls-percentiles-expanded-tables.xlsx  hcfa-boys-percentiles-expanded-tables.xlsx
Cada uma traz L, M e S por dia de idade; o app usa os dias 0 a 730 (até 2 anos).
"""
import datetime, json, os, sys, zipfile
import xml.etree.ElementTree as ET

DAYS = 731
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
URL = 'https://www.who.int/tools/child-growth-standards/standards'


def rows(path):
    z = zipfile.ZipFile(path)
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).iter(NS + 'si'):
            shared.append(''.join(t.text or '' for t in si.iter(NS + 't')))
    sheet = sorted(n for n in z.namelist() if n.startswith('xl/worksheets/sheet'))[0]
    for r in ET.fromstring(z.read(sheet)).iter(NS + 'row'):
        out = []
        for c in r.iter(NS + 'c'):
            v = c.find(NS + 'v')
            out.append(None if v is None else shared[int(v.text)] if c.get('t') == 's' else v.text)
        yield out


def sig(x, n=5):
    return float(f'{x:.{n}g}')


def table(path):
    it = rows(path)
    head = next(it)
    if [h.strip() for h in head[1:4]] != ['L', 'M', 'S']:
        sys.exit(f'{path}: colunas inesperadas {head[:4]}')
    out = []
    for r in it:
        day = int(float(r[0]))
        if day >= DAYS:
            break
        if day != len(out):
            sys.exit(f'{path}: dia {day} fora de ordem')
        out.append([sig(float(r[1])), sig(float(r[2])), sig(float(r[3]))])
    if len(out) != DAYS:
        sys.exit(f'{path}: {len(out)} dias, esperados {DAYS}')
    return out


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    folder = sys.argv[1]
    data = {'source': 'WHO Child Growth Standards (2006), expanded tables (percentiles): L, M, S by day, 0-730 days',
            'url': URL, 'retrieved': datetime.date.today().isoformat(), 'days': DAYS}
    for ind in ('wfa', 'lhfa', 'hcfa'):
        data[ind] = {sex: table(os.path.join(folder, f'{ind}-{name}-percentiles-expanded-tables.xlsx'))
                     for sex, name in (('F', 'girls'), ('M', 'boys'))}
    dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'who-growth.json')
    with open(dest, 'w') as f:
        json.dump(data, f, separators=(',', ':'))
        f.write('\n')
    print(f'Gravado {os.path.normpath(dest)} ({os.path.getsize(dest) // 1024} KB)')


main()
