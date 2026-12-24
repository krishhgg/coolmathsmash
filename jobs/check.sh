# Types, lint, formatting and the unit tests a fighter's art can break. TESTS adds more test files or folders.
cd "$REPO" || exit 1
code=0; run() { echo "\$ $*"; "$@" || code=1; }
run npx tsc --noEmit
run npx eslint "src/fighters/$FIGHTER" src/render/rig
run npx prettier --check "src/fighters/$FIGHTER" src/render/rig docs
run npx vitest run "src/fighters/$FIGHTER" src/fighters/fighters.test.ts src/fighters/importOrder.test.ts src/render/rig src/render/hud $TESTS
echo "check exit $code"; exit $code
