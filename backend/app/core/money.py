"""Integer purse maths (ADR 0003). 1 unit = 1 lakh. Never floats."""

CRORE = 100


def fee_lakh(price: int) -> int:
    """5% marketplace fee, whole lakh, round-half-to-even, minimum 1 (contract section 5)."""
    if price < 0:
        raise ValueError("price must be >= 0")
    q, r = divmod(price * 5, 100)
    if r > 50 or (r == 50 and q % 2 == 1):
        q += 1
    return max(1, q)


def min_increment(price: int) -> int:
    if price < 1 * CRORE:
        return 5
    if price < 5 * CRORE:
        return 10
    return 25
