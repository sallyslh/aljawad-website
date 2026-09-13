import json, os, re

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(SCRIPT_DIR, "..", "data")

# ------------------------------------------------------------------
# 1. ALLERGEN KEYWORD MAP
# Each allergen maps to Arabic keyword fragments that trigger it.
# Matching is substring-based against each ingredient string.
# ------------------------------------------------------------------
ALLERGEN_KEYWORDS = {
    "nuts": ["جوز", "صنوبر", "فستق", "لوز", "مكسرات", "كاجو", "بندق", "نوتيلا"],
    "sesame": ["طحينة", "سمسم"],
    "dairy": ["لبن", "لبنة", "جبنة", "كريما", "زبدة", "قشطة", "كشتة", "ريكوتا",
              "موزاريلا", "موزريلا", "بارميزان", "تشدر", "شلل", "بشاميل",
              "ساور كريم", "نوتيلا", "شوكولا", "أوريو"],
    "gluten": ["خبز", "طحين", "برغل", "سباغيتي", "بيني", "فتوتشيني", "عجينة القلي",
               "عجينة البيتزا", "كروتون", "سميد", "كريب", "أوريو", "لوتس", "طاسة"],
    "shellfish": ["قريدس"],
    "fish": ["سالمون", "هامور", "سمك"],
    "egg": ["بيض"],
    "soy": ["صويا", "أوريو"],
    "mustard": ["خردل"],
    "sulfites_pickles": ["كبيس"],
}
# Cloth/presentation items that must NOT trigger gluten even though they contain
# the substring "عجينة" (dough/paste) — عجينة الشاش / عجينة شاش = cheesecloth wrap.
NON_FOOD_EXCLUSIONS = ["عجينة الشاش", "عجينة شاش"]

def keyword_allergens(text):
    found = set()
    cleaned = text
    for exclusion in NON_FOOD_EXCLUSIONS:
        cleaned = cleaned.replace(exclusion, "")
    for allergen, kws in ALLERGEN_KEYWORDS.items():
        for kw in kws:
            if kw in cleaned:
                found.add(allergen)
    return found

# ------------------------------------------------------------------
# 2. PROTEIN TYPE KEYWORDS
# ------------------------------------------------------------------
PROTEIN_KEYWORDS = {
    "chicken": ["دجاج", "طاووق", "فروج", "حبش"],
    # Generic "meat" — the menu doesn't say which animal (كفتة/شيش برك/كبة/etc.
    # are all just "meat" cuts/preparations with no cut specified).
    "meat": ["لحمة", "لحم", "كفتة", "روستو", "سجق", "شقف", "مقانق",
             "كبة", "شيش برك", "بيبروني"],
    # Only "بقر" (cow) actually names the animal — everything else above is
    # ambiguous, so don't call it "beef" unless the menu says so explicitly.
    "beef": ["بقر"],
    "lamb": ["غنم", "ريش غنم", "موزات"],
    "seafood": ["قريدس", "سالمون", "هامور", "سمك"],
    "offal": ["أمعاء", "كرشة", "كبدة", "سودة"],
}

# English fallback keywords for items whose core/removable arrays are empty
# but whose NAME gives a clue (common for not-yet-filled-in menu entries).
PROTEIN_KEYWORDS_EN = {
    "seafood": ["shrimp", "salmon", "fish", "seafood"],
    "lamb": ["lamb"],
    "beef": ["beef", "steak"],
    "meat": ["kafta", "kabab", "sefiha"],
    "chicken": ["chicken", "tawouk", "pollo"],
    "offal": ["intestine", "liver", "tripe"],
}

# A dish can genuinely contain more than one protein (a mixed grill has both
# chicken and meat) — collect every type present instead of stopping at the
# first match, which used to silently drop the others.
def detect_protein(all_text, name, has_ingredient_data):
    found = []
    for p in ["seafood", "offal", "lamb", "beef", "meat", "chicken"]:
        if any(kw in all_text for kw in PROTEIN_KEYWORDS[p]):
            found.append(p)
    if found:
        return found
    # No Arabic ingredient match — try the English name as a fallback signal
    name_lower = name.lower()
    for p in ["seafood", "offal", "lamb", "beef", "meat", "chicken"]:
        if any(kw in name_lower for kw in PROTEIN_KEYWORDS_EN[p]):
            found.append(p)
    if found:
        return found
    # No signal anywhere. If the item genuinely has no ingredient data on file,
    # do NOT default to "vegetarian" — that's a dietary-safety claim we can't
    # back up. Mark unknown and force a staff-review flag instead.
    if not has_ingredient_data:
        return ["unknown"]
    return ["vegetarian"]

