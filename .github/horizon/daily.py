"""Generate one balanced, bilingual Horizon issue. Writes JSON only, never publishes."""
import argparse
import asyncio
from collections import Counter
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re

from build_reader import BEIJING, source_link
from engineering import EngineeringDigest, shortlist, tool_name
from src.processing.content import select_content
from src.processing.deduplication import deduplication_url_key
from src.processing.filtering import score_of
from src.scrapers.base import URL_IS_FALLBACK_KEY
from src.storage.manager import StorageManager

TOPICS = ("embedded", "dev")
LANGUAGES = ("zh", "en")
DAY = timedelta(days=1)


def url_key(url):
    """Normalize tracking tags, fragments and GitHub release mirrors across days."""
    _, _, _, host, port, path, query = deduplication_url_key(url)
    if host == "github.com":
        path = re.sub(r"/releases/tag/(?:desktop-|cli-)?v?(\d+\.\d+\.\d+)$", r"/releases/tag/\1", path)
    return host, port, path, query


class ArchiveLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.seen = set()

    def handle_starttag(self, tag, attrs):
        href = dict(attrs).get("href")
        if tag == "a" and href and source_link(href, ""):
            self.seen.add(url_key(href))


def history_links(directory):
    links = ArchiveLinks()
    for page in sorted(directory.glob("????-??-??.html"), reverse=True)[:14]:
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}\.html", page.name) and not page.is_symlink():
            links.feed(page.read_text(encoding="utf-8"))
            links.close()
            links.reset()
    return links.seen


def valid(item, seen):
    url = str(item.url)
    if len(url) > 400 or not source_link(url, "") or item.metadata.get(URL_IS_FALLBACK_KEY):
        return "原文链接不可用"
    if url_key(url) in seen:
        return "近期已刊登或重复链接"
    if not (item.content or "").strip() and not any(c.text.strip() for c in item.comments):
        return "仅有标题"
    return None


def diverse(items):
    """Keep the first ranked story per named coding tool across both time windows."""
    used = set()
    for item in items:
        name = tool_name(item)
        if name and name in used:
            continue
        if name:
            used.add(name)
        yield item


def balanced(items):
    items = list(diverse(items))
    groups = [[i for i in items if i.profile == topic] for topic in TOPICS]
    count = min(2, *(len(group) for group in groups))
    return [i for group in groups for i in group[:count]]


def candidates(pool, topics, limit):
    """Newest items first, one per source before additional items from that source."""
    picked = []
    for topic in topics:
        counts = Counter()
        ranked = []
        for item in pool:
            if item.profile != topic:
                continue
            source = item.metadata.get("feed_name", item.source_type.value)
            ranked.append((counts[source], item))
            counts[source] += 1
        picked.extend(i for _, i in sorted(ranked, key=lambda pair: pair[0])[:limit])
    return picked


def render_row(item, lang, cutoff):
    """Only typed upstream fields are used. URLs always come from the collector."""
    artifact = item.processing.artifacts[lang]
    published = item.published_at.astimezone(BEIJING)
    review = published < cutoff
    source = item.metadata.get("feed_name") or ("原文" if lang == "zh" else "Source")
    prefix = ("回顾 · " if lang == "zh" else "Earlier · ") if review else ""
    links = [(str(item.url), f"{prefix}{source} · {published:%Y-%m-%d}")]
    talk = item.metadata.get("discussion_url")
    if talk and talk != str(item.url) and source_link(talk, ""):
        links.append((talk, "社区讨论" if lang == "zh" else "Discussion"))
    summary = next(b.content.strip() for b in artifact.blocks if b.primary)
    notes = [(b.title.strip(), b.content.strip()) for b in artifact.blocks if not b.primary]
    title = artifact.title.strip()
    tool = tool_name(item)
    if tool and tool not in title.lower():
        title = f"{source} · {title}" if tool in source.lower() else item.title
    return dict(group=item.profile, score=score_of(item), title=title, summary=summary,
                notes=notes, links=links, published=published.isoformat(), review=review)


def translated(item):
    for lang in LANGUAGES:
        artifact = item.processing.artifacts.get(lang)
        if not artifact or not artifact.title.strip() or not any(
                b.primary and b.content.strip() for b in artifact.blocks):
            return False
    return True


