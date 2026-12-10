#!/usr/bin/env node
// Guards for data/city-images.json and the photos in public/. Runs before every build.
// Usage: node scripts/check-images.mjs [path-to-city-images.json] [public-dir]
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const manifestPath = process.argv[2] ?? join(root, "data/city-images.json");
const publicDir = process.argv[3] ?? join(root, "public");
const cities = JSON.parse(readFileSync(join(root, "data/cities.json"), "utf8"));

// The popup shows photos up to 560px wide, as a 16:10 crop.
const MIN_WIDTH = 560;
const MAX_HEIGHT_RATIO = 0.75;
const MAX_BYTES = 400_000;
const FREE_LICENSE = /^(CC BY(-SA)? \d\.\d( [a-z]{2})?|CC0|Public domain|FAL|Attribution|Copyrighted free use)$/;
const ALLOWED_KEYS = new Set([
  "rank", "file", "width", "height", "artist", "license", "licenseUrl", "source", "commonsFile", "article",
]);

let images;
try {
  images = JSON.parse(readFileSync(manifestPath, "utf8"));
} catch (error) {
  console.error(`check-images: could not read ${manifestPath}: ${error.message}`);
  process.exit(1);
}

const errors = [];
if (!Array.isArray(images)) {
  errors.push("The file must contain a JSON array of photos.");
  images = [];
}
if (images.length !== cities.length) {
  errors.push(`Expected ${cities.length} photos (one per city), found ${images.length}.`);
}

images.forEach((image, index) => {
  const city = cities[index];
  const where = `Photo ${index + 1} (${city?.name ?? "no matching city"})`;

  if (image.rank !== index + 1) {
    errors.push(`${where}: rank is ${image.rank}, expected ${index + 1}. Keep one photo per city, in rank order.`);
  }

  for (const key of Object.keys(image)) {
    if (!ALLOWED_KEYS.has(key)) errors.push(`${where}: unknown field "${key}".`);
  }

  if (typeof image.file !== "string" || !new RegExp(`^cities/${index + 1}-[a-z0-9-]+\\.jpg$`).test(image.file)) {
    errors.push(`${where}: file "${image.file}" should look like cities/${index + 1}-<name>.jpg.`);
  } else {
    const path = join(publicDir, image.file);
    if (!existsSync(path)) {
      errors.push(`${where}: ${image.file} is missing from public/.`);
    } else {
      const bytes = readFileSync(path);
      if (bytes.length === 0 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
        errors.push(`${where}: ${image.file} is not a JPEG.`);
      }
      if (statSync(path).size > MAX_BYTES) {
        errors.push(`${where}: ${image.file} is ${Math.round(statSync(path).size / 1000)} KB; keep photos under ${MAX_BYTES / 1000} KB.`);
      }
    }
  }

  if (!Number.isInteger(image.width) || image.width < MIN_WIDTH) {
    errors.push(`${where}: width ${image.width} is under ${MIN_WIDTH}px and will look soft in the popup.`);
  }
  if (!Number.isInteger(image.height) || image.height <= 0 || image.height / image.width > MAX_HEIGHT_RATIO + 0.01) {
    errors.push(`${where}: height ${image.height} is missing or taller than 4:3. Run scripts/process-city-images.py.`);
  }

  for (const field of ["artist", "license", "source"]) {
    if (typeof image[field] !== "string" || image[field].trim() === "") {
      errors.push(`${where}: "${field}" is missing; every photo needs a credit.`);
    }
  }
  if (typeof image.license === "string" && image.license && !FREE_LICENSE.test(image.license)) {
    errors.push(`${where}: license "${image.license}" is not on the free-license list (GFDL is excluded on purpose).`);
  }
  if (typeof image.source === "string" && image.source && !image.source.startsWith("https://commons.wikimedia.org/")) {
    errors.push(`${where}: source should be the file's Wikimedia Commons page.`);
  }
});

if (errors.length > 0) {
  console.error(`check-images: ${errors.length} problem(s) in ${manifestPath}`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`check-images: ${images.length} photos OK`);
