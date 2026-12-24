# Art style: light, line and finish

This guide covers how a fighter's drawings are shaded and outlined so the cast shares one light. `docs/art.md` covers
the data model, clips and tests. Read that first.

The helpers are in `src/render/rig/shade.ts`. They take path data and return path data, import nothing from Pixi and
run once, when the art module loads. There are two worked examples. The Duck, `src/fighters/duck/art/parts.ts`, was flat
and got every layer. Papa Louie, `src/fighters/papa-louie/art/parts.ts`, already had hand-drawn shading, and got the
shared light in its place.

## Where to start

Use the helpers in this order. The first two cover most of a fighter.

1. `form` on each large closed shape that has its own outline, such as a head, a body or a paw.
2. `band` towards `SHADE_SIDE` on a shape that must keep its own outline. Papa Louie's `lit` does this: it
   returns the shadow and the highlight to lay over the shape.
3. `inked` in place of an even outline, once the shading is right.

Start with the body, then the head, then the limbs, and look at the fighter at match size after each. Do the props and
the other costumes' hats last, but do them: a prop with the old flat colors stands out in the fighter's hand.

## The light

| Constant     | Degrees | Meaning                                     |
| ------------ | ------- | ------------------------------------------- |
| `KEY_LIGHT`  | -128    | The main light, from the upper left         |
| `SHADE_SIDE` | 52      | The side in shadow, opposite the main light |
| `RIM_SIDE`   | 32      | The thin cool light on the lower right edge |

Angles are y down: 0 points right, 90 down, -90 up. Symbols are drawn facing right, and the renderer mirrors the whole
fighter when it faces left, so the light mirrors with it. A symbol on a bone that turns carries its shading round too.

## The layers of a form

Draw every closed form in this order, back to front:

1. The outline, `inked(d, thin, thick)`: the form grown by `thin` towards the light and `thick` on the shaded side.
2. The base color, the path itself.
3. The shadow, `band(d, { towards: SHADE_SIDE, width })`.
4. Contact shadows, where another part sits on this one.
5. The highlight, `band` towards `KEY_LIGHT` with an `inset`, so it floats inside the edge.
6. The rim, a thin `band` towards `RIM_SIDE`.

`form(d, material, options)` returns all of them except contact shadows:

```ts
const FUR: Material = { line: 'line', base: 'fur', shade: 'furLo', light: 'furHi', rim: 'rim' };
export const paw = form(PAW, FUR, { ink: [0.16, 0.34], shade: 0.9, light: 0.35, rim: 0.16 });
```

A `band` is widest where the edge faces `towards` and tapers to nothing `spread` degrees away. It follows the form's own
edge, so it needs no mask. It stops halfway across the form, so a wide band on a narrow part only gets thinner. At a
sharp corner it makes one straight cut. Raise `samples` from 48 to 72 or more for a shape with many small bumps.

Shade one round form at a time. A single path with a bump on it, such as a hand with its thumb, gets a wobbly shadow at
the notch and a stray highlight on the bump. Draw the bump as its own form behind or in front, and shade both.

## Starting sizes

These are the Duck's, in rig units. He is 11 units tall and his belly is 3.35 in radius. One unit is 5.3 pixels at the
closest regular camera zoom, so a strip under 0.1 units wide is half a pixel and nobody will see it.

| Part                 | Belly                 | Head                  |
| -------------------- | --------------------- | --------------------- |
| Outline, thin, thick | 0.19, 0.38            | 0.19, 0.38            |
| Shadow               | 1.25 wide, spread 105 | 0.85 wide, spread 105 |
| Highlight            | 0.5 wide, inset 0.38  | 0.5 wide, inset 0.38  |
| Rim                  | 0.2 wide, inset 0.1   | 0.2 wide, inset 0.1   |

Lines inside the silhouette, such as the eye's edge, are 0.2.

Every fighter needs a dark line round the whole figure, 0.3 to 0.4 units wide on average, which is 1.6 to 2.1 pixels in a
match. The Duck's 0.19 and 0.38 come out at 1.9 pixels. A thinner or paler line breaks up against the sky, and a thicker
one stands out next to the rest of the cast.

Papa Louie's, as widths for the shadow, highlight and rim. 0 leaves a strip out.

