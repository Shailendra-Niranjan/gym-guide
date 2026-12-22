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
118 photos of people exercising (free-exercise-db): right machine first 73%, in the top 3 90%.
2 phone photos from a real gym (incline and decline bench): both right first. The settings were chosen with these two in view, so they are not proof for new photos.
Try your own: `npx tsx scripts/try.ts photo.jpg`
Not tested: lateral raise, hip thrust and assisted pull-up machines.

Form instructions should be checked by a qualified trainer before public launch.
