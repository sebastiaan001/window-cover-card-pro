# Changelog

## 2.1.2

Ready for the Motionblinds changes in Home Assistant 2027.1.

- **Slats that turn 180°** (Motionblinds venetian and vertical blinds): the card reads from the cover where the slats are open and closed. They are drawn open at `50` and closed at `0` and `100`; before, closed slats at `100` were drawn as open. The percentage next to the slider is now how far the slats are open.
- **Slats that only tilt**: Open and Close turn them to the cover's own open and closed position.
- Your own buttons with a `tilt` number work as before, and so do slats that are open at `100`.
- **Motionblinds awnings**: the card already counted `100` as extended. Home Assistant 2027.1 does the same for Motionblinds, so they are now shown the right way round. The README explains what to check after the update.

## 2.1.1

- Roller shutter, awning and skylight: the bottom rail is as wide as the fabric. It stuck out on both sides of the window frame.
- Roller shutter and awning in a window with more than one pane: the bar between the panes no longer covers the handle.

## 2.1.0

**Curtains with two motors** (also vertical blinds). Set `left_bottom` and `right_bottom`:

- **A motor on each half**: one window with two halves, each with its own handle. Before, the card drew this as two windows with four pieces of fabric.
- **A motor on each edge of one curtain**: new, with `curtain_open: either`. Drag the left and the right edge; the fabric can hang anywhere in front of the window. The buttons are Left, Stop, Right and Close. Your own buttons can use `position: { left: …, right: … }`.
- An open door blocks closing: per half with `door_side`, and on both edges of a single curtain.
- Both are in the visual editor.

**Changed:** do you have two windows next to each other, with a curtain of two halves in each? The card now shows those two motors as one curtain. Make them two rooms, or set `curtain_open` to `left` or `right` to keep the separate windows.

## 2.0.8

Housekeeping; the card works the same.

- The raindrops, snowflakes and hailstones on the glass are now drawn by a few lines of code instead of being stored as long images. The card's file is 43 KB smaller. The drops fall in slightly different places than before.
- The changelog has its own file, `CHANGELOG.md`.
- README: the screenshot of the dark theme showed the light theme (since 2.0.1).

## 2.0.7

Bug fixes from a full review of the code. Every fix has a test.

**Editor**

- **Add button** starts from the buttons the room really has. For an awning, a curtain, a vertical blind or slats that only tilt it used Up / Stop / Down, so **Up** on an awning rolled it *out*.
- Editing a button that tilts the slats (`tilt`) no longer turns it into an empty script button. Tilt buttons can now be edited: **Tilt** is in the list of actions for blinds with slats.
- Editing a button with a position, or Stop, keeps its `door_check`.
- Choosing another blind type no longer removes the wall, ceiling, floor and sill settings.
- A room can be called "card": the name was wiped while you typed it.
- Buttons in the editor have their border and spacing back.

**Card**

- A message such as "The door is open…" no longer stays on the card for good when you leave the dashboard and come back (since 2.0.0-beta.4).
- If a blind never reaches the position you sent, the card goes back to the real position after 90 seconds, instead of only at the next state change.
- When Home Assistant refuses a command for a group of two blinds, the card goes back to their real position straight away.
- A blind with only a top rail can be dragged all the way open; it stopped at 92%.
- An impossible `window_panes` (such as `-1`) no longer breaks the card.
- Slats with only a `tilt` entity show the entity's name when the room has none, and say so when that entity doesn't exist.
- **All down** only asks for a second tap for rooms with a bottom rail that can go down.

## 2.0.6

- **Frosted glass follows the sky**: like clear glass, frosted glass now changes with the sun. By day it is light and milky; at dusk it takes on the evening colour; at night it turns dark, just a little hazier than the clear glass above it, the way frosted foil looks from inside after dark. With `sun_glass: false` it stays light as before.

## 2.0.5

- Fix: frosted glass is now drawn as what it usually is, foil on the glass, with only a faint edge where it stops. Before, a frame-coloured bar ran across the whole window above it, over the sashes and the mullion.

## 2.0.4

