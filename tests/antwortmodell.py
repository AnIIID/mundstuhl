"""Lokale HTTP-Gegenprobe. Kein API-Schlüssel und keine Verbindung nach außen."""
import http.client
import io
import json
from pathlib import Path
import sys
import threading
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import studio


class Dialog(unittest.TestCase):
    def setUp(self):
        server = studio.StudioServer(("127.0.0.1", 0), studio.Studio)
        studio.HOST = f"127.0.0.1:{server.server_port}"
        studio.URL = "http://" + studio.HOST
        threading.Thread(target=server.serve_forever, args=(.03,), daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        self.data = {"model": studio.FREE_DIALOG[0], "messages": [
            {"role": "system", "content": "Du bist Mira."}, {"role": "user", "content": "Wer bist du?"}]}
        self.net = self.enterContext(patch.object(http.client, "HTTPSConnection")).return_value
        self.key = self.enterContext(patch.object(studio, "router_key", return_value="TEST-PRIVATE"))

    def post(self, data=None, origin=None):
        client = http.client.HTTPConnection(studio.HOST, timeout=3)
        try:
            client.request("POST", "/openrouter", json.dumps(data or self.data),
                                    {"Origin": origin or studio.URL, "Content-Type": "application/json"})
            res = client.getresponse()
            self.limit = res.getheader('X-Mundstuhl-Limit')
            body = res.read()
            self.assertNotIn(b"TEST-PRIVATE", body)
            return res.status, body
        finally:
            client.close()

    def test_only_local_and_free(self):
        self.assertEqual(self.post(origin="https://example.org")[0], 403)
        for model in ["google/gemma-4-31b-it", "openrouter/free", "other:free"]:
            self.assertEqual(self.post(dict(self.data, model=model))[0], 400)
        self.assertEqual(self.post(dict(self.data, messages=[]))[0], 400)
        self.assertTrue(json.loads(self.post({"status": True})[1])["ready"])
        self.key.return_value = ""
        self.assertEqual(self.post()[0], 503)
        self.net.request.assert_not_called()

    def test_stream(self):
        content = '{"saetze":[{"satz":"Moin!"}]}'
        frames = [json.dumps({"choices": [{"delta": {"reasoning": "TEST-PRIVATE", "content": t}}]})
                  for t in (content[:12], content[12:])]
        stream = io.BytesIO((": keepalive\n\n" + "".join("data: "+f+"\n\n" for f in frames)
                             + "data: [DONE]\n").encode())
        stream.status = 200
        self.net.getresponse.return_value = stream
        status, body = self.post(dict(self.data, provider={"max_price": {"prompt": 10}}))
        self.assertEqual(status, 200)
        self.assertEqual("".join(json.loads(row)["message"]["content"] for row in body.splitlines()), content)
        sent = json.loads(self.net.request.call_args.args[2])
        self.assertEqual(sent["provider"]["max_price"], dict(prompt=0, completion=0, request=0))
        self.assertEqual(sent["messages"], self.data["messages"])
        self.net.close.assert_called_once()

    def test_errors(self):
        for status in (401, 403, 429, 500):
            self.net.getresponse.return_value.status = status
            self.assertEqual(self.post()[0], 502 if status == 500 else status)
        for body, expected in [(b'{"error":{"metadata":{"limit_source":"upstream_provider_shared_pool","raw":"TEST-PRIVATE"}}}', 'shared'),
                               (b'not-json', None), (b'{"error":{"metadata":{}}}', None)]:
            stream = io.BytesIO(body)
            stream.status = 429
            self.net.getresponse.return_value = stream
            self.assertEqual(self.post(), (429, b""))
            self.assertEqual(self.limit, expected)
        self.net.getresponse.side_effect = TimeoutError()
        self.assertEqual(self.post()[0], 502)

    def test_interrupted_dialog(self):
        # Abbruch nach den lokalen Antwortheadern, vor dem ersten Satz.
        original = studio.Studio.end_headers

        def disconnected(handler):
            original(handler)
            if handler.path == "/openrouter":
                def closed(data):
                    raise ConnectionAbortedError()
                handler.wfile.write = closed

        stream = io.BytesIO(b'data: {"choices":[{"delta":{"content":"Hallo"}}]}\n')
        stream.status = 200
        self.net.getresponse.return_value = stream
        with patch.object(studio.Studio, "end_headers", disconnected), patch.object(studio.StudioServer, "handle_error") as errors:
            self.assertEqual(self.post(), (200, b""))
            self.net.close.assert_called_once()
            errors.assert_not_called()


if __name__ == "__main__":
    unittest.main()
