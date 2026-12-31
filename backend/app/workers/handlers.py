"""Job handler registry. Handlers receive the work transaction; later phases register here."""
from app.domains.market.feeder import handle_feed
from app.domains.market.settlement import handle_settle
from app.workers.queue import Handler

HANDLERS: dict[str, Handler] = {"auction.settle": handle_settle, "market.feed": handle_feed}
