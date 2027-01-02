"""Data export and account deletion.

Deletion is two-step: the account is deactivated at once (status 'deleting': every token is refused),
then a worker anonymises it after a grace period. Competitive history (results, ledger, auctions) is
kept because other clubs' records depend on it, but it is detached from the person: the auth subject
is erased, the club is renamed, and stored request receipts are deleted.
"""
from datetime import timedelta
from typing import Any
from uuid import UUID

from fastapi.encoders import jsonable_encoder
from sqlalchemy import Connection, Engine, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources, run_in_transaction
from app.workers import sweep

GRACE = timedelta(days=14)


def _rows(conn: Connection, sql: str, /, **p: Any) -> list[dict[str, Any]]:
    return [dict(r._mapping) for r in conn.execute(text(sql), p)]


def export_data(c: Connection, account_id: UUID) -> dict[str, Any]:
    """Everything we hold about the caller. Never includes tokens, seeds or other clubs' private data."""
    acct = _rows(c, "select id, status, locale, timezone, policy_version, policy_accepted_at, "
                    "age_confirmed_at, age_policy, country, currency, adult_confirmed_at, personalized_ads, created_at "
                    "from accounts where id=:a", a=account_id)[0]
    club = _rows(c, "select id, name, city, manager_name, created_at from clubs where account_id=:a", a=account_id)
    out: dict[str, Any] = {"account": acct, "club": club[0] if club else None}
    out["consent_history"] = _rows(c, "select kind, version, at from consent_events where account_id=:a "
                                      "order by at, id", a=account_id)
    out["support_reports"] = _rows(c, "select id, category, message, fixture_id, subject_club_id, status, "
                                      "created_at, resolved_at from support_reports where account_id=:a "
                                      "order by created_at", a=account_id)
    if club:
        cid = club[0]["id"]
        out["players"] = _rows(c, "select id, name, role, age, rating, potential, status from players "
                                  "where club_id=:c order by name", c=cid)
        out["ledger"] = _rows(
            c, "select t.effective_at, t.currency, t.reason, t.ref, e.delta from journal_entries e "
               "join ledger_accounts a on a.id=e.account_id join journal_tx t on t.id=e.tx_id "
               "where a.club_id=:c order by e.id", c=cid)
        out["my_bids"] = _rows(c, "select auction_id, max_lakh, price_after_lakh, created_at from bid_history "
                                  "where bidder_club_id=:c order by id", c=cid)
        out["listings"] = _rows(c, "select id, player_id, reserve_lakh, status, created_at from auctions "
                                   "where seller_club_id=:c order by created_at", c=cid)
        out["playbooks"] = _rows(c, "select id, name, rules, scope, scope_id, is_default, created_at, updated_at "
                                    "from club_playbooks where club_id=:c order by created_at", c=cid)
        out["trades"] = _rows(c, "select id, status, topup_lakh, fee_lakh, created_at from trade_offers "
                                 "where proposer_club_id=:c or recipient_club_id=:c order by created_at", c=cid)
        # bonus videos: what was offered and paid; the network hash is an anti-fraud signal, not shown
        out["ad_rewards"] = _rows(c, "select id, currency, amount, placement, status, created_at, granted_at "
                                     "from ad_offers where club_id=:c order by created_at", c=cid)
        out["leagues"] = _rows(c, "select s.id as season_id, l.name as league_name, s.number, s.status "
                                  "from season_members m join seasons s on s.id=m.season_id "
                                  "join leagues l on l.id=s.league_id where m.club_id=:c", c=cid)
    return jsonable_encoder(out)  # type: ignore[no-any-return]


def blockers(c: Connection, club_id: UUID) -> list[str]:
    """Things that must finish first so no one else is left holding a half-done deal."""
    b: list[str] = []
    if c.execute(text("select 1 from auctions where seller_club_id=:c and status in ('open','pending') limit 1"),
                 {"c": club_id}).first():
        b.append("open_listing")
    if c.execute(text("select 1 from bid_maxima m join auctions a on a.id=m.auction_id "
                      "where m.bidder_club_id=:c and a.status in ('open','pending') limit 1"), {"c": club_id}).first():
        b.append("active_bid")
    if c.execute(text("select 1 from trade_offers where status='open' and (proposer_club_id=:c or "
                      "recipient_club_id=:c) limit 1"), {"c": club_id}).first():
        b.append("open_trade")
    if c.execute(text("select 1 from fixtures where status='live' and (home_club_id=:c or away_club_id=:c) "
                      "limit 1"), {"c": club_id}).first():
        b.append("live_match")
    if c.execute(text("select 1 from leagues l join seasons s on s.league_id=l.id where "
                      "l.commissioner_club_id=:c and s.status in ('recruiting','active','playoffs') limit 1"),
                 {"c": club_id}).first():
        b.append("commissioner_of_live_league")
    return b


def request_deletion(c: Connection, account_id: UUID, club_id: UUID | None) -> dict[str, Any]:
    if club_id is not None:
        lock_resources(c, [("club", str(club_id))])
        found = blockers(c, club_id)
        if found:
            raise ApiError(409, Reason.DELETE_BLOCKED, "Finish or cancel open deals before deleting.",
                           details={"blockers": found})
        # leaving a season that has not started frees the seat; started seasons keep the club (caretaker)
        c.execute(text("delete from season_members m using seasons s where m.club_id=:c and "
                       "s.id=m.season_id and s.status='recruiting'"), {"c": club_id})
    row = c.execute(text("update accounts set status='deleting', deletion_requested_at=now(), "
                         "deletion_purge_at=now()+:g, updated_at=now() where id=:a and status in "
                         "('onboarding','active') returning deletion_purge_at"),
                    {"a": account_id, "g": GRACE}).one_or_none()
    if row is None:
        raise ApiError(409, Reason.DELETE_BLOCKED, "Account cannot be deleted in its current state.")
    return {"status": "deleting", "purge_at": row.deletion_purge_at}


