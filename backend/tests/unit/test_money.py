import pytest

from app.core.money import fee_lakh, min_increment


@pytest.mark.parametrize(("price", "fee"), [(0, 1), (10, 1), (20, 1), (30, 2), (50, 2), (70, 4),
                                            (90, 4), (100, 5), (110, 6), (400, 20), (10_000, 500)])
def test_fee_half_even_min_one(price: int, fee: int) -> None:
    assert fee_lakh(price) == fee


@pytest.mark.parametrize(("p", "s"), [(5, 5), (99, 5), (100, 10), (499, 10), (500, 25), (9999, 25)])
def test_increment_tiers(p: int, s: int) -> None:
    assert min_increment(p) == s
