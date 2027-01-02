"""The web app's country table must match the server's (the server is the one that validates)."""
import re
from pathlib import Path

from app.core.regions import COUNTRY_CURRENCY, CURRENCIES

WEB = Path(__file__).resolve().parents[2] / "apps" / "boundary" / "src" / "data" / "countries.ts"


def test_web_table_matches_server() -> None:
    src = WEB.read_text(encoding="utf-8")
    body = src[src.index("COUNTRY_CURRENCY"):]
    body = body[:body.index("};")]
    web = dict(re.findall(r'([A-Z]{2}): "([A-Z]{3})"', body))
    assert web == COUNTRY_CURRENCY


def test_codes_are_well_formed() -> None:
    assert len(COUNTRY_CURRENCY) >= 240
    assert all(re.fullmatch(r"[A-Z]{2}", k) for k in COUNTRY_CURRENCY)
    assert all(re.fullmatch(r"[A-Z]{3}", v) for v in CURRENCIES)
    for k, v in {"IN": "INR", "GB": "GBP", "AU": "AUD", "US": "USD", "PK": "PKR", "ZA": "ZAR", "NZ": "NZD",
                 "BD": "BDT", "LK": "LKR", "AF": "AFN", "JM": "JMD", "IE": "EUR", "AE": "AED"}.items():
        assert COUNTRY_CURRENCY[k] == v