# ------------------------------------------------------------------
# 3. COOKING METHOD KEYWORDS
# ------------------------------------------------------------------
COOKING_KEYWORDS = {
    "grilled": ["مشوي", "مشوية", "عالفحم", "شقف"],
    "fried": ["مقلي", "مقلية", "قلي"],
    "baked": ["فرن", "مخبوز"],
    "stewed": ["مطبوخ", "مطبوخة", "لبنية"],
    "raw_cold": [],  # fallback handled by category
}

def detect_cooking_method(core_text, all_text, category):
    # Prefer signals from the CORE (non-removable) ingredients so an optional
    # fried-potato side or removable chili doesn't mislabel a grilled main.
    search_text = core_text if core_text.strip() else all_text
    for method in ["fried", "grilled", "baked", "stewed"]:
        for kw in COOKING_KEYWORDS[method]:
            if kw in search_text:
                return method
    # Category-level defaults when no keyword hit: Mashawi = charcoal grill by definition
    if category == "Mashawi":
        return "grilled"
    if category in ("Cold Appetizers", "Salad"):
        return "raw_cold"
    if category == "Drinks":
        return "prepared_beverage"
    if category == "Dessert":
        return "prepared_dessert"
    return "mixed"

# ------------------------------------------------------------------
# 4. SPICE LEVEL
# ------------------------------------------------------------------
SPICE_KEYWORDS_HIGH = ["حر", "الحر", "حار", "فليفلة حمرا"]
SPICE_KEYWORDS_MED = ["زنجبيل", "بهار", "بابريكا"]

def detect_spice(core_text):
    """Base spice level comes from CORE ingredients only — a removable chili
    garnish shouldn't mark the whole dish as spicy by default."""
    if any(kw in core_text for kw in SPICE_KEYWORDS_HIGH):
        return 2
    if any(kw in core_text for kw in SPICE_KEYWORDS_MED):
        return 1
    return 0

def detect_optional_spice(removable_text):
    """Whether spice can be ADDED via a removable/optional component
    (e.g. a side of green chili) even if the base dish isn't spicy."""
    return any(kw in removable_text for kw in SPICE_KEYWORDS_HIGH + SPICE_KEYWORDS_MED)

# ------------------------------------------------------------------
# 5. HEALTH PROFILE (heuristic, needs staff review)
# ------------------------------------------------------------------
INDULGENT_KEYWORDS = ["كريما", "جبنة", "مقلي", "مقلية", "زبدة", "شوكولا",
                       "نوتيلا", "لوتس", "بيتزا", "دمي غلاس", "ساور كريم"]
LIGHT_KEYWORDS = ["روكا", "خس", "سبانخ", "شمندر", "خيار", "بقلة", "كينوا", "أفوكا"]

def detect_health_profile(all_text, category, cooking_method):
    if category == "Dessert" or category == "Pizza":
        return "indulgent"
    if category == "Tobacco":
        return "n/a"
    indulgent_hits = sum(1 for kw in INDULGENT_KEYWORDS if kw in all_text)
    light_hits = sum(1 for kw in LIGHT_KEYWORDS if kw in all_text)
    if cooking_method == "fried" or indulgent_hits >= 2:
        return "indulgent"
    if category in ("Salad", "Cold Appetizers") and indulgent_hits == 0:
        return "light"
    if light_hits >= 1 and indulgent_hits == 0:
        return "light"
    return "balanced"

# ------------------------------------------------------------------
# 6. OCCASION TAGS
# ------------------------------------------------------------------
def detect_occasion(category, name, price):
    tags = []
    if category in ("Cold Appetizers", "Hot Appetizers"):
        tags.append("sharing_mezze")
    if category == "Salad":
        tags.append("light_bite")
    if category in ("Mashawi", "Main Dishes", "Sea Food", "Italian Dishes", "Rice"):
        tags.append("main_course")
    if category == "Pizza":
        tags.append("casual_main")
    if category == "Dessert":
        tags.append("closer")
    if category == "Drinks":
        tags.append("beverage")
    if category == "Tobacco":
        tags.append("after_dinner")
    if "1KG" in name.upper() or "1Kg" in name:
        tags.append("group_sharing")
    if price >= 25:
        tags.append("fine_dining_feature")
    return tags

