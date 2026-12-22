# Gym Guide

A free, installable web app for gym beginners. No server, no database, no API key.

- **My gym**: the user names their gym and adds machines by scanning or from the list, grouped by body area
- **Machines**: 32 machines and 41 exercises, each with a 3D animation of right form and a common mistake
- **Scan**: recognises a machine from a photo, on the phone. The photo is never uploaded
- **Workout days**: six ready plans that use the user's saved machines first
- User data (saved machines and photos) stays in the phone's browser storage

## Run
    npm install
    npm run dev

## Publish free
Live app: https://shailendra-niranjan.github.io/gym-guide/

    npm run publish-site
Builds the app and updates GitHub Pages. The `dist` folder also works on any other static host with https.

## Add or change a machine
1. Guide text: `src/data.ts`
2. Animation: `src/scenes.ts`
3. `npm run check` (limbs stay attached, every guide has an animation)
4. Open `/sheet.html` while `npm run dev` is running to see every animation
5. If you changed `look`: `npm run embed && npm run scan-test`

## Scanner accuracy
| Photos | First guess | Top 3 |
|---|---|---|
| 118 of people exercising (free-exercise-db) | 74% | 92% |
| 71 catalogue pictures from an Indian machine maker | 80% | 96% |
| 15 openly licensed web photos | 93% | 93% |
| 2 phone photos from an Indian gym | 1 of 2 | 2 of 2 |

About half of the catalogue pictures helped choose the wording; on the unseen half plus the web photos it was 88% and 95%.
The catalogue and web pictures are not stored in this repo.
Still weak: hip thrust, seated biceps curl with a back rest, plate-loaded pec deck, and leg extension vs leg curls.
Try your own: `npx tsx scripts/try.ts photo.jpg`

Form instructions should be checked by a qualified trainer before public launch.
