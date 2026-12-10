# Around the World in 200 Cities

A Christmas globe of the 200 cities ranked in Lonely Planet's *The Cities Book*, made as a gift: "Merry Christmas Mom! Here are some cities to consider living in." Scroll the list to fly around a nighttime Earth while Santa's sleigh flies laps around it. Click a city in the list or on the globe and the camera dives in, then a card grows out of the city with a photo, a short note and a line on what it's like in December. Zoom in to see more names.

Live site: https://deandowling.com/cities-globe/ (the account's GitHub Pages sites are served on that domain)

## Where the data comes from

- **Ranks and city names** follow a [fan transcription](https://caroline-and-stephen.com/welcome-to-our-travel-blog/200-2/) of the book's list. The transcription doesn't say which edition it comes from, and some entries (Aleppo, Damascus, Kabul) suggest an earlier edition than 2017. Treat the ranks as that list, not as verified against a copy of the book.
- **City notes and December notes** were written for this project. None of the book's text is reproduced.
- **Photos** come from Wikimedia Commons, one per city, each with its author, license and a link to its Commons page shown in the city's card. Most are the city's main image on Wikidata. Sixteen were picked by hand (listed with reasons in `scripts/fetch-city-images.mjs`) where that image was a collage, too small, GFDL-licensed or missing. Only free licenses are used (CC BY, CC BY-SA, CC0, public domain and similar).
- **Coordinates** were entered by hand and checked against Natural Earth's populated places. Every city is within 20 km of its Natural Earth match, apart from four towns too small to be in that dataset (Bled, Hoi An, Carcassonne and Essaouira).
- **Ambiguous names** were resolved as Antigua (Guatemala), Georgetown (Guyana), Granada (Nicaragua) and Saint-Denis (Réunion).
- Cities with `"advisory": true` show a note to check government travel advisories.

This project isn't affiliated with Lonely Planet.

## Stack

Next.js (static export), TypeScript, Tailwind CSS and shadcn/ui, with [react-globe.gl](https://github.com/vasturiano/react-globe.gl) for the globe. The Earth texture comes from the `three-globe` package's examples.

- `components/ui/interactive-globe-explorer.tsx`: the globe, the scrolling list and the click-in
- `components/city-popup.tsx`: the city card that grows out of the globe
- `lib/santa-sleigh.ts`: Santa, his sleigh and reindeer, drawn in the globe's 3D scene
- `components/snowfall.tsx`: background snow
- `data/cities.json`: the 200 cities, in rank order
- `data/city-images.json` and `public/cities/`: one photo per city, with credits

With reduced motion turned on, the snow holds still, Santa stays home and the card opens without the dive.

## Run it

```bash
npm install
npm run dev -- --port 3000
```

## Check the data

```bash
npm run check:data
```

Both checks run before every build.

- `scripts/check-cities.mjs` fails if the list isn't exactly ranks 1 to 200 in order, a field is missing or unknown, a region is misspelled, coordinates are out of range or 0,0, a note is too long for the card, a name repeats or any text contains an em dash.
- `scripts/check-images.mjs` fails if a city has no photo, a file is missing or isn't a JPEG, a photo is under 560px wide, taller than 4:3 or over 400 KB, a credit or source link is missing or a license isn't on the free list.

## Refresh the photos

```bash
node scripts/fetch-city-images.mjs /some/empty/folder
python3 -I scripts/process-city-images.py /some/empty/folder   # needs Pillow
npm run check:data
```

The first script downloads one photo per city and writes `data/city-images.json`. The second crops anything taller than 4:3, caps the width at 960px, writes `public/cities/` and records the final sizes.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds with `NEXT_PUBLIC_BASE_PATH=/<repo-name>` and publishes `out/` to GitHub Pages.
