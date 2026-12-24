# The verify skill's fighter-select and match-loop on the branch.
cd "$REPO" || exit 1
v=.claude/skills/verify-coolmathsmash/scripts/verify.mjs; export VERIFY_PORT=5490; code=0
node $v launch && node $v doctor || exit 1
for s in fighter-select match-loop; do node $v drive --scenario $s --out "$OUT/verify-$s"; r=$?; echo "$s exit $r"; [ $r = 0 ] || code=1; done
node $v cleanup --out "$OUT/verify-match-loop"; exit $code
