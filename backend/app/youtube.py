"""Small, stateless YouTube search adapter. Playback never passes through here."""

from dataclasses import dataclass
from datetime import datetime
from html import unescape
import re

import httpx

SEARCH_URL = "https://youtube.googleapis.com/youtube/v3/search"


@dataclass(frozen=True)
class Video:
    id: str
    title: str
    channel: str
    published: str
    thumbnail: str


@dataclass(frozen=True)
class Results:
    items: list[Video]
    next: str | None
    previous: str | None


class SearchError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def token(value: object) -> str | None:
    return value if isinstance(value, str) and 0 < len(value) <= 512 else None


def parse_results(payload: object) -> Results:
    if not isinstance(payload, dict) or not isinstance(payload.get("items"), list):
        raise SearchError(502, "YouTube returned an unexpected response.")
    items = []
    for row in payload["items"]:
        try:
            video_id = row["id"]["videoId"]
            snippet = row["snippet"]
            title, channel, published = (
                snippet["title"], snippet["channelTitle"], snippet["publishedAt"]
            )
            if not re.fullmatch(r"[a-zA-Z0-9_-]{11}", video_id):
                continue
            if not all(isinstance(s, str) and s for s in (title, channel, published)):
                continue
            datetime.fromisoformat(published)
            images = snippet["thumbnails"]
            thumbnail = (images.get("high") or images["medium"])["url"]
            if not thumbnail.startswith("https://i.ytimg.com/"):
                continue
            items.append(Video(video_id, unescape(title), channel, published, thumbnail))
        except (KeyError, TypeError, AttributeError, ValueError):
            continue
    return Results(items, token(payload.get("nextPageToken")), token(payload.get("prevPageToken")))


async def search(client: httpx.AsyncClient, key: str, query: str, page: str | None) -> Results:
    query = query.strip()
    if not 1 <= len(query) <= 120 or (page is not None and not token(page)):
        raise SearchError(400, "Check the search text and page.")
    if not key:
        raise SearchError(503, "Search needs a YouTube API key on the server.")
    params = {
        "part": "snippet",
        "type": "video",
        "videoEmbeddable": "true",
        "maxResults": "12",
        "q": query,
        "fields": "nextPageToken,prevPageToken,items(id/videoId,snippet(title,channelTitle,publishedAt,thumbnails))",
    }
    if page:
        params["pageToken"] = page
    try:
        response = await client.get(SEARCH_URL, params=params, headers={"X-Goog-Api-Key": key})
        if response.status_code in (403, 429):
            raise SearchError(503, "YouTube search is unavailable. Check API access and quota.")
        if response.status_code == 400:
            raise SearchError(400, "YouTube rejected this search. Try a new query.")
        response.raise_for_status()
        return parse_results(response.json())
    except httpx.TimeoutException:
        raise SearchError(504, "YouTube took too long to respond.") from None
    except (httpx.HTTPError, ValueError):
        raise SearchError(502, "Could not load results from YouTube.") from None
