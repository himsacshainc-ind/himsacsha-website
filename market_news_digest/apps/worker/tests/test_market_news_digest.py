from datetime import timedelta

import mistralai.workflows as workflows
import pytest
from mistralai.workflows.testing import create_test_worker

from worker.workflows.market_news_digest import (
    Headline,
    MarketNewsDigest,
    _parse_rss,
    _to_simple_html,
)

WORKFLOW_EXECUTION_TIMEOUT = timedelta(seconds=10)

SAMPLE_RSS = """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>Google News</title>
  {items}
</channel></rss>"""


def _rss_with_items(count: int) -> str:
    items = []
    for index in range(count):
        items.append(
            "<item>"
            f"<title>Headline {index}</title>"
            f"<link>https://example.com/{index}</link>"
            "<pubDate>Mon, 01 Jan 2026 10:00:00 +0000</pubDate>"
            '<source url="https://example.com">Example</source>'
            "</item>"
        )
    return SAMPLE_RSS.format(items="\n".join(items))


def test_parse_rss_extracts_fields() -> None:
    headlines = _parse_rss(_rss_with_items(2), "venture capital India")
    assert len(headlines) == 2
    assert headlines[0].title == "Headline 0"
    assert headlines[0].link == "https://example.com/0"
    assert headlines[0].source == "Example"
    assert headlines[0].topic == "venture capital India"
    assert headlines[0].published == "2026-01-01T10:00:00+00:00"


def test_parse_rss_limits_results() -> None:
    headlines = _parse_rss(_rss_with_items(12), "global financial markets")
    assert len(headlines) == 8
    assert headlines[7].title == "Headline 7"


def test_parse_rss_skips_items_without_link() -> None:
    feed = SAMPLE_RSS.format(
        items="<item><title>Only a title</title></item>"
        "<item><title>With link</title><link>https://example.com/ok</link></item>"
    )
    headlines = _parse_rss(feed, "India business policy")
    assert len(headlines) == 1
    assert headlines[0].title == "With link"


def test_parse_rss_keeps_raw_date_on_unparseable_pubdate() -> None:
    feed = SAMPLE_RSS.format(
        items="<item><title>T</title><link>https://example.com/1</link>"
        "<pubDate>not-a-date</pubDate></item>"
    )
    headlines = _parse_rss(feed, "topic")
    assert headlines[0].published == "not-a-date"


def test_to_simple_html_renders_and_escapes() -> None:
    result = _to_simple_html("# Title\n\n- <b>bold</b> item\nplain line")
    assert "<h1>Title</h1>" in result
    assert "<li>&lt;b&gt;bold&lt;/b&gt; item</li>" in result
    assert "<p>plain line</p>" in result


@workflows.activity(
    name="mnd-fetch-topic-headlines",
    start_to_close_timeout=timedelta(seconds=5),
    retry_policy_max_attempts=1,
)
async def fake_fetch_topic_headlines(topic: str) -> list[Headline]:
    return [
        Headline(
            topic=topic,
            title=f"{topic} headline",
            link="https://example.com/news",
            source="Example",
            published="2026-01-01T00:00:00+00:00",
        )
    ]


@workflows.activity(
    name="mnd-build-digest",
    start_to_close_timeout=timedelta(seconds=5),
    retry_policy_max_attempts=1,
)
async def fake_build_digest(headlines: list[Headline], topics: list[str]) -> str:
    return f"# Market news digest\n\n- {len(headlines)} headlines across {len(topics)} topics"


@workflows.activity(
    name="mnd-send-digest-email",
    start_to_close_timeout=timedelta(seconds=5),
    retry_policy_max_attempts=1,
)
async def fake_send_digest_email(
    recipient: str, subject: str, digest_markdown: str
) -> str | None:
    return "msg-123"


@pytest.mark.asyncio
async def test_digest_dry_run_skips_email(temporal_env) -> None:
    async with create_test_worker(
        temporal_env,
        workflows=[MarketNewsDigest],
        activities=[fake_fetch_topic_headlines, fake_build_digest],
    ):
        result = await temporal_env.client.execute_workflow(
            "market-news-digest",
            {"dry_run": True},
            id="test-digest-dry-run",
            task_queue="test-task-queue",
            execution_timeout=WORKFLOW_EXECUTION_TIMEOUT,
        )
    assert result["dry_run"] is True
    assert result["email_sent"] is False
    assert result["email_message_id"] is None
    assert result["headline_count"] == 4
    assert "4 headlines across 4 topics" in result["digest_markdown"]


@pytest.mark.asyncio
async def test_digest_sends_email(temporal_env) -> None:
    async with create_test_worker(
        temporal_env,
        workflows=[MarketNewsDigest],
        activities=[
            fake_fetch_topic_headlines,
            fake_build_digest,
            fake_send_digest_email,
        ],
    ):
        result = await temporal_env.client.execute_workflow(
            "market-news-digest",
            {"dry_run": False, "recipient": "digest@example.com"},
            id="test-digest-email",
            task_queue="test-task-queue",
            execution_timeout=WORKFLOW_EXECUTION_TIMEOUT,
        )
    assert result["dry_run"] is False
    assert result["email_sent"] is True
    assert result["email_message_id"] == "msg-123"
