import models  # noqa: F401  (registers all tables on Base before create_all)
from database import Base, SessionLocal, engine
from models import Table

TABLE_LABELS = [str(n) for n in range(1, 16)]


def run():
    Base.metadata.create_all(bind=engine)
    seen_labels = set(TABLE_LABELS)

    db = SessionLocal()
    try:
        existing = {t.label: t for t in db.query(Table).all()}

        for label in TABLE_LABELS:
            if label not in existing:
                db.add(Table(label=label))

        for label, row in existing.items():
            if label not in seen_labels:
                db.delete(row)

        db.commit()
        print(f"Seeded {len(TABLE_LABELS)} tables.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