class DailyDigest(EngineeringDigest):
    async def rank(self, batch, rows):
        if not batch:
            return []
        for item in batch:
            # Leave room for the system prompt and the response in the local context.
            item.content = select_content(item.content or "", 1600, "head-middle-tail")
            item.comments = [c.model_copy(update={"text": c.text[:240]}) for c in item.comments[:3]]
        await self.analyzer.analyze_batch(batch)
        for item in batch:
            row = rows[id(item)]
            if score_of(item) < 0:
                row["result"] = "评分失败"
                continue
            row["score"] = score_of(item)
            row["result"] = "同题合并或栏目名额已满" if self.passes_profile_filter(item) else "未达分数门槛"
            analysis = item.processing.analysis
            analysis.tags = [s[:32] for s in analysis.tags[:3]]
            analysis.summary = analysis.summary[:240]
            analysis.reason = analysis.reason[:160]
        # Deduplicate on copies so a second source's comments never appear under
        # the first URL. Keep only the winner's evidence during enrichment.
        copies = [item.model_copy(deep=True) for item in batch]
        selected = await self.filter_items(copies, apply_balance=False, log=False)
        originals = {url_key(str(item.url)): item for item in batch}
        return [originals[url_key(str(i.url))] for i in selected.items]

    async def edition(self, now, seen):
        cutoff = now - DAY
        since = now - 7 * DAY
        report = await self.collector.fetch(since.astimezone(timezone.utc))
        if report.all_failed:
            raise RuntimeError("全部信息源均抓取失败。")
        raw = [i for i in report.items if since <= i.published_at <= now]
        items = sorted(self.merge_cross_source_duplicates(raw), key=lambda i: i.published_at, reverse=True)
        for i in items:
            i.title = " ".join(i.title.split())[:180]
        pairs, audit = shortlist(items)
        rows = {id(i): row for i, row in pairs}
        pool = []
        for item, row in pairs:
            reason = valid(item, seen)
            if reason:
                row["result"] = reason
                continue
            seen.add(url_key(str(item.url)))
            row["result"] = "超出预筛名额"
            pool.append(item)

        # Feeds are downloaded only once. Older entries are scored only for
        # sections with fewer than two qualifying items in the 24-hour window.
        fresh = candidates([i for i in pool if i.published_at >= cutoff], TOPICS, 5)
        picks = list(diverse(await self.rank(fresh, rows)))
        need = [t for t in TOPICS if sum(i.profile == t for i in picks) < 2]
        used = {name for i in picks if (name := tool_name(i))}
        earlier = [i for i in pool if i.published_at < cutoff and tool_name(i) not in used]
        older = candidates(list(diverse(earlier)), need, 4)
        if older:
            picks.extend(await self.rank(older, rows))
        if (fresh or older) and not any(score_of(i) >= 0 for i in fresh + older):
            raise RuntimeError("候选全部评分失败。")
        chosen = balanced(picks)
        if not chosen:
            return None

        await self.enrich_items(chosen)  # EngineeringDigest applies guard_sources.
        complete = [i for i in chosen if translated(i)]
        for i in chosen:
            if not translated(i):
                rows[id(i)]["result"] = "双语正文不完整"
        final = balanced(complete)
        if not final:
            raise RuntimeError("无法组成双语完整的日报。")
        for item in final:
            rows[id(item)]["result"] = "入选"
        hours = 168 if older else 24
        if hours == 24:
            raw = [i for i in raw if i.published_at >= cutoff]
            audit = [r for r in audit if datetime.fromisoformat(r["published"]) >= cutoff]
        details = dict(generated_at=now.isoformat(), fetched=len(raw), after_url_merge=len(audit),
                       model_inputs=len(fresh) + len(older), hours=hours, items=audit)
        result = dict(day=now.date().isoformat(), hours=hours, total=len(raw), audit=details)
        for lang in LANGUAGES:
            result[lang] = [render_row(i, lang, cutoff) for i in final]
        return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--history", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    now = datetime.now(BEIJING)
    if args.out.exists():
        parser.error("--out must point to a fresh staging file")
    if (args.history / f"{now:%Y-%m-%d}.html").exists():
        print("今日已有日报，保留原稿。")
        return
    store = StorageManager()
    config = store.load_config()
    if (config.ai.base_url != "http://127.0.0.1:18087/v1" or
            set(config.ai.languages) != set(LANGUAGES)):
        raise RuntimeError("请检查本地模型地址和双语设置。")
    result = asyncio.run(DailyDigest(config, store).edition(now, history_links(args.history)))
    if result is None:
        print("近七日没有足够的未刊登条目，保留上一期。")
        return
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, ensure_ascii=False, allow_nan=False), encoding="utf-8")
    print(f"已生成 {result['day']} 的双语日报，每栏 {len(result['zh']) // 2} 条。")


if __name__ == "__main__":
    main()
