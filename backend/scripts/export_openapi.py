"""Write the OpenAPI schema to a file (used to generate the frontend's typed client).

Usage (from backend/):
    uv run python -m scripts.export_openapi ../frontend/openapi.json
"""

import argparse
import json
from pathlib import Path

from app.main import create_app


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("output", type=Path, help="destination file")
    args = parser.parse_args()
    args.output.write_text(json.dumps(create_app().openapi(), indent=2) + "\n", encoding="utf-8")
    print(f"OpenAPI schema written to {args.output}")


if __name__ == "__main__":
    main()