| Part        | Shadow            | Highlight | Rim  |
| ----------- | ----------------- | --------- | ---- |
| Coat        | 1.15              | 0         | 0.14 |
| Head        | 0.5               | 0         | 0.1  |
| Hat puff    | 0.62              | 0         | 0    |
| Apron       | 0.45              | 0.16      | 0    |
| Sleeve      | 0.75 of the wrist | 0         | 0    |
| Trouser leg | 0.7 of the ankle  | 0         | 0    |
| Neckerchief | 0.3               | 0.1       | 0    |
| Small props | 0.15 to 0.25      | 0 to 0.1  | 0    |

If a large part still looks flat between its strips, fill it with a radial gradient in place of its base color. Center it
towards the light and go from the base to `Lo`, as `soft` does in Papa Louie's `parts.ts`. To start from `Hi`, put the
center outside the form, or the highlight drawn over it disappears. Put the last stop at offset 1 and make the radius
large instead. In a match, a gradient that ends part way out comes out too solid. A helper that moves or scales shapes has
to do the same to their gradients. In a test, `gradientFaults` in `src/render/rig/shadeChecks.ts` finds light from the
wrong side, a hidden highlight, a last stop short of the end, and a gradient that leaves the form one color. It can't
tell that a gradient is a little off its place, so look at the picture too.

White cloth gets no highlight, because nothing is lighter than it. Give the rim only to the two or three largest forms.
On every part it turns into noise at match size.

## Colors

Give each material a base, a `Lo`, a `Hi` and, once per palette, a `rim`. Use palette keys, never literal colors, so
every costume shades itself. All palettes of a fighter must have the same keys. The first two colors that aren't black
or white are the costume's swatch on the character select screen, so add new keys further down.

- **Shadow.** Shift the hue as well as the brightness. The Duck's yellow `#ffe812` goes to orange `#f5a800`, his red
  costume goes to crimson and his blue one to a deeper blue.
- **Highlight.** A pale tint of the base, `#fffbd0` on yellow. Leave room for it: on the Duck's old pure yellow, `#ffff00`,
  the highlight barely showed at match size, so the base is now a little deeper.
- **Rim.** Cooler than the base, `#d8f4ff` on yellow. A bright one is fine if it is thin, up to 0.2 units, and stays on the
  lower right. A bright rim that runs on round the form looks like a second outline, and a wide one makes the fighter look
  lit from the wrong side. On a dark costume use a mid blue, because near-white looks like a scratch.
- **Outline.** A very dark version of the base, `#4a2c00` on yellow. Set it for every costume.
- **Thin parts.** Draw a thin leg or stalk as a form with its own outline, not as one line. In the outline's color a single
  line vanishes against a dark background, and in a lighter color it has no edge against the sky.

## Eyes

Back to front: the white, the iris, a lighter patch low in the iris, the pupil, a small white highlight at the upper
left of the pupil, then the edge line. Clip the iris and pupil to the white with `lens` in the Duck's `parts.ts`. Move
the highlight with the iris when the eye looks up or down.

## Curves

`rigPath` in `src/render/rig/view.ts` keeps a curve within a third of a pixel at the size it is drawn, so a circle needs
only its usual four curves. Don't split arcs to hide corners.

## Shadows from another part

A contact shadow belongs to the symbol it falls on, so it stays there when the part that casts it moves away. The Duck's
head stretches far from his body in some attacks, and the shadow it left behind looked like an orange cap on his back.

Draw a second symbol without the shadow and swap it in while the parts are apart. `neckShadow` in the Duck's `poses.ts`
does that for every clip: it samples the head on each frame and adds keys that only change the belly's symbol. If two
parts never separate, one symbol is enough.

## Limits

- Don't move a bone, a clip key or a hit frame to suit the shading.
- An outline drawn as a fill counts in `poseBounds`, and a `stroke` does not add its width. Changing one to the other can
  move a fighter off the floor in the tests. Keep whichever the part uses. To make a filled outline wider, add a
  stroke along its edge that is twice the difference wide, as `limbLine` in Papa Louie's `parts.ts` does.
- Some clips work out where the floor is from the drawn parts, as Snail Bob's `motion.ts` does. There, shading that passes
  a form by a hundredth of a unit moves him. Compare every frame's pose and `poseBounds` before and after.
- Coverage tests count filled paths. Shading inside a form can't break them, but shrinking a form can.
- One light for the whole fighter. Shading turns with its bone, so in a roll the shadow is briefly on the wrong side.
  Leave it. A few frames of that cost less than a second set of drawings.

