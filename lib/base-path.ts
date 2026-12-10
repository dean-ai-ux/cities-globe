/**
 * GitHub Pages serves the site under /<repo-name>. The deploy workflow sets
 * NEXT_PUBLIC_BASE_PATH at build time; local dev leaves it empty. Plain asset
 * URLs (textures, photos) need it added by hand.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
