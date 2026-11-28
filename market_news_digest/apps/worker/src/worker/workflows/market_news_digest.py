"""Daily market news digest for Himsacsha Ventures Pvt Ltd."""

import html
import json
import xml.etree.ElementTree as ET
from datetime import timedelta
from email.utils import parsedate_to_datetime
from urllib.parse import quote

import mistralai.workflows as workflows
import pydantic
from mistralai.workflows import Depends
from mistralai.workflows.plugins.mistralai import (
    ChatCompletionRequest,
    UserMessage,
    mistralai_chat_complete,
)
from mistralai.workflows.plugins.mistralai.connectors import (
    ToolCallClient,
    connector,
    uses_connectors,
)

gmail = connector("gmail")

DEFAULT_TOPICS = [
    "Indian startup ecosystem and funding news",
    "venture capital India",
    "India business and technology policy",
    "global financial markets",
]
DEFAULT_RECIPIENT = "himsacsha.inc@gmail.com"
GOOGLE_NEWS_RSS_URL = (
    "https://news.google.com/rss/search?q={query}&hl=en-IN&gl=IN&ceid=IN:en"
)
HEADLINES_PER_TOPIC = 8


class DigestRequest(pydantic.BaseModel):
    topics: list[str] = pydantic.Field(default_factory=lambda: list(DEFAULT_TOPICS))
    recipient: str = DEFAULT_RECIPIENT
    dry_run: bool = False


class Headline(pydantic.BaseModel):
    topic: str
    title: str
    link: str
    source: str
    published: str


class DigestResult(pydantic.BaseModel):
    digest_markdown: str
    headline_count: int
    topics: list[str]
    dry_run: bool
    email_sent: bool
    email_message_id: str | None = None


def _parse_rss(
    feed_xml: str, topic: str, limit: int = HEADLINES_PER_TOPIC
) -> list[Headline]:
    root = ET.fromstring(feed_xml)
    headlines: list[Headline] = []
    for item in root.iter("item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        if not title or not link:
            continue
        published_raw = (item.findtext("pubDate") or "").strip()
        try:
            published = parsedate_to_datetime(published_raw).isoformat()
        except (TypeError, ValueError):
            published = published_raw
        source = (item.findtext("source") or "").strip()
        headlines.append(
            Headline(
                topic=topic, title=title, link=link, source=source, published=published
            )
        )
        if len(headlines) >= limit:
            break
    return headlines


def _to_simple_html(markdown: str) -> str:
    lines: list[str] = []
    for line in markdown.splitlines():
        escaped = html.escape(line)
        if line.startswith("### "):
            lines.append(f"<h3>{escaped[4:]}</h3>")
        elif line.startswith("## "):
            lines.append(f"<h2>{escaped[3:]}</h2>")
        elif line.startswith("# "):
            lines.append(f"<h1>{escaped[2:]}</h1>")
        elif line.startswith("- "):
            lines.append(f"<li>{escaped[2:]}</li>")
        elif line.strip():
            lines.append(f"<p>{escaped}</p>")
    return "<html><body>" + "".join(lines) + "</body></html>"


@workflows.activity(
    name="mnd-fetch-topic-headlines",
    start_to_close_timeout=timedelta(seconds=20),
    retry_policy_max_attempts=3,
    retry_policy_backoff_coefficient=2.0,
)
async def fetch_topic_headlines(topic: str) -> list[Headline]:
    import httpx

    url = GOOGLE_NEWS_RSS_URL.format(query=quote(topic))
    try:
        async with httpx.AsyncClient(timeout=15, follow_redirects=True) as client:
            response = await client.get(url)
    except httpx.RequestError:
        raise workflows.WorkflowError("google_news_rss_unavailable") from None
    if response.status_code != 200:
        retryable = response.status_code in {429, 502, 503, 504}
        raise workflows.WorkflowError(
            f"google_news_rss_http_{response.status_code}",
            non_retryable=not retryable,
        )
    return _parse_rss(response.text, topic)


@workflows.activity(
    name="mnd-build-digest",
    start_to_close_timeout=timedelta(seconds=60),
)
async def build_digest(headlines: list[Headline], topics: list[str]) -> str:
    if not headlines:
        return "No recent headlines were found for the tracked topics."
    bullets = "\n".join(
        f"- [{item.title}]({item.link}) — {item.source or 'unknown source'}"
        f" ({item.published[:10]}) [topic: {item.topic}]"
        for item in headlines
    )
    prompt = (
        "You are a research analyst for Himsacsha Ventures Pvt Ltd, an India-based ventures firm.\n"
        "Write a concise executive briefing in Markdown from today's headlines below.\n"
        "Structure: a one-line overview, then '## Key themes' with 3-5 bullets, then\n"
        "'## Notable items' with the 5 most relevant headlines, each with a one-line\n"
        "'why it matters', then '## Watch list' with 2-3 things to monitor.\n"
        "Be factual: never state anything that is not supported by the headlines.\n"
        f"Tracked topics: {', '.join(topics)}.\n\n"
        f"Headlines:\n{bullets}"
    )
    request = ChatCompletionRequest(
        model="mistral-medium-latest",
        messages=[UserMessage(content=prompt)],
    )
    result = await mistralai_chat_complete(request)
    content = result.choices[0].message.content
    if not content:
        raise workflows.WorkflowError("empty_digest_completion", non_retryable=True)
    return content


@workflows.activity(
    name="mnd-send-digest-email",
    start_to_close_timeout=timedelta(seconds=30),
    retry_policy_max_attempts=1,
)
async def send_digest_email(
    recipient: str,
    subject: str,
    digest_markdown: str,
    client: ToolCallClient = Depends(gmail),
) -> str | None:
    result = await client.call_tool(
        tool_name="send_email",
        arguments={
            "to": [recipient],
            "subject": subject,
            "body": digest_markdown,
            "htmlBody": _to_simple_html(digest_markdown),
        },
    )
    for part in result.get("content") or []:
        if part.get("type") != "text":
            continue
        try:
            payload = json.loads(part["text"])
        except (ValueError, TypeError):
            continue
        message_id = payload.get("id") if isinstance(payload, dict) else None
        if message_id:
            return str(message_id)
    return None


@workflows.workflow.define(name="market-news-digest")
@uses_connectors(gmail)
class MarketNewsDigest:
    @workflows.workflow.entrypoint
    async def run(self, data: DigestRequest) -> DigestResult:
        headlines: list[Headline] = []
        for topic in data.topics:
            headlines.extend(await fetch_topic_headlines(topic))
        digest_markdown = await build_digest(headlines, data.topics)
        email_sent = False
        email_message_id = None
        if not data.dry_run and data.recipient:
            digest_date = workflows.workflow.now().strftime("%d %b %Y")
            subject = f"Himsacsha Ventures — market news digest, {digest_date}"
            email_message_id = await send_digest_email(
                data.recipient, subject, digest_markdown
            )
            email_sent = True
        return DigestResult(
            digest_markdown=digest_markdown,
            headline_count=len(headlines),
            topics=data.topics,
            dry_run=data.dry_run,
            email_sent=email_sent,
            email_message_id=email_message_id,
        )