## Cost

Every strip is another shape to fill on every frame, so spend them on large forms. Four copies of a fighter on Battlefield
may add at most 100,000 corners and 60 draw calls to a frame. Count them. Frame times vary more from run to run than the
art changes them.

Pixi cuts every curve into short straight lines, and each point where two of them meet is a corner. A symbol with 200
corners or more gets a draw call of its own, and a smaller one is drawn together with its neighbors. So a small part
that a fighter has many of, such as the outline of an arm or a leg, has to stay under 200. A stroke takes many more
corners than a fill. A stroke all the way round one of Papa Louie's limbs took 203. Leave it out where the next part
always covers the end, such as the elbow, the knee and the ankle, and he is at 143. A wrist shows when the hand bends,
so there the stroke goes all the way round, with one curve for the end and not two. That takes 195.

If you time it as well, compare two builds, not two moments: build both versions, serve each on its own port, and step
the same seeded match in one browser, the builds taking turns every few frames, for at least 300 frames each. Elapsed
time is unreliable on a busy machine, so compare the processor time the browser used. Time a build against itself first.
If that differs by more than a percent or two, the machine is too busy to measure.

## Looking at the result

`npm run build`, then `npx vite preview`. Contact sheets of any clips come from the fighter lab:

    /lab.html?scene=fighter&fighter=duck&sheet=1&states=idle@0,run@6,fair@10&palette=default&zoom=12

Leave out `palette` for the default look, and lower `zoom` to about 5 for match size. A Final Smash needs less, or it
leaves the cell. For a match, `/?harness&quality=full` shows the real backdrops. Wait for `document.body.dataset.ready`
to be `true` before taking a picture.

## Checklist

1. The fighter's `art/index.test.ts`, `src/fighters/swingChecks.test.ts` and `src/render/rig/svg.test.ts` pass
   unchanged.
2. Every costume has been looked at, not only the default. Look at the darkest one first. A light outline that is heavier
   on the shaded side, or a wide bright rim, makes it look lit from the wrong side.
3. Every clip has been looked at facing both ways, enlarged and at match size.
4. The portrait, the HUD icon and the stock icon have been checked. They come from the same symbols. See-through
   gradient stops show in all of them. End a see-through radial gradient at alpha 0, because Pixi first fills the whole
   shape with its last color.
5. Match-state hashes are the same before and after.
6. The corners and draw calls have been counted before and after, as above.

## Mistakes to avoid

- **Contact shadow over a highlight.** The Duck's neck shadow cut his belly highlight with a hard edge. The belly's
  highlight now sits lower, clear of the shadow. `glint` in his `parts.ts` sets its angle.
- **Rim light where two parts join.** The rim on the Duck's head ran across his chest and cut the head off the belly. It
  now stops where the belly starts. Put a rim only on an edge with nothing else of the
  fighter behind it.
- **The old shading left on the lit side.** Papa Louie's round hat, his cap and several props had hand-drawn shadows on the
  left, and the new light made that obvious. Look for old `Lo` shapes and replace them, don't add to them.
- **Light everywhere at once.** A highlight, a rim and a crease on one small part turn to mud at match size. If a part
  looks busy at zoom 5, take the rim off first.
- **A strip on a thin limb.** On a limb less than about 0.35 units in radius, a strip comes out lumpy at the joints. Draw
  the limb in its shadow color and lay a slimmer one in the base color over it, moved towards the light. `litTube` in
  Fireboy's `parts.ts` does that.
- **A strip on a small round form.** On an eye or a short, uneven blob, the inner edge of a strip comes out wavy when the
  fighter is drawn large. Fill the form with its shadow color and draw the lit part over it as a smooth shape of its own.
  Snail Bob's shell, head and eyes do that in his `parts.ts`. It also takes fewer points than a strip.
- **A round end on a limb that stretches.** A bone that stretches to reach also stretches the outline round both ends of
  the limb, which turns into a black loop at each joint. If the next part's round end lies over the far joint, draw that
  end nearly flat, as `upperArm` in Papa Louie's `parts.ts` does. The shoulder has to stay round, so while the arm reaches
  far overhead put it behind the body with `z`, as `ARM_BEHIND` in Papa Louie's `attacks.ts` does.
- **Capturing from the dev server.** On a busy machine the page is still loading and the picture is blank, and it serves
  edits made since. Capture each version from its own build.
