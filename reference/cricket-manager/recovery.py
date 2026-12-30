"""Offline ledger audit and verified SQLite backup/restore drill."""
import sqlite3,sys
from pathlib import Path
def audit(c):
    result=c.execute('PRAGMA integrity_check').fetchone()[0]
    if result!='ok':raise ValueError(result)
    if c.execute('PRAGMA foreign_key_check').fetchone():raise ValueError('Foreign key violation')
    mismatch=c.execute("""SELECT f.id FROM franchises f WHERE
      f.credits != COALESCE((SELECT SUM(amount) FROM ledger WHERE franchise=f.id AND currency='credits'),0)
      OR f.coins != COALESCE((SELECT SUM(amount) FROM ledger WHERE franchise=f.id AND currency='coins'),0)""").fetchall()
    if mismatch:raise ValueError('Ledger mismatch: '+str(mismatch))
    if c.execute("""SELECT f.id FROM franchises f WHERE f.credits <
      COALESCE((SELECT SUM(b.max_bid) FROM bids b JOIN auctions a ON a.id=b.auction WHERE b.bidder=f.id AND a.leader=b.bidder AND a.status IN ('open','pending')),0)""").fetchone():raise ValueError('Escrow deficit')
    if c.execute('SELECT owner FROM players WHERE owner IS NOT NULL GROUP BY owner HAVING COUNT(*)>22').fetchone():raise ValueError('Roster cap exceeded')
    return True
def backup(src,dst):
    if Path(dst).exists():raise ValueError('Backup destination must be new')
    a=sqlite3.connect(src);b=sqlite3.connect(dst)
    try:audit(a);a.backup(b);audit(b)
    finally:a.close();b.close()
    return True
if __name__=='__main__':
 if len(sys.argv)==3:backup(sys.argv[1],sys.argv[2]);print('Backup verified')
 else:
    with sqlite3.connect(sys.argv[1]) as c:audit(c);print('Ledger and database verified')
