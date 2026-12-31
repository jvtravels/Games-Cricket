"""Name moderation for club, city and league names.

Blocks impersonation of staff, real league/body names (no real league artwork or branding), and a
small profanity stem list. Text is normalised (case, accents, leetspeak, separators) first so
trivial obfuscation does not slip through. This is a first line of defence, not a complete filter."""
import re
import unicodedata

from app.core.errors import ApiError, Reason

_LEET = str.maketrans({"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a",
                       "$": "s", "!": "i", "|": "i"})

# Matched against the squashed form (letters only, no separators).
_IMPERSONATION = ("admin", "moderator", "support", "boundarystaff", "boundaryteam", "official",
                  "staff", "customercare", "helpdesk")
_REAL_BRANDS = ("ipl", "bcci", "icc", "wpl", "bbl", "psl", "cpl", "sa20", "mumbaiindians",
                "chennaisuperkings", "royalchallengers", "kolkataknightriders", "csk", "rcb",
                "kkr", "lsg", "gujarattitans")
_PROFANITY = ("fuck", "shit", "bitch", "cunt", "asshole", "bastard", "slut", "whore", "nigg",
              "rape", "porn", "chutiya", "madarchod", "bhenchod", "gandu", "randi", "harami")
# Short brands only count as whole words so "triple" or "chiplet" stay legal.
_WORD_ONLY = {"ipl", "icc", "wpl", "bbl", "psl", "cpl", "csk", "rcb", "kkr", "lsg", "staff",
              "official", "admin", "support", "bcci"}


def _fold(value: str) -> str:
    s = unicodedata.normalize("NFKD", value)
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    return s.casefold().translate(_LEET)


def check_name(value: str, field: str) -> None:
    folded = _fold(value)
    words = set(re.findall(r"[a-z]+", folded))
    squashed = re.sub(r"[^a-z]", "", folded)
    for term in (*_IMPERSONATION, *_REAL_BRANDS, *_PROFANITY):
        hit = (term in words or squashed == term) if term in _WORD_ONLY else term in squashed
        if hit:
            raise ApiError(422, Reason.INVALID, "Please choose a different name.",
                           details={"field": field})
