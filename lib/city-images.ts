import data from "@/data/city-images.json";
import { BASE_PATH } from "@/lib/base-path";

/** One Wikimedia Commons photo per city. `npm run check:images` guards the shape. */
export type CityImage = {
  rank: number;
  /** Path under public/, e.g. cities/14-prague.jpg */
  file: string;
  width: number;
  height: number;
  artist: string;
  license: string;
  licenseUrl: string;
  /** The file's Wikimedia Commons page. */
  source: string;
  commonsFile: string;
  article: string | null;
};

const IMAGES = new Map((data as CityImage[]).map((image) => [image.rank, image]));

export function cityImage(rank: number) {
  return IMAGES.get(rank);
}

export function cityImageSrc(image: CityImage) {
  return `${BASE_PATH}/${image.file}`;
}

/** Start downloading a city's photo before its popup opens. */
export function preloadCityImage(rank: number) {
  const image = IMAGES.get(rank);
  if (image) new Image().src = cityImageSrc(image);
}