# ------------------------------------------------------------------
# 7. DIETARY TAGS (derived from protein + allergens found in CORE only,
#    since removable items don't block a diet if they can be taken out)
# ------------------------------------------------------------------
def detect_dietary(protein, core_text, category, has_ingredient_data, ingredient_confidence):
    tags = []
    if category == "Tobacco" or "unknown" in protein or "not_applicable" in protein or not has_ingredient_data:
        return tags
    if ingredient_confidence == "low":
        # Too uncertain to assert a dietary claim, even though we have a guess
        return tags
    if "vegetarian" in protein:
        tags.append("vegetarian")
        # vegan needs no dairy/egg in the CORE (non-removable) ingredients
        core_allergens = keyword_allergens(core_text)
        if not ({"dairy", "egg"} & core_allergens):
            tags.append("vegan_adaptable")
    if "gluten" not in keyword_allergens(core_text):
        tags.append("gluten_free_possible")
    return tags

# ------------------------------------------------------------------
# MAIN ENRICHMENT LOOP - only runs when executed directly (needs
# menu_raw.js as input); the detection functions above are also imported
# standalone by scripts/fix_protein_types.py to re-apply just that logic
# to the already-enriched menu_enriched.json.
# ------------------------------------------------------------------
def main():
    with open(os.path.join(SCRIPT_DIR, 'menu_raw.js'), encoding='utf-8') as f:
        items = json.load(f)

    NEEDS_REVIEW = []

    for item in items:
        core = item.get("core", [])
        removable = item.get("removable", [])
        core_text = " ".join(core)
        removable_text = " ".join(removable)
        all_text = core_text + " " + removable_text
        category = item.get("category", "")
        name = item.get("name", "")
        price = item.get("price", 0)

        core_allergens = keyword_allergens(core_text)
        removable_allergens = keyword_allergens(removable_text) - core_allergens
        has_ingredient_data = bool(core) or bool(removable)
        ingredient_source = item.get("ingredient_source", "menu_provided")
        ingredient_confidence = item.get("ingredient_confidence", "high" if has_ingredient_data else "none")

        if category in ("Drinks", "Tobacco"):
            protein = ["not_applicable"]
        else:
            protein = detect_protein(all_text, name, has_ingredient_data)
        cooking_method = detect_cooking_method(core_text, all_text, category)
        spice_level = detect_spice(core_text)
        optional_spice = detect_optional_spice(removable_text)
        health_profile = detect_health_profile(all_text, category, cooking_method)
        occasion_tags = detect_occasion(category, name, price)
        dietary_tags = detect_dietary(protein, core_text, category, has_ingredient_data, ingredient_confidence)

        if ingredient_source == "ai_estimated":
            allergen_data_status = "ai_estimated_unconfirmed"
        elif ingredient_source == "menu_provided_corrected":
            allergen_data_status = "confirmed_with_correction"
        elif has_ingredient_data:
            allergen_data_status = "confirmed"
        else:
            allergen_data_status = "unknown_no_ingredient_data"

        item["enrichment"] = {
            "allergen_data_status": allergen_data_status,
            "ingredient_source": ingredient_source,
            "allergens_locked": sorted(core_allergens),        # cannot be removed
            "allergens_removable": sorted(removable_allergens), # can be removed on request
            "protein_type": protein,
            "cooking_method": cooking_method,
            "spice_level": spice_level,
            "can_be_made_spicy": optional_spice,
            "health_profile": health_profile,
            "dietary_tags": dietary_tags,
            "occasion_tags": occasion_tags,
        }

        # Flag items with no ingredient data at all, or with only AI-estimated data,
        # so staff know exactly what needs a real confirmation pass.
        if allergen_data_status == "unknown_no_ingredient_data" and category not in ("Drinks", "Tobacco"):
            NEEDS_REVIEW.append({
                "id": item["id"], "name": name, "category": category,
                "guessed_protein_type": protein,
                "reason": "no core/removable ingredient data on file - allergen safety claims and dietary tags cannot be trusted for this item until staff fills in ingredients"
            })
        elif allergen_data_status == "ai_estimated_unconfirmed":
            NEEDS_REVIEW.append({
                "id": item["id"], "name": name, "category": category,
                "guessed_protein_type": protein,
                "reason": "ingredients were AI-estimated from a standard recipe for this dish name, not confirmed by kitchen staff - verify before relying on this for a guest with a severe allergy"
            })

    with open(os.path.join(DATA_DIR, 'menu_enriched.json'), 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=2)

    with open(os.path.join(DATA_DIR, 'needs_staff_review.json'), 'w', encoding='utf-8') as f:
        json.dump(NEEDS_REVIEW, f, ensure_ascii=False, indent=2)

    print(f"Enriched {len(items)} items.")
    print(f"{len(NEEDS_REVIEW)} items flagged for staff review (missing ingredient data).")


if __name__ == "__main__":
    main()
