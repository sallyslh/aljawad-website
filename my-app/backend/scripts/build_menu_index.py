"""Turns backend/data/menu_enriched.json into an embedding index the RAG
service can search over. Re-run this any time menu_enriched.json changes.

Usage: python build_menu_index.py
"""
import json
import os

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(SCRIPT_DIR, "..", "data")
EMBEDDING_MODEL = "text-embedding-3-small"

client = OpenAI()


def dish_to_text(item: dict) -> str:
    """One dish -> one natural-language paragraph, so the embedding captures
    everything a guest might ask about (ingredients, allergens, diet, spice)."""
    e = item.get("enrichment", {})
    lines = [
        f"{item['name']} ({item['category']}) - ${item['price']:.2f}.",
    ]
    if item.get("description"):
        lines.append(item["description"])
    if item.get("core"):
        lines.append(f"Contains: {', '.join(item['core'])}.")
    if item.get("removable"):
        lines.append(f"Can be served without: {', '.join(item['removable'])}.")
    if e.get("allergens_locked"):
        lines.append(f"Allergens that cannot be removed: {', '.join(e['allergens_locked'])}.")
    if e.get("allergens_removable"):
        lines.append(f"Allergens only in removable parts: {', '.join(e['allergens_removable'])}.")
    protein_types = e.get("protein_type") or []
    # A dish can have several real proteins (a mixed grill has meat AND
    # chicken) - but "meat" is just "unspecified cut", so drop it when a
    # more specific type (beef/lamb) is also present for the same dish.
    if {"beef", "lamb"} & set(protein_types):
        protein_types = [p for p in protein_types if p != "meat"]
    protein_types = [p for p in protein_types if p not in ("unknown", "not_applicable")]
    if protein_types:
        lines.append(f"Protein type: {', '.join(protein_types)}.")
    if e.get("cooking_method"):
        lines.append(f"Cooking method: {e['cooking_method']}.")
    if e.get("spice_level") is not None:
        spice = ["not spicy", "mildly spicy", "spicy"][min(e["spice_level"], 2)]
        lines.append(f"Base spice level: {spice}.")
    if e.get("can_be_made_spicy"):
        lines.append("Can be made spicier on request.")
    if e.get("dietary_tags"):
        lines.append(f"Dietary tags: {', '.join(e['dietary_tags'])}.")
    if e.get("occasion_tags"):
        lines.append(f"Good for: {', '.join(e['occasion_tags'])}.")
    return " ".join(lines)


def main():
    with open(os.path.join(DATA_DIR, "menu_enriched.json"), encoding="utf-8") as f:
        items = json.load(f)

    texts = [dish_to_text(item) for item in items]

    index = []
    # Batch to stay well under the embeddings request size limit.
    batch_size = 100
    for start in range(0, len(items), batch_size):
        batch_items = items[start:start + batch_size]
        batch_texts = texts[start:start + batch_size]
        response = client.embeddings.create(model=EMBEDDING_MODEL, input=batch_texts)
        for item, text, data in zip(batch_items, batch_texts, response.data):
            index.append({
                "id": item["id"],
                "name": item["name"],
                "category": item["category"],
                "text": text,
                "embedding": data.embedding,
            })

    out_path = os.path.join(DATA_DIR, "menu_index.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"model": EMBEDDING_MODEL, "items": index}, f)

    print(f"Indexed {len(index)} dishes -> {out_path}")


if __name__ == "__main__":
    main()
