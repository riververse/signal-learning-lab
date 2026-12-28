"""Escape and render Horizon records as a script-free bilingual issue."""
from datetime import datetime, timezone, timedelta
from html import escape
from pathlib import Path
import re
from urllib.parse import urlsplit

BEIJING = timezone(timedelta(hours=8))
HERE = Path(__file__).resolve().parent
LABELS = {
    'embedded': ('嵌入式工程', 'Embedded systems'),
    'dev': ('AI 编程工具', 'AI coding tools'),
    'other': ('其他', 'Other'),
}


def esc(value):
    return escape(str(value), quote=True)


def pair(zh, en):
    return f'<span lang="zh-CN">{esc(zh)}</span><span lang="en">{esc(en)}</span>'


def source_link(href, label):
    href = str(href).strip()
    try:
        parts = urlsplit(href)
        if (parts.scheme.lower() not in ('https', 'http') or not parts.hostname
                or parts.username is not None or '\\' in href or re.search(r'[\x00-\x20\x7f]', href)):
            return ''
    except ValueError:
        return ''
    return (f'<a href="{esc(href)}" target="_blank" rel="noopener noreferrer">'
            f'{esc(label or parts.hostname)}<span aria-hidden="true"> ↗</span></a>')


def article_body(row, lang):
    pieces = [f'<div lang="{lang}"><h2>{esc(row["title"])}</h2>']
    if row.get('summary'):
        pieces.append(f'<p>{esc(row["summary"])}</p>')
    for heading, content in row.get('notes', []):
        pieces.append(f'<div class="note"><h3>{esc(heading)}</h3><p>{esc(content)}</p></div>')
    links = ''.join(source_link(href, label) for href, label in row.get('links', []))
    if links:
        pieces.append(f'<div class="sources"><span>{"来源" if lang=="zh-CN" else "Sources"}</span>{links}</div>')
    return ''.join(pieces) + '</div>'


def render(zh, en, total, day, hours, editor=False):
    """Render lists of matching dicts with group, score, title, summary, notes, links."""
    if len(zh) != len(en) or any(z['group'] != e['group'] for z, e in zip(zh, en)):
        raise ValueError('两种语言的稿件不匹配，请分别查看 Markdown 源文件。')
    body, toc = [], []
    topics = []
    for i, (z, e) in enumerate(zip(zh, en), 1):
        topic = z['group'] if z['group'] in LABELS else 'other'
        topics.append(topic)
        label = pair(*LABELS[topic])
        score = str(z['score']).removesuffix('.0')
        body.extend([
            f'<article id="story-{i}" class="{topic}">',
            f'<div class="meta"><b>{label}</b><span>{pair("模型评分", "Model score")} <strong>{esc(score)}</strong>/10</span></div>',
            article_body(z, 'zh-CN'), article_body(e, 'en'), '</article>'])
        toc.append(f'<li class="{topic}"><a href="#story-{i}">{pair(z["title"], e["title"])}</a></li>')
    if not zh:
        body.append('<p class="empty">'+pair('本期没有达到评分门槛的条目。','No item met the score threshold.')+'</p>')
    filters = []
    for name in dict.fromkeys(topics):
        filters.append(f'<label for="f-{name}">{pair(*LABELS[name])}</label>')
    fields = {
        'DAY':esc(day),
        'STATS':pair(f'{"近 7 天" if hours == 168 else "近 24 小时"}共 {total} 条，精选 {len(zh)} 条',
                     f'{len(zh)} picks from {total} items in {hours//24} days' if hours>24 else f'{len(zh)} picks from {total} items in 24 hours'),
        'ARTICLES':'\n'.join(body),
        'TOC':'\n'.join(toc),
        'RADIOS':''.join(f'<input type="radio" id="f-{k}" name="topic">' for k in dict.fromkeys(topics)) if len(filters)>1 else '',
        'FILTERS':''.join(filters) if len(filters)>1 else '',
        'HIDEFILTER':'hidden' if len(filters)<2 else '',
        'HIDETOC':'hidden' if not toc else '',
        'MODE':pair('模型筛选后，已对照原文校订。文中的实验建议供你自行验证。',
                    'Selected by the model and checked against the sources. Suggested tests are for you to try.')
               if editor else pair('Horizon 自动选题，AI 生成双语摘要。请以原文为准，实验建议尚未验证。',
                                   'Selected by Horizon and summarized by AI. Verify key details at the source. Suggested tests are unverified.'),
    }
    template = (HERE / 'reader_template.html').read_text(encoding='utf-8')
    return re.sub(r'@@([A-Z]+)@@', lambda m:fields[m.group(1)], template)



def with_audit(markup, audit):
    # Publish aggregate statistics only. Unselected feed text stays off the site.
    stamp = datetime.fromisoformat(audit['generated_at']).astimezone(BEIJING).strftime('%m-%d %H:%M')
    n = int(audit['model_inputs'])
    old = audit['hours'] == 168
    heading = pair('本期怎么选的', 'Selection details')
    explanation = pair(
        f'北京时间 {stamp} 开始抓取。合并重复链接、排除无关标题及重复版本后，模型评估了 {n} 条候选。两个栏目按分数各取相同数量，分数表示相关性。'
        + ('近 24 小时的合格稿件不足，补选近 7 天未刊登的内容，来源处标有“回顾”。' if old else ''),
        f'Collection started at {stamp} Beijing time. After filtering and merging, {n} candidates went to the model. Scores reflect relevance. Both sections have equal space.'
        + (' Items older than 24 hours come from the previous seven days and are marked Earlier.' if old else ''))
    return markup.replace('<footer>', f'<details class="audit"><summary>{heading}</summary><p>{explanation}</p></details><footer>', 1)
