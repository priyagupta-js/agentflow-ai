from decimal import Decimal

from app.core.config import ModelPricing

_PER_MTOK = Decimal(1_000_000)


def calculate_cost(
    model: str, input_tokens: int, output_tokens: int, pricing: dict[str, ModelPricing]
) -> Decimal | None:
    """USD cost of one call, or None when the model has no entry in pricing.yaml."""
    price = pricing.get(model)
    if price is None:
        return None
    return (
        Decimal(input_tokens) * Decimal(str(price.input_per_mtok))
        + Decimal(output_tokens) * Decimal(str(price.output_per_mtok))
    ) / _PER_MTOK
