# Around the World in 200 Cities

A holiday globe of the 200 cities ranked in Lonely Planet's *The Cities Book*. Scroll the list to fly around a nighttime Earth. Pick a city from the list or the globe, then zoom in to see more names. Each city has a short note and a line on what it's like in December.

Live site: https://deandowling.com/cities-globe/ (the account's GitHub Pages sites are served on that domain)

## Where the data comes from

- **Ranks and city names** follow a [fan transcription](https://caroline-and-stephen.com/welcome-to-our-travel-blog/200-2/) of the book's list. The transcription doesn't say which edition it comes from, and some entries (Aleppo, Damascus, Kabul) suggest an earlier edition than 2017. Treat the ranks as that list, not as verified against a copy of the book.
- **City notes and December notes** were written for this project. None of the book's text is reproduced.
- **Coordinates** were entered by hand and checked against Natural Earth's populated places. Every city is within 20 km of its Natural Earth match, apart from four towns too small to be in that dataset (Bled, Hoi An, Carcassonne and Essaouira).
- **Ambiguous names** were resolved as Antigua (Guatemala), Georgetown (Guyana), Granada (Nicaragua) and Saint-Denis (Réunion).
- Cities with `"advisory": true` show a note to check government travel advisories.

This project isn't affiliated with Lonely Planet.

## Stack

Next.js (static export), TypeScript, Tailwind CSS and shadcn/ui, with [react-globe.gl](https://github.com/vasturiano/react-globe.gl) for the globe. The Earth texture comes from the `three-globe` package's examples.

- `components/ui/interactive-globe-explorer.tsx`: the globe, the scrolling list and the city card
- `components/snowfall.tsx`: background snow (a still frame when reduced motion is on)
- `data/cities.json`: the 200 cities, in rank order
- `scripts/check-cities.mjs`: guards for the data, run before every build

## Run it

```bash
npm install
npm run dev -- --port 3000
```

## Check the data

```bash
npm run check:data
```

The check fails the build if the list isn't exactly ranks 1 to 200 in order, a field is missing or unknown, a region is misspelled, coordinates are out of range or 0,0, a note is too long for the card, a name repeats or any text contains an em dash.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds with `NEXT_PUBLIC_BASE_PATH=/<repo-name>` and publishes `out/` to GitHub Pages.
