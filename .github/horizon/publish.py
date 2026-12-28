"""Render validated, immutable bilingual issues into the existing branch-based site."""
from datetime import date, datetime
from html import unescape
import json
from pathlib import Path
import re
import sys

from build_reader import BEIJING, esc, render, source_link, with_audit

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / 'start/radar'


def check(data):
    day = date.fromisoformat(data['day'])
    if day.isoformat() != data['day'] or day > datetime.now(BEIJING).date():
        raise ValueError('Invalid edition date')
    zh, en = data['zh'], data['en']
    if len(zh) not in (2, 4) or len(zh) != len(en):
        raise ValueError('Expected two or four bilingual stories')
    n = len(zh) // 2
    if [i['group'] for i in zh] != ['embedded']*n + ['dev']*n:
        raise ValueError('Both subjects must have equal space')
    if len({i['links'][0][0] for i in zh}) != len(zh):
        raise ValueError('Repeated headline URL')
    for z,e in zip(zh,en):
        if ([p[0] for p in z['links']] != [p[0] for p in e['links']] or
                z['group'] != e['group'] or z['score'] != e['score'] or
                not 6 <= float(z['score']) <= 10):
            raise ValueError('Source, score or group mismatch')
        for row in (z,e):
            if not row['title'].strip() or not row['summary'].strip():
                raise ValueError('Title or summary missing')
            if not all(source_link(url, label) for url,label in row['links']):
                raise ValueError('Invalid URL')
    if (data['hours'] not in (24,168) or data['total'] != data['audit']['fetched']
            or not len(zh) <= data['audit']['model_inputs'] <= data['total']):
        raise ValueError('Inconsistent selection counts')
    start = datetime.fromisoformat(data['audit']['generated_at'])
    if start.astimezone(BEIJING).date() != day:
        raise ValueError('Inconsistent clock')


def archive(folder):
    pages = sorted(folder.glob('????-??-??.html'), reverse=True)
    sections = []
    month = ''
    for page in pages:
        if not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}\.html',page.name):
            continue
        new_month = page.stem[:7]
        if month != new_month:
            if month:
                sections.append('</details>')
            opened = ' open' if not month else ''
            month = new_month
            sections.append(f'<details{opened}><summary>{month[:4]} 年 {int(month[5:])} 月</summary>')
        source = page.read_text(encoding='utf-8')
        titles = re.findall(r'<div lang="zh-CN"><h2>([^<]+)</h2>',source)
        if len(titles) not in (2,4):
            raise ValueError('Incomplete archive issue: '+page.name)
        links = ''.join(f'<li class="{"embedded" if i<len(titles)//2 else "dev"}"><a href="{page.name}#story-{i+1}">{esc(unescape(t))}</a></li>' for i,t in enumerate(titles))
        sections.append(f'<section><h2><a href="{page.name}">{page.stem} ↗</a></h2><ul>{links}</ul></section>')
    template = Path(__file__).with_name('archive_template.html').read_text(encoding='utf-8')
    (folder/'archive.html').write_text(template.replace('@@ISSUES@@','\n'.join(sections)+'</details>'),encoding='utf-8')
    (folder/'index.html').write_bytes(pages[0].read_bytes())


def publish(data, folder=DEST, edited=False):
    check(data)
    filename = folder / (data['day']+'.html')
    if filename.exists():
        return
    page = render(data['zh'],data['en'],int(data['total']),data['day'],data['hours'],editor=edited)
    page = with_audit(page,data['audit'])
    if page.count('<article id=') != len(data['zh']) or '<script' in page.lower():
        raise ValueError('Invalid HTML')
    filename.write_text(page,encoding='utf-8')
    archive(folder)


if __name__ == '__main__':
    source = Path(sys.argv[1])
    if source.is_symlink() or source.stat().st_size > 4_000_000:
        raise ValueError('Unexpected artifact')
    publish(json.loads(source.read_text(encoding='utf-8')))
