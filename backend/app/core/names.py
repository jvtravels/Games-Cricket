"""Name shape and uniqueness keys for clubs.

`skeleton` is the identity of a name: accents, case, spacing, punctuation, leetspeak inside words,
repeated letters and a trailing plural z all fold away, so "Mumbai Kingz", "mumbai  kings" and
"Mumb4i Kings" are one name. The skeleton is unique in the database. The allowed alphabet is Latin
letters and digits only, which removes cross-script lookalikes (Cyrillic a, Greek o) at the door."""
import re
import unicodedata

from app.core.errors import ApiError, Reason

ALLOWED = re.compile(r"^[A-Za-z0-9 '&.\-]+$")
_DIGIT_TO_LETTER = str.maketrans({"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t"})


def tidy(value: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", value).strip())


def check_shape(value: str, field: str) -> str:
    """Return the tidied value or raise a 422 naming the field."""
    v = tidy(value)
    letters = sum(ch.isalpha() for ch in v)
    if len(v) < 2 or len(v) > 32 or not ALLOWED.match(v) or letters < 2:
        raise ApiError(422, Reason.INVALID,
                       "Use 2 to 32 letters, numbers, spaces and . ' & - only, with at least two letters.",
                       details={"field": field})
    return v


def skeleton(value: str) -> str:
    s = unicodedata.normalize("NFKD", tidy(value))
    s = "".join(ch for ch in s if not unicodedata.combining(ch)).casefold()
    words = []
    for w in re.findall(r"[a-z0-9]+", s):
        if re.search(r"[a-z]", w) and re.search(r"[0-9]", w):
            w = w.translate(_DIGIT_TO_LETTER)  # r0hit -> rohit; pure numbers like "11" stay
        if not re.fullmatch(r"[ivx]+", w):  # roman numerals (XI, XII) are real distinctions: keep their letters
            w = re.sub(r"([a-z])\1+", r"\1", w)  # kingss -> kings
            w = re.sub(r"z$", "s", w)  # kingz -> kings
        words.append(w)
    return "".join(words)
