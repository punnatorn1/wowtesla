import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
import httpx

from app.main import app
from tests.test_youtube import sample


class RouteTests(unittest.TestCase):
    @patch.dict(os.environ, {"YOUTUBE_API_KEY": ""})
    def test_routes(self):
        with TestClient(app) as client:
            self.assertEqual(client.get("/api/health").json(), {"status": "ok"})
            self.assertEqual(client.get("/api/search").status_code, 422)
            self.assertEqual(client.get("/api/search?q=sky").status_code, 503)
            with patch.dict(os.environ, {"YOUTUBE_API_KEY": "test-value"}):
                with patch.object(app.state.youtube, "get", return_value=httpx.Response(
                    200, json={"items": [sample()]}, request=httpx.Request("GET", "https://example.org")
                )):
                    response = client.get("/api/search?q=water")
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(response.json()["items"][0]["channel"], "Studio")
                    self.assertNotIn("test-value", response.text)
