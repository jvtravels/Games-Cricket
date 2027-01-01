"""Club identity (crest, kit, manager avatar). Free presets only; the server holds the allowed lists so a
client can never store free text or a colour code. All motifs are original and fictional. Cosmetic: no
effect on play. Extra cosmetics are sold in the shop (flag shop) and are separate from these presets."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason

CRESTS = ("shield", "bolt", "star", "crown", "wave", "peak", "flame", "orbit")
COLORS = ("cobalt", "amber", "coral", "ivory", "slate", "plum", "teal", "saffron", "maroon", "sky", "black", "silver")
PATTERNS = ("solid", "stripes", "hoops", "sash", "chevron", "halves")
AVATARS = tuple(f"avatar-{i}" for i in range(1, 13))
OPTIONS = {"crests": list(CRESTS), "colors": list(COLORS), "patterns": list(PATTERNS), "avatars": list(AVATARS)}
_FIELDS = {"crest": CRESTS, "kit_primary": COLORS, "kit_secondary": COLORS, "kit_pattern": PATTERNS,
           "avatar": AVATARS}


def get(conn: Connection, club_id: UUID) -> dict[str, Any]:
    row = conn.execute(text("select crest,kit_primary,kit_secondary,kit_pattern,avatar from clubs where id=:c"),
                       {"c": club_id}).mappings().one()
    return {**row, "options": OPTIONS}


def update(conn: Connection, club_id: UUID, changes: dict[str, str]) -> dict[str, Any]:
    changes = {k: v for k, v in changes.items() if v is not None}
    if not changes:
        raise ApiError(422, Reason.INVALID, "Nothing to change.")
    for k, v in changes.items():
        if v not in _FIELDS[k]:
            raise ApiError(422, Reason.INVALID, f"Unknown {k.replace('_', ' ')}.")
    cur = get(conn, club_id)
    merged = {**cur, **changes}
    if merged["kit_primary"] == merged["kit_secondary"]:
        raise ApiError(422, Reason.INVALID, "Pick two different kit colours.")
    sets = ", ".join(f"{k}=:{k}" for k in changes)
    conn.execute(text(f"update clubs set {sets}, updated_at=now() where id=:c"), {**changes, "c": club_id})
    return get(conn, club_id)
