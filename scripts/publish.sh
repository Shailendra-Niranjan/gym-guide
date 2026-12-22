#!/bin/sh
# Builds the app and publishes it to GitHub Pages (the gh-pages branch).
set -e
cd "$(dirname "$0")/.."
npx tsx scripts/check.ts
npm run build
touch dist/.nojekyll
export GIT_INDEX_FILE="$(git rev-parse --absolute-git-dir)/publish-index"
rm -f "$GIT_INDEX_FILE"
git --work-tree=dist add -A -f .
tree=$(git write-tree)
rm -f "$GIT_INDEX_FILE"
old=$(git ls-remote origin refs/heads/gh-pages | cut -f1)
[ -n "$old" ] && git fetch -q origin gh-pages
new=$(git commit-tree "$tree" ${old:+-p "$old"} -m "Publish $(git rev-parse --short HEAD)")
git push origin "$new:refs/heads/gh-pages"