- **Breaking change: the old names are gone.** The card is now only `custom:window-cover-card-pro`; `custom:tdbu-blind-card-plus` (the name before 1.15.0) no longer works. The theme variables `tdbu-fabric-color`, `tdbu-rail-color` and `tdbu-frame-color` no longer work either; use `window-cover-fabric-color`, `window-cover-rail-color` and `window-cover-frame-color`.
- **Do you still use the old name?** Then the card shows "Custom element doesn't exist: tdbu-blind-card-plus". Change `type: custom:tdbu-blind-card-plus` to `type: custom:window-cover-card-pro` in your dashboard, and rename the theme variables if you set them. Nothing else changes: the rest of your card stays the same.
- The "Coming from TDBU Blind Card Plus" section is gone from the README; the troubleshooting list says what to change.

## 2.0.3

Nothing you'll notice: the card works and looks the same. Behind the scenes it is checked more thoroughly.

- **Lint**: ESLint now checks the card on every pull request. On 2.0.0-beta.4 it would have caught the `floor` mix-up straight away (a key used twice in the editor's texts).
- **Type check**: the card's comments now describe what a room, a position and a button are, and TypeScript checks the code against them, without a build step. While adding them, a few places that handed a number where text was expected now hand over text.
- Both run in GitHub next to the tests; `npm run check` runs everything locally.

## 2.0.2

- **Up and Down go all the way for a blind with one rail**: a roller blind, roller shutter, skylight, venetian blind or a bottom-up-only blind now goes to 0% and 100% with the standard buttons, instead of stopping at 1% and 99%. A blind with two rails (top-down/bottom-up) keeps 1% and 99%, so the rails never press against each other or the headrail. Your own buttons with `position` are unchanged.

## 2.0.1

- Fix: a top rail that is all the way up now sits right against the headrail, like the real blind, instead of a frame's edge lower with a strip of fabric in between. It slides there smoothly over the first few percent. With a test.
- The README screenshots are retaken with this fix.

## 2.0.0

The first stable 2.0. Everything from 1.x keeps working: there is nothing to change in your cards.

**New since 1.0**

- **New types:** skylights and awnings.
- **Your own window:** frosted glass, a ventilation grille, no sill for a window down to the floor, the blind inside the opening or in front of the frame (`mount`), and a piece of your own wall around it (`wall`, `wall_color`, `to_ceiling`, `to_floor`).
- **Sun and battery:** `facing` shows when the sun shines on a window; `battery` warns when a blind's battery runs low.
- **Tap and glide:** tap anywhere in the window to move a rail there (`tap_to_move`); the fabric glides at the speed of your blind (`travel_time`).
- **Safer:** All down asks for a second tap when a door is open and passes a script the blinds to leave out (`skip`); a door sensor that can't be reached counts as open; holding an arrow key sends one command.
- **Lighter:** one shared stylesheet for all cards, and no work when something else in the house changes.
- **Looks different:** a blind's fabric now hangs as one piece over the whole frame, with the rails as wide as the fabric and thin, light cords. Roller shutters, awnings and skylights look as before.

See [New in 2.0](https://github.com/sebastiaan001/window-cover-card-pro#new-in-20) for examples, and the [changelog](https://github.com/sebastiaan001/window-cover-card-pro#changelog) for every detail.

**Since 2.0.0-beta.4**

- **Renamed: `ceiling` and `floor` are now `to_ceiling` and `to_floor`.** A room's `floor` already names the storey it is grouped under, so a room with `floor: true` got a heading "true" and the editor showed the wrong label for **Floor**. If you tried them in beta.3 or beta.4, rename them in your card.
- Editor: **In front of the frame** is short enough for a phone, and **Wall around the window**, **Up to the ceiling** and **Down to the floor** got a line of explanation, in all 11 languages.
- New screenshots for the README, all taken in Home Assistant with 2.0, and a screenshot of the wall.
- Tested every type in Home Assistant: buttons, keys, tapping, the door lock and All down with a script that leaves out the blind behind an open door.

## 2.0.0-beta.4

Safer and lighter.

- **All down with a door open**: the card asks for a second tap first ("Door open: Kitchen. Tap again…"), and a script gets the covers in front of an open door as `skip`, so it can leave them out. Before, the card said these rooms were skipped while the script lowered them anyway.
- **A door sensor you can't see counts as open**: unavailable, unknown or missing blocks going down, with **Door sensor unreachable** in the room. Before, it counted as closed.
- **Arrow keys**: presses on a handle add up, and the blind gets one command once you stop pressing, instead of one per press. Holding an arrow key no longer floods the motor and the bridge with commands.
- **One shared stylesheet**: all cards on a dashboard share one parsed stylesheet, instead of each card parsing its own copy on every build.
- **Less work on every state change**: Home Assistant updates each card on every state change in the house. The card now stops straight away unless one of its own entities changed.
- **No rebuild when you come back**: switching dashboards and back only updates the positions, instead of building the whole card again.
- Tests for all of the above. The cards look exactly the same.

## 2.0.0-beta.3

- **The wall around the window**: `wall: true` draws a piece of plastered wall around the window, with the sides of the opening beside the frame (one in the light, one in the shade). Inside the opening the headrail sits between those sides; in front of the frame the blind hangs over them, with a soft shadow on the wall.
- **Wall colour**: `wall_color`, in the editor with the other colours, or `--window-cover-wall-color` in your theme.
- **Up to the ceiling, down to the floor**: `to_ceiling: true` and `to_floor: true` let the wall run up to a ceiling and down to a floor with a skirting board.
- **The blind is one piece**: the fabric hangs over the whole frame, as wide as its headrail, and the black rails are exactly as wide as the fabric. Before, the fabric only covered the glass and the rails stuck out beside it. (Not for roller shutters, awnings and skylights.)
- **Cords**: thin, light cords with small dark tensioners at the edge of the fabric. Inside the opening they hang along the edge; in front of the frame a little inwards, so you hardly see them.
- Fix: with `mount: front` the rain drops showed on the fabric instead of hiding behind it.
- On a narrow card (three side by side on a phone) the wall gets a narrower edge.
- All in the editor under **Look**, in all 11 languages. Tests for the wall, ceiling, floor and wall colour.

## 2.0.0-beta.2

- **Frosted glass**: `frosted_glass` draws frosted glass at the bottom of the window, as a % of its height, with a bar (transom) above it. Drops still show on it, and the blind hangs in front of it.
- **No sill**: `sill: false` for a window that runs down to the floor. A skylight has none by default.
- **In front of the frame**: `mount: front` hangs the blind in front of the frame, as wide as the headrail, with its cords along the outer edges. `inside` (the default) keeps it in the window opening.
- **Ventilation grille**: `vent` puts a grille at the top of the panes you name (`2`, `"1,2"`), or of every pane (`true`).
- All four in the editor under **Look**, in all 11 languages, and for the whole card or per room.
- Fix: with `window_panes` and the realistic frame, each sash was a few pixels too wide, so the outer edge of the last pane fell outside the window and a strip of glass showed without a frame. (Since 1.18.0.)
- Tests for all four.

## 2.0.0-beta.1

The first beta of 2.0. Everything from 1.x keeps working.

- **Skylights and awnings**: `blind_type: skylight` (a roof window at an angle with a blind) and `blind_type: awning` (a striped awning outside, `100` = extended, with Extend · Stop · Retract).
- **Sun on the window**: `facing` per room; when the sun shines on the window, the glass glows and the room shows *Sun*.
- **Low battery**: `battery` per room (sensor in %, low-battery binary sensor, or a list); a red label at or below `battery_low` (20%).
- **Tap the window** to move the nearest rail, the curtain or the awning there (`tap_to_move`, on by default).
- **See it move**: after a button, a tap or a key, the fabric glides to its new place at the blind's speed (`travel_time`, 15 s for a full move). Handles and rails glide along too.
- Editor fields for all of this, in all 11 languages.
- Releases with a hyphen in the version, such as this one, are published as prereleases.

## 1.18.0

- **Window shape**: `window_ratio` gives the window its real shape: `tall` (as before), `square`, `landscape`, `wide`, or your own width:height such as `3:4`. A room with two blinds and its own shape shows the Left and Right windows below the big one.
- **Panes of glass**: `window_panes` divides the window into panes behind one blind or curtain, equal (`3`) or with your own widths (`1:2:1`). For every type, so a curtain can hang in front of patio doors or a roller blind over a wide window.
- Both for the whole card or per room, and in the editor under **Look** and in each room, in all 11 languages.
- Fix: since 1.17.0 a change in a room in the editor (such as its name) was not saved unless the form was redrawn.

## 1.17.0

- **README rewritten** around all window coverings, with a quick start and a section per type. All screenshots are now taken in Home Assistant itself, in a test setup with a cover for every type.
- **Clearer names inside the card**: plain English class names, data attributes and CSS variables instead of short Dutch and Danish leftovers (`WindowCoverCard`, `.room`, `.frame`, `.fabric`, `.grip`, …). Nothing changes on your dashboard. If you style the card with card-mod, update selectors that use the old short names.
- **Theme variables** `window-cover-fabric-color`, `window-cover-rail-color` and `window-cover-frame-color`. The old `tdbu-…-color` names still work.
- English status texts now read "55% covered" instead of "55 % covered".
- The version constant is now `CARD_VERSION`; the release workflow follows it.

## 1.16.0

- Editor: every room now has its own **Type of blind** (and, for curtains and vertical blinds, **Curtain opens to**). "Same as the card" keeps the card's type, so one card can show, say, pleated blinds and a curtain. Before, a room's own type could only be set in YAML.
- A `tilt` entity on a type that doesn't tilt (pleated, roller, shutter, curtain) is no longer ignored without a word: the card says the tilt entity is not used, and the editor keeps the field visible so you can remove it.
- Drops on the glass now disappear and reappear together with the moving fabric, instead of jumping ahead of it.
- In all 11 languages.

## 1.15.1

Bug fixes from a full code review:

- Rain, snow and hail no longer show through the fabric with the realistic frame (the default). Before, the drops were only hidden behind the fabric with the simple frame.
- Slats that only turn get Open · Stop · Close for the tilt, also when the cover was unavailable when the dashboard loaded (for example right after a restart). Before, the card kept the up/down buttons until the page was reloaded.
- When Home Assistant refuses a command, the card goes straight back to the real position of the blind instead of showing the asked position for 90 seconds.
- The curtain and vertical-blind handle now also moves with the Left and Right arrow keys, and a small arrow step now moves a fully raised rail or a fully open curtain (it used to snap back).
- Editor: deleting or moving a room keeps the right rooms opened, and the "Show header" switch is only stored when you change it.

## 1.15.0

- **New name: Window Cover Card Pro** (was TDBU Blind Card Plus), now that the card does much more than TDBU blinds. The card type is `custom:window-cover-card-pro`; the old `custom:tdbu-blind-card-plus` keeps working, so you don't have to change your dashboards. The file is now `window-cover-card-pro.js` and the repository `sebastiaan001/window-cover-card-pro`.

## 1.14.0

- Slats that only turn: a venetian or vertical blind with only a `tilt` entity, or with a cover that reports a tilt but no position, now works. The slats cover the window, the drag handle is hidden, and the tilt slider and Open · Stop · Close turn them (Stop uses `stop_cover_tilt`). The status shows how far the slats are open.
- Buttons can turn slats with `tilt: 0`–`100`.
- In all 11 languages.

## 1.13.0

- Vertical blinds: `blind_type: vertical` draws standing slats that slide sideways like curtains (drag the handle, `curtain_open` for the side) and turn with the cover's tilt, with the tilt slider under the window. In all 11 languages.

## 1.12.0

- Curtains: `blind_type: curtain` draws curtains on a rod in front of the window, with folds. Drag the handle sideways to open or close; the card sends the position to the `bottom` cover (`100` = open). `curtain_open` sets where they gather: `center` (two halves, the default), `left` or `right`. Standard buttons: Open · Stop · Close. In all 11 languages.

## 1.11.0

- Venetian blinds: `blind_type: venetian` draws slats that open and close with the cover's tilt position, and adds a tilt slider under the window (`cover.set_cover_tilt_position`). The slider shows when the cover reports a tilt. A room can name its own tilt entity with `tilt`; in the editor that field appears for venetian blinds. In all 11 languages.

## 1.10.0

- New option `blind_type`: `pleated` (the default, as before), `roller` for a roller blind and `shutter` for a roller shutter, for the whole card or per room. A roller blind has a plain fabric and a round roll in the headrail; a roller shutter has slats outside the glass and a box above the window. Cords and pleats are only on by default for pleated blinds. In the editor under **Look → Type of blind**, in all 11 languages.

## 1.9.2

- Lower cards: the label under the window only shows with two blinds in one window, and the message line only takes room while it says something (such as "The door is open").

## 1.9.1

- Fix: in a narrow card, for example three cards side by side on a phone, the room name was cut off. Long names now end in "…", and below 200 pixels the icon is hidden so the name gets the room.

## 1.9.0

- A more realistic window: a frame with a sash per blind, a thin glazing bead and a deeper sill. Prefer the old thin frame? Set `frame_style: simple`, for the whole card or per room, or pick **Simple** under **Look** in the editor.
- Fix: when the top rail is at the top (or the blind only has a bottom rail), the fabric now runs over the top of the frame up to the headrail, as a real blind hangs.
- The headrail now sits directly on top of the frame, without a gap.
- Fix: the cords now start at the headrail instead of below the top of the frame.
- Fix: with two blinds in one window, the big "Both" window drew every blind's rail at the top of the window (since 1.7.0). Each rail is now at its own height again.
- Fix: on a dark theme a black headrail and black rails disappeared into the card. They now have a faint edge.

## 1.8.1

- Raindrops are smaller and there are more of them, like real drops on a window. Heavy rain has the most, with a few streaks.

## 1.8.0

- The blind looks more like the real thing: a headrail above the window, fixed cords with small weights hanging to halfway the window, and pleats in the fabric. All three are on by default and take the rail colour; turn them off with `cords: false`, `headrail: false` or `pleats: false`, for the whole card or per room. In the editor they are under **Look**.

## 1.7.0

- Blinds with only a top rail (top-down) work now: leave `bottom` out. The fabric stays at the bottom of the window, the standard buttons are Open · Stop · Close, and `invert_top` works as on any top rail. Also for two top-down blinds in one window (`left_top` and `right_top`).
- Blinds with only a bottom rail (bottom-up) were already supported; the README now says so.
- Editor: **Top rail reports 100 at the top** only shows when the room has a top rail, the door sensor only when it has a bottom rail, and the bottom rail field explains it can stay empty.
- README: tested with Home Assistant 2026.12.

## 1.6.1

- Removed the conversion of old version 1 settings (`entity_bottom`, `entity_top`, `disable_if_sensor_open`). This card never registered the version 1 name, so no card could use it. The "Upgrading from version 1" section is gone from the README too.

## 1.6.0

- Editor: sun, weather and drops are grouped under **Sky and weather**, and **Door is behind** only shows once a door sensor is picked.
- The ⋯ menu also closes when you click outside the card.
- Keyboard: Page Up/Down move a rail 20%, Home/End all the way, next to the arrow keys.
- Fix: the "Documentation" link in the card picker now opens this repository.
- Fix: error messages now name the card `tdbu-blind-card-plus`, as in your dashboard YAML.
- Fix: the card stops its timers when you leave the dashboard, and picks up again when you come back.
- Fix: in the editor, turning a room's own colours on or off no longer drops that room's `invert_top`.

## 1.5.0

- Drops on the glass: raindrops when it rains (more and bigger when it pours), snowflakes when it snows, hailstones with hail. They only show on the open part of the window, not through the fabric. Needs the `weather` entity; turn it off with `rain_drops: false`.
- The `weather` entity also works with `sun_glass: false`, for the drops only.

## 1.4.0

- The glass follows the sun: light blue by day, orange at sunrise and sunset, dark blue at night. On by default; turn it off with `sun_glass: false`.
- Optional `weather` entity: clouds, rain, fog and snow make the glass greyer.
- `glass_color` for a fixed glass colour when the sun is off, for the whole card or per room.

## 1.3.0

- Your own colours: `fabric_color`, `rail_color` and `frame_color` for the whole card or per room, with colour pickers in the visual editor. Without them the card looks as before.
- `fabric_opacity`: make the fabric see-through (light-filtering) or solid (blackout), for the whole card or per room.
- Theme variables `tdbu-rail-color` and `tdbu-frame-color`, next to the existing `tdbu-fabric-color`.

## 1.2.0

- New languages for the card and the editor: German, French, Spanish, Italian, Polish, Swedish, Norwegian and Portuguese. Norwegian also works with `no` and `nn`.

## 1.1.0

- Made for MotionBlinds: `invert_top` is now on unless you set it to `false`. **PowerView users: add `invert_top: false` to the card.** Cards converted from version 1 get `invert_top: false` by themselves.
- README written for MotionBlinds first, with new screenshots.
- The repository is now `sebastiaan001/tdbu-blind-card-plus`.

## 1.0.0

First release of TDBU Blind Card Plus.

- Card name `custom:tdbu-blind-card-plus` and file `tdbu_blind_card_plus.js`.
- Editor: button data and entities are kept when you edit a button, and the standard button names are fixed.
- Dutch translation (card and editor).
- "Moving…" is only shown while the blind has reported in the last 2 minutes. Some integrations (MotionBlinds via Matter) leave a blind on opening/closing long after it stopped.
- New option `invert_top`, for the whole card or per room, for top rails that report `100` at the top of the window, such as MotionBlinds. Also in the visual editor.
