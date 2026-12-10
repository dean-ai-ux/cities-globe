import data from "@/data/cities.json";

export const REGIONS = [
  "Europe",
  "Asia",
  "Middle East",
  "Africa",
  "North America",
  "Latin America & Caribbean",
  "Oceania",
] as const;

export type Region = (typeof REGIONS)[number];

export type City = {
  /** Position in the ranked list, 1 to 200. */
  rank: number;
  name: string;
  country: string;
  region: Region;
  lat: number;
  lng: number;
  /** One-line description written for this project. */
  blurb: string;
  /** What the city is like in December, written for this project. */
  december: string;
  /** True when current government travel advisories warn against visiting. */
  advisory?: boolean;
};

/** All 200 cities in rank order. `npm run check:data` guards the shape. */
export const CITIES = data as City[];
