"""Name moderation for club, city and league names.

Blocks impersonation of staff, real league/body names (no real league artwork or branding), and a
small profanity stem list. Text is normalised (case, accents, leetspeak, separators) first so
trivial obfuscation does not slip through. Stretched letters ("fuuuck", "sh!!tt") match too: each letter of a
term matches one or more copies, so "nigg" still needs two g's and "Knight" stays legal. This is a first line of
defence, not a complete filter; players can report a name and moderators can rename it (app/domains/moderation)."""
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
              "rape", "porn", "chutiya", "madarchod", "bhenchod", "behenchod", "bhosdi", "gandu", "randi", "harami",
              "nazi", "hitler", "retard", "dick", "cock", "fag", "tits", "lund")
# Short brands only count as whole words so "triple" or "chiplet" stay legal.
_WORD_ONLY = {"ipl", "icc", "wpl", "bbl", "psl", "cpl", "csk", "rcb", "kkr", "lsg", "staff",
              "official", "admin", "support", "bcci", "dick", "cock", "fag", "tits", "lund"}


def _plain(value: str) -> str:
    s = unicodedata.normalize("NFKD", value)
    return "".join(ch for ch in s if not unicodedata.combining(ch)).casefold()


def _fold(value: str) -> str:
    return _plain(value).translate(_LEET)


def _words(plain: str) -> list[str]:
    # A token made only of digits and symbols is not a word: "Club 671759660235" must not read "7175" as "tits".
    # A token with at least one real letter is folded as usual, so "T1ts" still counts.
    return [w for tok in re.findall(r"[a-z0-9@$!|]+", plain) if re.search(r"[a-z]", tok)
            for w in re.findall(r"[a-z]+", tok.translate(_LEET))]


_TERMS = [(t, re.compile("".join(f"{re.escape(ch)}+" for ch in t))) for t in (*_IMPERSONATION, *_REAL_BRANDS,
                                                                                 *_PROFANITY)]


def check_name(value: str, field: str) -> None:
    plain = _plain(value)
    folded = plain.translate(_LEET)
    words = _words(plain)
    squashed = re.sub(r"[^a-z]", "", folded)
    has_letter = re.search(r"[a-z]", plain) is not None
    for term, stretched in _TERMS:
        if term in _WORD_ONLY:
            hit = any(stretched.fullmatch(w) for w in words) or (
                has_letter and stretched.fullmatch(squashed) is not None)
        else:
            hit = stretched.search(squashed) is not None
        if hit:
            raise ApiError(422, Reason.INVALID, "Please choose a different name.",
                           details={"field": field})
