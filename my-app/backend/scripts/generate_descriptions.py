"""Adds a short, appetizing "description" field to each dish in
menu_enriched.json - so the bot can talk about a dish (what it's like to
eat) without reciting its raw ingredient list like a recipe. Ingredients
stay in the data for allergen/ingredient questions; description is what
the bot leads with otherwise.

Usage: python generate_descriptions.py
"""
import json
import os

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(SCRIPT_DIR, "..", "data")
CHAT_MODEL = "gpt-5.6-luna"
BATCH_SIZE = 20

client = OpenAI()

PROMPT = """For each dish below, write ONE short, appetizing, plain-language \
sentence describing what it is and what it's like to eat - the way a waiter \
would casually describe it, not a recipe. Do NOT list ingredients like \
"contains X, Y, Z", do NOT mention allergens, do NOT mention price. Just a \
natural, appealing description.

Respond with ONLY a JSON object mapping each slug to its description \
string - no other text.

Dishes:
{dishes}"""


def dish_summary(item: dict) -> str:
    ingredients = ", ".join(item.get("core", []) + item.get("removable", []))
    return f"- slug: {item['id']} | name: {item['name']} ({item['category']}) | ingredients: {ingredients}"


def main():
    path = os.path.join(DATA_DIR, "menu_enriched.json")
    with open(path, encoding="utf-8") as f:
        items = json.load(f)

    for start in range(0, len(items), BATCH_SIZE):
        batch = items[start:start + BATCH_SIZE]
        dishes_text = "\n".join(dish_summary(item) for item in batch)
        response = client.responses.create(
            model=CHAT_MODEL,
            input=PROMPT.format(dishes=dishes_text),
        )
        descriptions = json.loads(response.output_text)
        for item in batch:
            if item["id"] in descriptions:
                item["description"] = descriptions[item["id"]]
        print(f"described {start + len(batch)}/{len(items)}")

    with open(path, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=2)

    missing = [item["id"] for item in items if "description" not in item]
    if missing:
        print(f"WARNING: {len(missing)} items missing a description: {missing}")


if __name__ == "__main__":
    main()
