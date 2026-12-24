# Art style: light, line and finish

This guide covers how a fighter's drawings are shaded and outlined so the cast shares one light. `docs/art.md` covers
the data model, clips and tests. Read that first.

The helpers are in `src/render/rig/shade.ts`. They take path data and return path data, import nothing from Pixi and
run once, when the art module loads. The worked example is the Duck, `src/fighters/duck/art/parts.ts`.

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
edge, so it needs no mask. It stops halfway across the form, so a wide band on a narrow part only gets thinner.

`taper(points, width)` draws a crease or fold that swells in the middle and ends in points. It needs at least three
points.

## Starting sizes

These are the Duck's, in rig units. He is 11 units tall and his belly is 3.35 in radius.

| Part                 | Belly                 | Head                  |
| -------------------- | --------------------- | --------------------- |
| Outline, thin, thick | 0.19, 0.38            | 0.19, 0.38            |
| Shadow               | 1.25 wide, spread 105 | 0.85 wide, spread 105 |
| Highlight            | 0.5 wide, inset 0.38  | 0.5 wide, inset 0.38  |
| Rim                  | 0.2 wide, inset 0.1   | 0.2 wide, inset 0.1   |

Lines inside the silhouette, such as the eye's edge, are 0.2.

## Colors

Give each material a base, a `Lo`, a `Hi` and, once per palette, a `rim`. Use palette keys, never literal colors, so
every costume shades itself. All palettes of a fighter must have the same keys.

- **Shadow.** Shift the hue as well as the brightness. The Duck's yellow `#ffe812` goes to orange `#f5a800`, his red
  costume goes to crimson and his blue one to a deeper blue.
- **Highlight.** A pale tint of the base, `#fffbd0` on yellow. Leave room for it: on the Duck's old pure yellow, `#ffff00`,
  the highlight barely showed at match size, so the base is now a little deeper.
- **Rim.** Pale and cool, `#d8f4ff` on yellow. On a dark costume use a mid blue, because near-white looks like a scratch.
- **Outline.** A very dark version of the base, `#4a2c00` on yellow. Set it for every costume.
- **Thin parts.** A part made only of line, like the Duck's legs, needs a lighter color than the outline. In the
  outline's brown his legs vanished against a dark background.

## Eyes

Back to front: the white, the iris, a lighter patch low in the iris, the pupil, a small white highlight at the upper
left of the pupil, then the edge line. Clip the iris and pupil to the white with `lens` in the Duck's `parts.ts`. Move
the highlight with the iris when the eye looks up or down.

## Curves

`rigPath` in `src/render/rig/view.ts` tells Pixi to keep curves within about 0.02 units. Pixi's default suits drawings
measured in pixels and showed as corners on fighters. Four curves are enough for a circle now. Don't split arcs to hide
corners.

## Limits

- Don't move a bone, a clip key or a hit frame to suit the shading.
- An outline drawn as a fill counts in `poseBounds`, and a `stroke` does not add its width. Changing one to the other can
  move a fighter off the floor in the tests. Keep whichever the part uses.
- Coverage tests count filled paths. Shading inside a form can't break them, but shrinking a form can.

## Checklist

1. The fighter's `art/index.test.ts`, `src/fighters/swingChecks.test.ts` and `src/render/rig/svg.test.ts` pass unchanged.
2. Every costume has been looked at, not only the default.
3. Every clip has been looked at facing both ways, enlarged and at match size.
4. The portrait, the HUD icon and the stock icon have been checked. They come from the same symbols.
5. Match-state hashes are the same before and after.
6. The four-fighter frame time has been measured before and after on the same machine, with the two builds taking turns.

## Mistakes to avoid

- **Contact shadow over a highlight.** The Duck's neck shadow cut his belly highlight with a hard edge. The belly's
  highlight now sits lower, clear of the shadow. `lit` takes the angle as `glint`.
- **Shading past a notch.** The first `band` pushed the Duck's wing shadow out through the notch under the wing tip, as
  orange spots outside the outline. `band` now stops halfway across the form. Check notches and tips at high zoom anyway.
- **Capturing from the dev server too early.** On a busy machine the page was still loading and the shot was blank. Build
  first, serve the build, and wait for `document.body.dataset.ready`.
- **Editing during a capture.** The dev server serves the edited file, so the "before" picture shows the change. Capture
  each version from its own build.