def purge_due(engine: Engine, limit: int = 20) -> int:
    """Anonymise accounts whose grace period has ended. Idempotent: only 'deleting' rows qualify. One
    transaction per account, so an account that fails cannot hold up everyone else's deletion."""
    with engine.begin() as c:
        ids = [r.id for r in c.execute(text(
            "select id from accounts where status='deleting' and deletion_purge_at <= now() "
            "order by deletion_purge_at limit :n"), {"n": limit})]
    n = 0
    for a in ids:
        n += sweep.item("account.purge", a, lambda a=a: run_in_transaction(  # type: ignore[misc]
            engine, lambda c: _purge_one(c, a))) or 0
    return n


def _purge_one(c: Connection, a: UUID) -> int:
    # Re-check under a row lock: another worker may have purged it, or the user cancelled in time.
    if c.execute(text("select id from accounts where id=:a and status='deleting' and deletion_purge_at <= now() "
                      "for update skip locked"), {"a": a}).first() is None:
        return 0
    # the current club and any guest club released from this account (guest-release-v1) lose the chosen name
    for club in c.execute(text("select id from clubs where account_id=:a or released_account_id=:a "
                               "order by id"), {"a": a}).scalars().all():
        tag = str(club).replace("-", "")[:8]
        c.execute(text("update clubs set name=:n, name_normalized=:nn, name_skeleton=null, city='-', manager_name=null, updated_at=now() "
                       "where id=:c"), {"n": f"Former club {tag}", "nn": f"formerclub{tag}", "c": club})
        # playbook names are free text: drop the saved playbooks, keep match history under a neutral name
        c.execute(text("delete from club_playbooks where club_id=:c"), {"c": club})
        c.execute(text("update match_playbook_actions set playbook_name='Playbook' where club_id=:c"), {"c": club})
        c.execute(text("update ad_offers set net_hash=null where club_id=:c and net_hash is not null"), {"c": club})
    c.execute(text("delete from request_receipts where principal=:a"), {"a": a})
    c.execute(text("delete from support_reports where account_id=:a"), {"a": a})  # free text, personal data
    c.execute(text("delete from consent_events where account_id=:a"), {"a": a})
    c.execute(text("update accounts set personalized_ads=false where id=:a"), {"a": a})
    # queue the login record for erasure at the identity provider, then drop it from the account
    c.execute(text("insert into auth_erasures (account_id, auth_subject) "
                   "select id, auth_subject from accounts where id=:a and auth_subject is not null "
                   "on conflict (account_id) do nothing"), {"a": a})
    c.execute(text("update accounts set status='deleted', auth_subject=null, country=null, currency=null, "
                   "updated_at=now() "
                   "where id=:a"), {"a": a})
    return 1


def deletion_state(c: Connection, account_id: UUID) -> dict[str, Any]:
    row = c.execute(text("select status, deletion_purge_at from accounts where id=:a"), {"a": account_id}).one()
    if row.status == "deleting":
        return {"status": "deleting", "purge_at": row.deletion_purge_at}
    return {"status": row.status, "purge_at": None}


def cancel_deletion(c: Connection, account_id: UUID) -> dict[str, Any]:
    """Undo a pending deletion while the grace period is still running. A seat in a league that had not
    started was released at request time and is not restored."""
    row = c.execute(text(
        "update accounts a set status = case when exists (select 1 from clubs where account_id=a.id) "
        "then 'active' else 'onboarding' end, deletion_requested_at=null, deletion_purge_at=null, "
        "updated_at=now() where a.id=:a and a.status='deleting' and a.deletion_purge_at > now() "
        "returning a.status"), {"a": account_id}).one_or_none()
    if row is None:
        raise ApiError(409, Reason.DELETE_BLOCKED, "There is no pending deletion to undo.")
    return {"status": row.status, "purge_at": None}


ERASE_RETRY = timedelta(minutes=5)


def erase_auth_users(engine: Engine, base_url: str, service_key: str, limit: int = 20) -> int:
    """Ask Supabase Auth to delete the login of anonymised accounts. At-least-once: a row is only marked
    done after the provider confirms (or says the user is already gone). Does nothing without config.
    Never logs the key or the subject."""
    if not base_url or not service_key:
        return 0
    import urllib.error
    import urllib.request
    with engine.begin() as c:
        rows = list(c.execute(text(
            "select account_id, auth_subject from auth_erasures where erased_at is null and "
            "(last_attempt_at is null or last_attempt_at < now() - :r) "
            "order by created_at limit :n for update skip locked"), {"r": ERASE_RETRY, "n": limit}))
        for r in rows:
            c.execute(text("update auth_erasures set attempts=attempts+1, last_attempt_at=now() "
                           "where account_id=:a"), {"a": r.account_id})
    done = 0
    for r in rows:
        try:
            sub = str(UUID(r.auth_subject))
        except ValueError:
            continue  # not a provider user id; leave it queued for a person to look at
        req = urllib.request.Request(
            f"{base_url.rstrip('/')}/auth/v1/admin/users/{sub}", method="DELETE",
            headers={"apikey": service_key, "Authorization": f"Bearer {service_key}"})
        try:
            with urllib.request.urlopen(req, timeout=10):
                ok = True
        except urllib.error.HTTPError as exc:
            ok = exc.code == 404
        except OSError:  # network failure or timeout; retried later
            ok = False
        if ok:
            with engine.begin() as c:
                c.execute(text("update auth_erasures set auth_subject=null, erased_at=now() "
                               "where account_id=:a and erased_at is null"), {"a": r.account_id})
            done += 1
    return done
