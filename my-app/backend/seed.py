"""Run `alembic upgrade head` first — this no longer creates tables itself."""

import json
from pathlib import Path

from database import SessionLocal
from models import MenuItem

SEED_FILE = Path(__file__).parent / "seed_data" / "menu_items.json"


def run():
    items = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    seen_slugs = {item["slug"] for item in items}

    db = SessionLocal()
    try:
        existing = {mi.slug: mi for mi in db.query(MenuItem).all()}

        for item in items:
            row = existing.get(item["slug"])
            if row is None:
                row = MenuItem(slug=item["slug"])
                db.add(row)
            row.name = item["name"]
            row.category = item["category"]
            row.price = item["price"]

        for slug, row in existing.items():
            if slug not in seen_slugs:
                db.delete(row)

        db.commit()
        print(f"Seeded {len(items)} menu items.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
