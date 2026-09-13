import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dirname, "../src/data/menuData.js");
const tmpPath = path.join(__dirname, "._menuData.stripped.mjs");

// Node can't resolve .jpg imports outside Vite, and the backend doesn't need
// photos anyway, so strip the image imports and "photo" fields before
// evaluating the file as plain JS.
let text = fs.readFileSync(srcPath, "utf8");
text = text
  .split("\n")
  .filter((line) => !/^import .*from ".*\.(jpg|jpeg|png)";$/.test(line.trim()))
  .filter((line) => !/^"photo":\s*\w+,?$/.test(line.trim()))
  .join("\n");

fs.writeFileSync(tmpPath, text);
const { MENU_ITEMS } = await import(`file://${tmpPath}`);
fs.unlinkSync(tmpPath);

const out = MENU_ITEMS.map((item) => ({
  slug: item.id,
  name: item.name,
  category: item.category,
  price: item.price,
}));

const outPath = path.join(__dirname, "../../backend/seed_data/menu_items.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));

console.log(`Wrote ${out.length} menu items to ${outPath}`);
