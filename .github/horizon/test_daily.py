"""Offline test with Horizon's real scoring, filtering, enrichment and renderer."""
from datetime import datetime, timedelta
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import AsyncMock

from build_reader import BEIJING, render, with_audit
from daily import DailyDigest, history_links, url_key
from src.models import ContentItem, Comment, SourceType
from src.scrapers.collector import FetchReport, SourceFetchOutcome
from src.storage.manager import StorageManager

NOW = datetime(2026, 12, 29, 7, 10, tzinfo=BEIJING)


def entry(topic, name, age=1, **kwargs):
    return ContentItem(id=name, source_type="rss", title=name, profile=topic,
                       content="A technical article", published_at=NOW - timedelta(hours=age),
                       url=f"https://example.org/{name}", **kwargs)


class FixtureModel:
    async def complete(self, *, system, user, **kwargs):
        if "news deduplication" in system:
            return '{"duplicates":[]}'
        if "content curator" in system:
            score = 4 if "low-score" in user else 10 if "older" in user else 8
            return json.dumps(dict(score=score, reason="test", summary="test"))
        if "broken" in user:
            return "{}"
        blocks = [dict(id=k, content=k, title=k) for k in ("summary", "practice", "discussion")]
        return json.dumps(dict(title="<script>untrusted</script>", blocks=blocks))


class TestDaily(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        store = StorageManager(temp.name, config_path="data/config.json")
        cfg = store.load_config()
        self.assertEqual(cfg.ai.base_url, "http://127.0.0.1:18087/v1")
        self.app = DailyDigest(cfg, store)
        self.app.ai_client = FixtureModel()

    async def issue(self, items):
        report = FetchReport([SourceFetchOutcome("RSS Feeds", "success", items)])
        self.app.collector.fetch = AsyncMock(return_value=report)
        return await self.app.edition(NOW, history_links(self.root))

    async def test_fresh_pairs_and_context_limit(self):
        items = [entry(topic, f"{topic}-{i}") for topic in ("embedded", "dev") for i in range(9)]
        data = await self.issue(items + [entry("dev", "older", 72)])
        self.assertEqual((data["day"], data["hours"], data["total"]), ("2026-12-29", 24, 18))
        self.assertEqual(data["audit"]["model_inputs"], 10)
        for lang in ("zh", "en"):
            self.assertEqual([r["group"] for r in data[lang]], ["embedded"] * 2 + ["dev"] * 2)
            self.assertTrue(all(len(row["notes"]) == 1 and not row["review"] for row in data[lang]))
        html = with_audit(render(data["zh"], data["en"], 18, data["day"], 24), data["audit"])
        self.assertNotIn("<script>", html)
        self.assertIn("&lt;script&gt;", html)
        self.assertEqual(html.count("<article "), 4)

    async def test_backfill_unseen_and_prefer_fresh(self):
        (self.root / "2026-12-28.html").write_text('<a href="https://example.org/old/?utm_medium=x#ref">x</a>')
        (self.root / "index.html").write_text('<a href="https://example.org/new">x</a>')
        data = await self.issue([entry("dev", "new"), entry("dev", "old"),
                                 entry("dev", "older", 140), entry("dev", "outside", 169),
                                 entry("embedded", "A"), entry("embedded", "B"),
                                 entry("embedded", "future", -1)])
        self.assertEqual(data["hours"], 168)
        self.assertEqual(data["total"], 5)
        self.assertEqual(data["audit"]["model_inputs"], 4)
        self.assertEqual([r["review"] for r in data["zh"]], [False, False, False, True])
        self.assertIn("回顾", data["zh"][-1]["links"][0][1])
        self.assertTrue(data["en"][-1]["links"][0][0].endswith("/older"))
        self.assertEqual(datetime.fromisoformat(data["zh"][-1]["published"]), NOW - timedelta(hours=140))

    async def test_one_each_or_keep_prior_issue(self):
        items = [entry("dev", "a"), entry("dev", "b"), entry("embedded", "low-score")]
        self.assertIsNone(await self.issue(items))
        data = await self.issue(items + [entry("embedded", "c")])
        self.assertEqual([r["group"] for r in data["zh"]], ["embedded", "dev"])

    async def test_partial_translation_never_publishes_lopsided(self):
        data = await self.issue([entry("dev", "broken"), entry("embedded", "a"),
                                 entry("dev", "b"), entry("embedded", "c")])
        for lang in ("zh", "en"):
            self.assertEqual([r["group"] for r in data[lang]], ["embedded", "dev"])
        self.assertEqual(sum(i["result"] == "入选" for i in data["audit"]["items"]), 2)

    async def test_hacker_news_link_only(self):
        item = entry("dev", "FastAPI adds MCP")
        item.source_type = SourceType.HACKERNEWS
        item.content = ""
        item.metadata["discussion_url"] = "https://news.ycombinator.com/item?id=1"
        self.assertIsNone(await self.issue([item, entry("embedded", "a")]))
        item.comments = [Comment(text="An opinion")]
        data = await self.issue([item, entry("embedded", "a")])
        row = data["zh"][-1]
        self.assertEqual(row["title"], item.title)
        self.assertEqual(len(row["links"]), 2)
        self.assertEqual(len(row["notes"]), 1)
        self.assertIn("未抓取", row["summary"])

    async def test_release_and_recap_do_not_repeat_one_tool(self):
        items = [entry('embedded','Sensor one'), entry('embedded','Sensor two'),
                 entry('dev','v99.0.1', metadata={'feed_name':'Qwen Code'}),
                 entry('dev','Qwen Code integration'),
                 entry('dev','Qwen Code release',age=30),
                 entry('dev','New Copilot integration',age=31)]
        items[2].content='Release notes describing concrete workflow improvements for AI tools.'
        data = await self.issue(items)
        tools = [r for r in data['zh'] if r['group']=='dev']
        self.assertEqual(len(tools),2)
        self.assertIn('Qwen Code',tools[0]['title'])
        self.assertIn('Copilot',tools[1]['title'])
        self.assertTrue(tools[1]['review'])

    def test_release_mirror_normalization(self):
        path = "https://github.com/example/project/releases/tag/"
        self.assertEqual(url_key(path+"v1.2.3"), url_key(path+"desktop-v1.2.3"))


if __name__ == "__main__":
    unittest.main()
