import unittest

import httpx

from app.youtube import SEARCH_URL, SearchError, parse_results, search


def sample():
    return {
        "id": {"videoId": "aB3456789_-"},
        "snippet": {
            "title": "Sun &amp; Sea",
            "channelTitle": "Studio",
            "publishedAt": "2025-06-09T00:00:00Z",
            "thumbnails": {"medium": {"url": "https://i.ytimg.com/vi/aB3456789_-/mqdefault.jpg"}},
        },
    }


class SearchTests(unittest.IsolatedAsyncioTestCase):
    async def call(self, handler, key="test-value", query="  sky  ", page="a+/="):
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await search(client, key, query, page)

    async def test_request_and_response(self):
        def respond(request):
            self.assertEqual(str(request.url).split("?")[0], SEARCH_URL)
            self.assertNotIn("test-value", str(request.url))
            self.assertEqual(request.headers["x-goog-api-key"], "test-value")
            for name, value in {"type": "video", "videoEmbeddable": "true", "q": "sky",
                                "pageToken": "a+/=", "maxResults": "12"}.items():
                self.assertEqual(request.url.params[name], value)
            return httpx.Response(200, json={"items": [sample()], "nextPageToken": "b", "prevPageToken": "a"})

        result = await self.call(respond)
        self.assertEqual((result.previous, result.next), ("a", "b"))
        self.assertEqual(result.items[0].title, "Sun & Sea")

    async def test_reject_before_network(self):
        for args in ({"query": " "}, {"query": "x" * 121}, {"key": ""}, {"page": "x" * 513}):
            with self.assertRaises(SearchError) as raised:
                await self.call(lambda _: self.fail("Unexpected request"), **args)
            self.assertEqual(raised.exception.status, 503 if "key" in args else 400)

    async def test_sanitize_errors(self):
        for code, expected in [(400, 400), (403, 503), (429, 503), (500, 502), (200, 502)]:
            with self.assertRaises(SearchError) as raised:
                await self.call(lambda _: httpx.Response(code, text="test-value"))
            self.assertNotIn("test-value", str(raised.exception))
            self.assertEqual(raised.exception.status, expected)

    async def test_timeout(self):
        def timeout(_):
            raise httpx.ReadTimeout("test-value")

        with self.assertRaises(SearchError) as raised:
            await self.call(timeout)
        self.assertEqual(raised.exception.status, 504)

    def test_empty_and_malformed(self):
        self.assertEqual(parse_results({"items": []}).items, [])
        bad = sample()
        bad["id"]["videoId"] = "../bad"
        bad_date = sample()
        bad_date["snippet"]["publishedAt"] = "unknown"
        rows = [None, {}, bad, bad_date, sample()]
        self.assertEqual(len(parse_results({"items": rows}).items), 1)
        with self.assertRaises(SearchError):
            parse_results({"error": "oops"})
