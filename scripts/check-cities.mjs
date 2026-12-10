#!/usr/bin/env node
// Guards for data/cities.json. Runs before every build.
// Usage: node scripts/check-cities.mjs [path-to-cities.json]
import { readFileSync } from "node:fs";

const EXPECTED_COUNT = 200;
const REGIONS = new Set([
  "Europe",
  "Asia",
  "Middle East",
  "Africa",
  "North America",
  "Latin America & Caribbean",
  "Oceania",
]);
const REQUIRED_TEXT = ["name", "country", "region", "blurb", "december"];
const ALLOWED_KEYS = new Set([...REQUIRED_TEXT, "rank", "lat", "lng", "advisory"]);
// The city card is 320px wide; longer copy pushes it off short screens.
const MAX_LENGTH = { blurb: 170, december: 130 };

const path = process.argv[2] ?? new URL("../data/cities.json", import.meta.url);

let cities;
try {
  cities = JSON.parse(readFileSync(path, "utf8"));
} catch (error) {
  console.error(`check-cities: could not read ${path}: ${error.message}`);
  process.exit(1);
}

const errors = [];

if (!Array.isArray(cities)) {
  errors.push("The file must contain a JSON array of cities.");
  cities = [];
}

if (cities.length !== EXPECTED_COUNT) {
  errors.push(`Expected ${EXPECTED_COUNT} cities, found ${cities.length}.`);
}

const seenNames = new Map();

cities.forEach((city, index) => {
  const where = `Entry ${index + 1} (${city?.name ?? "unnamed"})`;

  if (city.rank !== index + 1) {
    errors.push(
      `${where}: rank is ${city.rank}, expected ${index + 1}. Keep the list in rank order with no gaps or repeats.`,
    );
  }

  for (const field of REQUIRED_TEXT) {
    if (typeof city[field] !== "string" || city[field].trim() === "") {
      errors.push(`${where}: "${field}" is missing or empty.`);
    }
  }

  for (const key of Object.keys(city)) {
    if (!ALLOWED_KEYS.has(key)) {
      errors.push(`${where}: unknown field "${key}". Allowed: ${[...ALLOWED_KEYS].join(", ")}.`);
    }
  }

  if (typeof city.region === "string" && !REGIONS.has(city.region)) {
    errors.push(`${where}: region "${city.region}" must be one of: ${[...REGIONS].join(", ")}.`);
  }

  if (typeof city.lat !== "number" || city.lat < -90 || city.lat > 90) {
    errors.push(`${where}: lat ${city.lat} must be a number from -90 to 90.`);
  }
  if (typeof city.lng !== "number" || city.lng < -180 || city.lng > 180) {
    errors.push(`${where}: lng ${city.lng} must be a number from -180 to 180.`);
  }
  if (city.lat === 0 && city.lng === 0) {
    errors.push(`${where}: coordinates are 0,0, which looks like a placeholder.`);
  }

  if ("advisory" in city && city.advisory !== true) {
    errors.push(`${where}: "advisory" must be true, or left out entirely.`);
  }

  for (const [field, max] of Object.entries(MAX_LENGTH)) {
    if (typeof city[field] === "string" && city[field].length > max) {
      errors.push(`${where}: "${field}" is ${city[field].length} characters; keep it to ${max} or fewer.`);
    }
  }

  for (const [field, value] of Object.entries(city)) {
    if (typeof value === "string" && value.includes("—")) {
      errors.push(`${where}: "${field}" contains an em dash. Use a comma, period, colon or parentheses.`);
    }
  }

  if (typeof city.name === "string") {
    const key = city.name.toLowerCase();
    if (seenNames.has(key)) {
      errors.push(`${where}: duplicate name, already used by entry ${seenNames.get(key)}.`);
    } else {
      seenNames.set(key, index + 1);
    }
  }
});

if (errors.length > 0) {
  console.error(`check-cities: ${errors.length} problem(s) in ${path}`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`check-cities: ${cities.length} cities OK`);
