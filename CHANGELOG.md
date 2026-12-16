# Changelog

All notable changes to hard-reset are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
follows [Semantic Versioning](https://semver.org/) from 1.0; before it, a minor
version may break.

## [Unreleased]

## [0.2.0] - 2026-12-16

### Added

- A disabled control draws at full strength: `opacity: 1` on `<button>`,
  `<input>`, `<select>` and `<textarea>`, for Chromium, which dims a disabled
  select, and the text color on the parts of a disabled date or time field,
  for Safari, which grays them. Safari before 17 still lightens the text of a
  disabled input or textarea, which the known limitations now name.
- `$scope` on the mixin keeps the reset to a container and everything in it,
  for a kit embedded in a page it does not own: every rule takes the selector
  in `:where()`, which adds no specificity, `text-size-adjust` goes on the
  container, and `body`'s height is left out.

### Changed

- The known limitations name WebKit on Linux keeping its own font and color
  on a `<select>` that follows an `<audio>` or `<video>` with `controls`, when
  the styles load through a `<link>`. No rule reaches it; it is WebKit's.
- The known limitations name the 50% radius Chrome and Edge give a native
  radio from version 158 or earlier. It is drawn round anyway, and
  `appearance: none` takes the radius away.

### Fixed

- `import 'hard-reset/css'` and `import 'hard-reset'` pass TypeScript 6 and
  later, which refuse a side-effect import without type declarations.

## [0.1.0] - 2026-10-03

The first release.

### Added

- `hard-reset/css`, the reset prebuilt in `@layer reset`.
- `hard-reset/scss`, the `rules` mixin with no layer of its own, for a
  kit to include inside its own layer; `$cursor-property` names the link
  cursor's custom property.
- Rules the universal list cannot reach: the file input's button, the
  placeholder, a modal dialog's backdrop, table spacing, every open dialog's
  centering (in a rule apart from the popover's, so a browser without
  popovers still centers it), and `<q>`'s quotation marks.
- Text fields twenty characters wide in `ch`, the same in every engine, unless
  `size` or `cols` says otherwise.
- `text-decoration-skip-ink` inherits, like the other text properties.
- `text-size-adjust: 100%` beside the `-webkit-` form, for Chromium.
- `::-webkit-file-upload-button` reset like `::file-selector-button`, for
  Safari before 16.4, and a `100vh` body height before `100dvh`, for the
  browsers that predate it.
- A browser support section in the README: every browser with cascade layers
  (Chrome and Edge 99, Firefox 97, Safari 15.4).
- `$appearance` on the mixin takes controls out of the browser's drawing,
  one at a time: `none` for checkbox, radio, range, number, search, color,
  progress, meter and select, clearing the parts each engine draws as
  pseudo-elements; `base` or `base-closed` for select, the customizable
  select with or without its picker.
- A known limitations section in the README: what browsers set after the
  cascade, out of any stylesheet's reach.
