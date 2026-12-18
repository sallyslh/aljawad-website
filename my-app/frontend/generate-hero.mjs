// Makes the Al Jawad hero: 1) a high-res still with OpenAI, 2) a looping film with Kling on fal.ai.
// Keys come from environment variables and are never saved to disk.
import fs from "node:fs";
import path from "node:path";

const OPENAI_KEY = process.env.OPENAI_API_KEY;
const FAL_KEY = process.env.FAL_KEY;
if (!OPENAI_KEY || !FAL_KEY) { console.error("Missing OPENAI_API_KEY or FAL_KEY."); process.exit(1); }

// Change these two if you want a newer model; check the model's page for its exact name.
const IMAGE_MODEL = process.env.IMAGE_MODEL || "gpt-image-2.5-sunburst";
const KLING_MODEL = process.env.KLING_MODEL || "fal-ai/kling-video/v2.1/master/image-to-video";
const OUT = path.resolve("public", "media");
fs.mkdirSync(OUT, { recursive: true });

const IMAGE_PROMPT = `Ultra-detailed cinematic food photograph, 3:2 landscape. Lebanese mixed grill on a traditional charcoal mangal at night in a stone-walled restaurant in Tyre: skewers of lamb kafta, shish tawouk and lamb cubes lying across the grate, deeply charred edges, glistening juices. Beneath them a bed of orange-red glowing embers and grey ash. Thick soft steam and thin smoke rise from the coals in graceful curling ribbons, lit from below by the embers and from behind by warm gold rim light. Shallow depth of field, 85mm lens, macro texture on the meat and charcoal, floating sparks. Deep teal and charcoal shadows, rich amber highlights. The left third of the frame is darker and calmer, left empty for text. Photorealistic, appetising, premium, no people, no text, no logo.`;

// Calm version: no rising flames, sparks or flare-ups; only a faint wisp of smoke.
const VIDEO_PROMPT = `Slow, gentle cinematic push-in on a charcoal grill at night. The coals glow softly and steadily beneath the skewers, calm and low, with no flames. Only a faint, thin wisp of smoke drifts lazily in the background. The skewers stay still and juicy, with tiny droplets of fat glistening. Warm candlelight flickers softly in the background, the harbour lights shimmer gently on the water. Warm golden light, shallow depth of field, steady camera, film look. No people, no text, no cuts.`;
const NEGATIVE = "flames, fire, rising flames, flare-ups, sparks, flying embers, rising sparks, thick smoke, billowing smoke, explosion, people, hands, text, logo, watermark, cartoon, blur, distortion, flicker, extra objects";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const stillPath = path.join(OUT, "hero-poster.png");
let imgBuf;
if (process.env.REUSE_STILL === "1" && fs.existsSync(stillPath)) {
  // Keep the still you already like and only remake the film.
  console.log("1/3 Reusing existing", stillPath);
  imgBuf = fs.readFileSync(stillPath);
} else {
  console.log(`1/3 Generating still with ${IMAGE_MODEL} ...`);
  const imgRes = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: IMAGE_MODEL, prompt: IMAGE_PROMPT, size: "1536x1024", quality: "high", n: 1 }),
  });
  const imgJson = await imgRes.json();
  if (!imgRes.ok) { console.error("Image error:", JSON.stringify(imgJson)); process.exit(1); }
  const item = imgJson.data[0];
  imgBuf = item.b64_json ? Buffer.from(item.b64_json, "base64") : Buffer.from(await (await fetch(item.url)).arrayBuffer());
  fs.writeFileSync(stillPath, imgBuf);
  console.log("   saved", stillPath);
}

console.log(`2/3 Sending to Kling (${KLING_MODEL}) ...`);
const dataUri = "data:image/png;base64," + imgBuf.toString("base64");
const input = { prompt: VIDEO_PROMPT, negative_prompt: NEGATIVE, image_url: dataUri, duration: "5", cfg_scale: 0.5 };
if (process.env.LOOP === "1") input.tail_image_url = dataUri; // same frame at the end = seamless loop (supported on some Kling versions)
const headers = { Authorization: `Key ${FAL_KEY}`, "Content-Type": "application/json" };
const sub = await fetch(`https://queue.fal.run/${KLING_MODEL}`, { method: "POST", headers, body: JSON.stringify(input) });
const subJson = await sub.json();
if (!sub.ok) { console.error("Kling error:", JSON.stringify(subJson)); process.exit(1); }

for (;;) {
  await sleep(6000);
  const st = await (await fetch(subJson.status_url, { headers })).json();
  console.log("   status:", st.status);
  if (st.status === "COMPLETED") break;
  if (st.status === "FAILED" || st.error) { console.error(JSON.stringify(st)); process.exit(1); }
}
const result = await (await fetch(subJson.response_url, { headers })).json();
const videoUrl = result?.video?.url;
if (!videoUrl) { console.error("No video in result:", JSON.stringify(result)); process.exit(1); }

console.log("3/3 Downloading video ...");
const vid = Buffer.from(await (await fetch(videoUrl)).arrayBuffer());
fs.writeFileSync(path.join(OUT, "hero.mp4"), vid);
console.log("Done. public/media/hero.mp4 and hero-poster.png are ready. Refresh the site.");
