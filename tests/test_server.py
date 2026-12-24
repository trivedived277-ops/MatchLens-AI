import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from server.app import app,normalize,CACHE

class ServerTest(unittest.TestCase):
    def setUp(self):
        CACHE.update(expires=0,response=None)
        self.client=TestClient(app)
    def fixture(self,ft=None,status="IN_PLAY"):
        return {"id":123,"competition":{"code":"CL","name":"UEFA Champions League"},"homeTeam":{"name":"A"},"awayTeam":{"name":"B"},"utcDate":"2026-12-24T12:00:00Z","score":{"fullTime":ft or {"home":None,"away":None}},"status":status}
    def test_disabled_default_does_not_contact_provider(self):
        with patch.dict(os.environ,{"MATCHLENS_ENABLE_LIVE":"false"}),patch("server.app.fetch_provider") as upstream:
            r=self.client.get("/api/live")
            self.assertEqual(r.status_code,503)
            upstream.assert_not_called()
    def test_normalization_does_not_invent_scores_or_tracking(self):
        unknown=self.fixture();foreign=self.fixture();foreign["competition"]={"code":"X","name":"Unrelated"}
        final=self.fixture({"home":0,"away":2},"FINISHED")
        matches=normalize({"matches":[unknown,final,foreign]})
        self.assertEqual(len(matches),2)
        self.assertIsNone(matches[0]["score"]);self.assertEqual(matches[1]["score"],[0,2])
        self.assertEqual(matches[0]["status"],"IN_PLAY")
    def test_cache_and_security_headers_no_credentials_exposed(self):
        with patch.dict(os.environ,{"MATCHLENS_ENABLE_LIVE":"true","FOOTBALL_DATA_API_TOKEN":"test-only-secret"}),patch("server.app.fetch_provider",return_value=normalize({"matches":[self.fixture()]})) as provider:
            a=self.client.get("/api/live");b=self.client.get("/api/live")
            self.assertEqual(a.status_code,200);self.assertEqual(a.json(),b.json())
            self.assertFalse(a.json()["trackingAvailable"]);self.assertFalse(a.json()["passEventsAvailable"])
            self.assertNotIn("test-only-secret",a.text)
            provider.assert_called_once_with("test-only-secret")
            self.assertEqual(a.headers["cache-control"],"no-store");self.assertEqual(a.headers["x-content-type-options"],"nosniff")
if __name__=="__main__":unittest.main()
