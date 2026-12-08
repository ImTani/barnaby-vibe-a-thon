import os
import sys
import tempfile

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

# a throwaway database and a fixed "today" (Tuesday 8 December 2026) so tests never depend on the real date
_tmp = tempfile.mkdtemp(prefix="ghar-helpdesk-test-")
os.environ["GHAR_HELPDESK_DB"] = os.path.join(_tmp, "test.db")
os.environ["GHAR_TODAY"] = "2026-12-08"


@pytest.fixture()
def client():
    import db
    import seed
    db.DB_PATH = os.environ["GHAR_HELPDESK_DB"]
    seed.seed()
    from fastapi.testclient import TestClient
    import app as helpdesk_app
    return TestClient(helpdesk_app.app)
