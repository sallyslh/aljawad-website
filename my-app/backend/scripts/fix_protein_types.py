"""Re-applies the corrected protein-detection logic from enrich_menu.py to
the already-enriched menu_enriched.json, without needing menu_raw.js (the
full pipeline's input, which isn't present) - only protein_type and the
dietary_tags derived from it are recomputed; every other enrichment field
is left untouched.

Usage: python fix_protein_types.py
"""
import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(SCRIPT_DIR, "..", "data")
sys.path.insert(0, SCRIPT_DIR)

from enrich_menu import detect_protein, detect_dietary  # noqa: E402


def main():
    path = os.path.join(DATA_DIR, "menu_enriched.json")
    with open(path, encoding="utf-8") as f:
        items = json.load(f)

    changed = 0
    for item in items:
        core = item.get("core", [])
        removable = item.get("removable", [])
        core_text = " ".join(core)
        all_text = core_text + " " + " ".join(removable)
        has_ingredient_data = bool(core) or bool(removable)
        category = item.get("category", "")
        e = item["enrichment"]

        if category in ("Drinks", "Tobacco"):
            protein = ["not_applicable"]
        else:
            protein = detect_protein(all_text, item.get("name", ""), has_ingredient_data)

        ingredient_confidence = item.get("ingredient_confidence", "high" if has_ingredient_data else "none")
        dietary_tags = detect_dietary(protein, core_text, category, has_ingredient_data, ingredient_confidence)

        if e.get("protein_type") != protein:
            changed += 1
        e["protein_type"] = protein
        e["dietary_tags"] = dietary_tags

    with open(path, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=2)

    print(f"Updated protein_type on {changed}/{len(items)} items.")


if __name__ == "__main__":
    main()
