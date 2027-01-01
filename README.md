# Window Cover Card Pro

A Home Assistant dashboard card for **every kind of window covering**: top-down/bottom-up (TDBU) and pleated blinds, roller blinds, roller shutters, venetian blinds, vertical blinds, curtains, skylights and awnings. Each window is a picture you drag, and it looks like your own: your colours, the sky behind the glass, raindrops when it rains. Made for **MotionBlinds**, and works with any `cover` entity in Home Assistant.

*Formerly **TDBU Blind Card Plus**.*

<a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=sebastiaan001&repository=window-cover-card-pro&category=plugin" target="_blank" rel="noreferrer noopener"><img src="https://my.home-assistant.io/badges/hacs_repository.svg" alt="Open your Home Assistant instance and open this repository in HACS." /></a>

![Six rooms in one card: a top-down/bottom-up blind, two blinds in one window, a roller blind, curtains, a venetian blind and a roller shutter, under a whole-house header](images/overview.png)

![Eight windows with different fabrics and walls, each with its own light and weather: sunset, pouring rain, snow, night, low sun, rain at dusk, hail and a sunny day](images/scenes.png)

*Any colour of fabric, frame and wall. The glass follows the real sun and weather at your home.*

<p align="center">
  <img src="images/phone.png" alt="One room on a phone" width="320">
  &nbsp;&nbsp;
  <img src="images/editor.png" alt="The visual editor in Home Assistant" width="380">
</p>

*All screenshots are taken in Home Assistant itself.*

## Contents

- [Features](#features)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Window coverings](#window-coverings)
- [Make it look like your own](#make-it-look-like-your-own)
- [Doors and windows](#doors-and-windows)
- [How the positions work](#how-the-positions-work)
- [YAML reference](#yaml-reference)
- [More examples](#more-examples)
- [New in 2.0](#new-in-20)
- [Troubleshooting](#troubleshooting)
- [Questions, ideas and bugs](#questions-ideas-and-bugs)
- [Support](#support)
- [Changelog](#changelog)
- [Development](#development)
- [Credits](#credits)

## Features

- **Every type of window covering.** Pleated and honeycomb blinds (top-down/bottom-up, top-down only or bottom-up only), roller blinds, roller shutters, venetian blinds, slats that only tilt, curtains, vertical blinds, skylights and awnings. Each one is drawn the way it looks.
- **Drag it like the real thing.** Drag the rails up and down, or the curtain handle sideways. While you drag, the card shows how much of the window is covered. A slider turns the slats of venetian and vertical blinds.
- **Made for MotionBlinds.** Both rails of a TDBU blind are read the way MotionBlinds reports them, and "Moving…" goes away on its own when the bridge misses the end of a move.
- **Two blinds in one window.** "Both" moves the left and right blinds together, "Left" and "Right" move one of them.
- **Buttons for the whole room.** Up · Stop · Down (or Open · Stop · Close), or your own: a script, a scene, or fixed positions.
- **Door and window safety.** An open door behind a blind stops it from going *down*, by dragging, by key or with a button. **All down** asks for a second tap and tells your script which blinds to leave out.
- **One room or the whole house.** One card per room, or every room in one card, grouped by floor, with *All up* and *All down*.
- **Looks like your own.** Your colours for fabric, rails and frame, a see-through fabric, a realistic or simple frame, cords, headrail and pleats. The blind inside the window opening or in front of the frame, frosted glass, a ventilation grille, and a piece of your own wall, up to the ceiling and down to the floor.
- **Your window's shape.** Tall, square, landscape, wide or your own ratio, with one or more panes of glass behind one blind or curtain.
- **A window that shows the sky.** The glass follows the sun from day to sunset to night. With a weather entity it turns greyer with clouds, and shows raindrops, snowflakes or hailstones.
- **Sun, battery and movement.** See which windows the sun shines on, get a warning when a blind's battery runs low, tap the window to move a rail there, and watch the fabric glide at the speed of your own blind.
- **Visual editor.** Set everything up without YAML, including a different type for each room.
- **Works everywhere.** Light and dark themes, phone and desktop, keyboard control, and 11 languages: English, Danish, Dutch, German, French, Spanish, Italian, Polish, Swedish, Norwegian and Portuguese.

## Installation

### HACS or the Marketplace (recommended)

1. Open **HACS** (or, from Home Assistant 2026.11, **Settings → Marketplace**).
2. Until the card is in the default list: open the menu (⋮), choose **Custom repositories** (or **Add from link**) and add `https://github.com/sebastiaan001/window-cover-card-pro` as a **Dashboard**.
3. Search for **Window Cover Card Pro** and choose **Download**.
4. Reload your browser. In the phone app, pull down to refresh, or clear the app's frontend cache.

The resource is added for you. The card asks for Home Assistant 2024.11 or newer and is tested up to 2026.12.

### Manual

1. Download `window-cover-card-pro.js` from the [latest release](https://github.com/sebastiaan001/window-cover-card-pro/releases/latest).
2. Copy it to `/config/www/window-cover-card-pro.js`.
3. Go to **Settings → Dashboards → ⋮ → Resources → Add resource**. Enter `/local/window-cover-card-pro.js`, choose **JavaScript module**, and save.
4. Reload your browser.

## Quick start

### With the visual editor

1. Open a dashboard, choose **Edit dashboard**, then **Add card**, and search for **Window Cover Card Pro**.
2. For each room, pick the **Type of blind** and its cover entities:
   - a TDBU blind: **Bottom rail** and **Top rail**;
   - a blind with one rail, a roller blind, a roller shutter or a curtain: **Bottom rail** only (or **Top rail** only for a top-down blind);
   - a venetian or vertical blind: **Bottom rail**, and **Tilt entity** if the tilt is a separate entity.
3. Optional: **Two blinds in the window**, a **Door / window sensor**, your own **Buttons**, and under **Colours**, **Look** and **Sky and weather** how it looks.
4. Use **Add room** for more rooms in one card. Rooms with the same **Floor** are grouped under one heading.

### With YAML

The smallest card is one room with one cover:

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Office
    bottom: cover.office_blind
```

Add `blind_type` for anything other than a pleated blind, for the whole card or per room:

| Window covering | `blind_type` | Covers |
| --- | --- | --- |
| Pleated / honeycomb, TDBU | `pleated` (default) | `top` and `bottom` (or one of them) |
| Roller blind | `roller` | `bottom` |
| Roller shutter | `shutter` | `bottom` |
| Venetian blind | `venetian` | `bottom` (position + tilt), or a separate `tilt` |
| Slats that only tilt | `venetian` or `vertical` | `tilt` only |
| Curtains | `curtain` | `bottom` (`100` = open), with `curtain_open` |
| Vertical blind | `vertical` | `bottom` (`100` = open) and its tilt, with `curtain_open` |

## Window coverings

### Pleated and top-down/bottom-up blinds

A TDBU blind has two rails: drag the **top rail** down from the top and the **bottom rail** up from the bottom. A blind with only a top rail opens from the top (top-down), and gets Open · Stop · Close; a blind with only a bottom rail is a regular blind (bottom-up).

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Living room       # top-down/bottom-up
    top: cover.living_room_top
    bottom: cover.living_room_bottom
  - name: Study             # top-down only
    top: cover.study_top
```

![A top-down/bottom-up blind and a top-down blind](images/tdbu.png)

MotionBlinds counts the top rail from the bottom of the window, as the card does by default. For blinds that count it from the top, such as Hunter Douglas PowerView, see [How the positions work](#how-the-positions-work).

### Two blinds in one window

Give the room the left and right blind's own entities. The big **Both** window moves both blinds together, through a [cover group](https://www.home-assistant.io/integrations/cover.group/) in `top`/`bottom` if you have one, or both blinds at once if not. The small **Left** and **Right** windows move one blind. When the two stand differently, the big window shows each side as it is.

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Bedroom
    left_top: cover.bedroom_left_top
    left_bottom: cover.bedroom_left_bottom
    right_top: cover.bedroom_right_top
    right_bottom: cover.bedroom_right_bottom
```

### Roller blinds and roller shutters

A roller blind hangs from a roll above the window; a roller shutter has a box above the window and slats outside the glass.

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Kitchen
    bottom: cover.kitchen_roller_blind
    blind_type: roller
  - name: Garden room
    bottom: cover.garden_room_shutter
    blind_type: shutter
```

![A roller blind and a roller shutter](images/roller-shutter.png)

### Venetian blinds and slats that only tilt

The slats are drawn as the cover reports its tilt: closed at `0`, open at `100`. Slats that turn 180°, such as Motionblinds venetian and vertical blinds, are open halfway, at `50`, and closed at `0` and at `100`. The card reads this from the cover (`open_tilt_position` and `closed_tilt_positions`); Motionblinds reports it from Home Assistant 2027.1. The percentage next to the slider is how far the slats are open.

The slider under the window turns them (`cover.set_cover_tilt_position`); it shows when the cover reports `current_tilt_position`. Is the tilt a separate entity? Set it with `tilt`.

Some blinds can only turn their slats. Give the room just a `tilt` entity (or a `bottom` cover that reports a tilt but no position): the slats cover the whole window, and the slider and Open · Stop · Close turn them.

```yaml
type: custom:window-cover-card-pro
blind_type: venetian
rooms:
  - name: Office
    bottom: cover.office_venetian
  - name: Hall              # slats that only tilt
    tilt: cover.hall_slats
```

![A venetian blind with its tilt slider, and slats that only tilt](images/venetian.png)

### Curtains

A curtain uses `bottom`: `100` is open, `0` is closed, as Home Assistant reports curtain motors. Drag the handle sideways. `curtain_open` says where the fabric gathers: `center` (two halves, the default), `left` or `right`.

```yaml
type: custom:window-cover-card-pro
blind_type: curtain
rooms:
  - name: Lounge
    bottom: cover.lounge_curtains
  - name: Nursery
    bottom: cover.nursery_curtain
    curtain_open: left
```

![Curtains that part in the middle, and one curtain that gathers on the left](images/curtains.png)

**Two motors on one curtain rail.** Give the room both motors, `left_bottom` and `right_bottom`. The window gets two handles:

- **A motor on each half**: leave `curtain_open` at `center`. Each handle moves its own half; the buttons move both.
- **One curtain with a motor on each edge**: `curtain_open: either`. The fabric can hang anywhere in front of the window, like a top-down/bottom-up blind on its side. The buttons gather it on the left or the right, or close it.

```yaml
type: custom:window-cover-card-pro
blind_type: curtain
rooms:
  - name: Lounge
    left_bottom: cover.lounge_curtain_left
    right_bottom: cover.lounge_curtain_right
  - name: Studio
    curtain_open: either
    left_bottom: cover.studio_curtain_left_edge
    right_bottom: cover.studio_curtain_right_edge
```

For both kinds `0` is closed: that half or edge covers its side of the window. For an edge, `100` is all the way to the other side.

![Two curtain halves that each have their own handle, and one curtain hanging in the middle of the window with a handle on both edges](images/curtain-two-motors.png)

Two windows next to each other, with a curtain each? Set `curtain_open` to `left` or `right` and you get the *Both*, *Left* and *Right* windows, or make it two rooms.

### Vertical blinds

Vertical blinds slide sideways like curtains and tilt like venetian blinds: `bottom` slides them (`100` = open), the slider turns the slats, and `curtain_open` sets where they gather.

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Studio
    blind_type: vertical
    bottom: cover.studio_vertical_blind
```

<p align="center"><img src="images/vertical.png" alt="A vertical blind with its tilt slider" width="360"></p>

### Different types in one card

Every room can have its own type, in YAML with `blind_type` on the room, or in the editor with **Type of blind** in the room. "Same as the card" keeps the card's type.

## Make it look like your own

### Colours, fabric and frame

Pick the colours of the fabric, rails and frame, and how much light the fabric lets through (`fabric_opacity`, `100` = blackout). The window has a realistic frame with a sash and a deep sill, or a thin one with `frame_style: simple`. Cords, headrail and pleats can each be turned off.

```yaml
type: custom:window-cover-card-pro
fabric_color: "#d9d9d6"
rail_color: "#1c1c1c"
frame_color: "#ecebe7"
fabric_opacity: 60
rooms:
  - name: Living room
    top: cover.living_room_top
    bottom: cover.living_room_bottom
  - name: Bedroom           # its own colour, blackout
    bottom: cover.bedroom_blind
    fabric_color: "#3b4a6b"
    fabric_opacity: 100
```

![The theme colours, own colours, a see-through fabric and a simple frame without cords](images/look.png)

In the editor: **Colours → Use own colours** for the whole card, or **Own colours for this room** in a room. **Look** has the type, the frame, cords, headrail and pleats.

You can also set the colours in a theme, with `window-cover-fabric-color`, `window-cover-rail-color` and `window-cover-frame-color`. Colours set on the card win over the theme.

### Window shape and panes of glass

Give the window its real shape with `window_ratio`: `tall` (the default), `square`, `landscape` (4:3), `wide` (2:1), or your own width:height such as `3:4` or `16:9`. With `window_panes` the window gets more panes of glass behind one blind or curtain: a number for equal panes (`2`, `3`), or widths such as `1:2:1` for a wide window between two narrow ones. Both work for every type, for the whole card or per room.

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Wide window
    top: cover.living_room_top
    bottom: cover.living_room_bottom
    window_ratio: wide
    window_panes: "1:2:1"
  - name: Patio doors
    bottom: cover.patio_curtains
    blind_type: curtain
    window_ratio: landscape
    window_panes: 2
  - name: Square window
    bottom: cover.kitchen_roller_blind
    blind_type: roller
    window_ratio: square
    window_panes: 2
```

![A wide window with a narrow pane on each side, patio doors behind one curtain, and a square window with two panes](images/shapes.png)

Windows with frosted glass at the bottom get `frosted_glass`: the height in % from the bottom, like frosted foil on the glass. It follows the sky like the rest of the glass: light by day, dark at night. A window that runs down to the floor has no sill: `sill: false`. A blind mounted in front of the frame, wider than the window, gets `mount: front`: the fabric covers the frame and the cords run along its outer edges. The default, `inside`, hangs it inside the window opening. A ventilation grille at the top of a pane: `vent` with the pane numbers counted from the left (`2`, `"1,2"`), or `true` for every pane.

```yaml
type: custom:window-cover-card-pro
window_ratio: "5:8"
window_panes: 2
frosted_glass: 30
sill: false
vent: 2
mount: front
rooms:
  - name: Garden doors
    top: cover.garden_doors_top
    bottom: cover.garden_doors_bottom
```

In the editor: **Look → Window shape**, **Panes of glass**, **Blind hangs**, **Frosted glass at the bottom**, **Ventilation grille** and **Window sill**, or the window shape and panes in a room. A room with two blinds (left and right) already has a pane per blind, so `window_panes` isn't used there.

### The wall around the window

`wall: true` draws a piece of wall around the window, with the sides of the opening beside the frame. You see at once whether the blind hangs inside the opening or in front of it. `wall_color` gives it the colour of your own walls. `to_ceiling: true` lets the wall run up to the ceiling, and `to_floor: true` down to the floor, with a skirting board, for a window or door that goes down to the floor.

```yaml
type: custom:window-cover-card-pro
wall: true
wall_color: "#b7bdb2"
to_ceiling: true
to_floor: true
sill: false
mount: front
rooms:
  - name: Garden doors
    top: cover.garden_doors_top
    bottom: cover.garden_doors_bottom
```

In the editor: **Look → Wall around the window**, **Up to the ceiling** and **Down to the floor**, and the wall colour with the other colours. Without `wall_color` the wall is a light warm grey, darker on a dark theme. The theme variable `--window-cover-wall-color` sets it for every card.

![Three windows on a grey-green wall: a narrow window with its blind in front of the frame and a sill, a window down to the floor with frosted glass, and a side window with its blind inside the opening and a ventilation grille](images/walls.png)


### The sky and the weather

The glass shows the sky, using the `sun.sun` entity Home Assistant has by default: light blue by day, orange when the sun is low, purple-blue at dusk and dark blue at night. Turn it off with `sun_glass: false` for a fixed `glass_color`.

![The same window through the day: day, low sun, sunset, dusk and night](images/sky.png)

Add a weather entity (`weather: weather.home`, or **Sky and weather** in the editor) and clouds, rain and fog make the glass greyer. Raindrops, snowflakes and hailstones show on the glass, outside the blind, and move away with it. Turn them off with `rain_drops: false`.

![The same window when it's sunny, cloudy, raining, pouring, snowing and hailing](images/weather.png)

### Light and dark

The card follows your theme. Without your own colours it takes its colours from the theme, so it fits both light and dark.

![The overview in a dark theme, at sunset](images/overview-dark.png)

## Doors and windows

Add a door or window sensor to a room with `door` (a `binary_sensor` that is `on` when open). While it is open:

- the room shows **Door open**;
- the bottom rail can't be dragged lower, in "Both" or on the door's side (`door_side: left`, `right` or `both`). Up still works;
- buttons that would move the blind down show a lock, and the card says why when you press them. Buttons with `position` work this out themselves; for scripts and scenes, set `door_check: true`;
- **All down** asks for a second tap first, and names the rooms with an open door. Your script then gets those covers in the variable `skip`, so it can leave them out (see below). A scene, button or automation gets no `skip`, so add the door check there yourself.

A door sensor that is **unavailable**, **unknown** or missing counts as an open door: the room shows **Door sensor unreachable** and the blind won't go down until the card can see the door again.

An **All down** script that leaves out the blinds in front of an open door:

```yaml
script:
  blinds_all_down:
    fields:
      skip:
        description: Covers the card asks to leave out (a door is open)
    sequence:
      - action: cover.close_cover
        target:
          entity_id: >
            {{ ['cover.kitchen_blind', 'cover.dining_blind', 'cover.terrace_blind']
               | reject('in', skip | default([])) | list }}
```

<p align="center"><img src="images/door.png" alt="A room with the door open: a Door open label and a lock on the Down button" width="420"></p>

The card only blocks what it sends itself. Automations and scripts still need their own door checks.

## How the positions work

MotionBlinds gives both rails a position counted from the bottom of the window:

| Rail | Entity | Position |
| --- | --- | --- |
| Top rail | `top` | `100` = rail at the top of the window, `0` = rail at the bottom |
| Bottom rail | `bottom` | `100` = blind fully up, `0` = blind fully down |

The card reads the blinds this way by default (`invert_top` is on).

### Hunter Douglas PowerView and others

Some integrations, such as Hunter Douglas PowerView, count the top rail from the top of the window: `0` is the top. Turn off `invert_top` for the whole card, or for one room (in the editor: **Top rails report 100 at the top of the window**). A room's own setting wins over the card's.

### Button positions

Button positions always count the top rail from the top of the window, whatever the blind reports:

| Rail | Button position |
| --- | --- |
| Top rail | `top: 0` = rail at the top of the window, `top: 100` = rail at the bottom |
| Bottom rail | `bottom: 100` = blind fully up, `bottom: 0` = blind fully down |

A curtain with a motor on each edge (`curtain_open: either`) uses `left` and `right` instead: `0` = that edge at its own side of the window, `100` = at the other side.

So *fully down* is `top: 0, bottom: 0`, and *fully up* is `top: 0, bottom: 100`. Blinds that only have a bottom rail need just `bottom`.

## YAML reference

### Card

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `type` | string | **required** | `custom:window-cover-card-pro` |
| `rooms` | list | **required** | One or more rooms, see below |
| `title` | string | `Whole house` | Title of the whole-house header |
| `show_header` | boolean | `true` with 2+ rooms | Show the whole-house header |
| `all_up` | entity | – | Script or scene for the **All up** button |
| `all_down` | entity | – | Script or scene for the **All down** button |
| `menu` | list | – | Extra items in the header's ⋯ menu: `name`, `icon`, `entity` (script, scene or automation) and optional `data` |
| `icon` | icon | `mdi:home` | Icon of the whole-house header |
| `language` | string | your HA language | `en`, `da`, `nl`, `de`, `fr`, `es`, `it`, `pl`, `sv`, `nb` or `pt`. Forces the card's language |
| `blind_type` | string | `pleated` | `pleated`, `roller`, `shutter`, `venetian`, `curtain`, `vertical`, `skylight` and `awning`. Sets the look; cords and pleats are only on by default for `pleated`. Each room can set its own |
| `curtain_open` | string | `center` | Curtains and vertical blinds: `center` (two halves), `left` or `right` (one curtain that gathers on that side), or `either` (one curtain with a motor on each edge, see [Curtains](#curtains)). Each room can set its own |
| `fabric_color`, `rail_color`, `frame_color` | colour | theme colours | Colours of the fabric, rails and frame, as `"#rrggbb"` or any CSS colour. Each room can set its own |
| `fabric_opacity` | number | `100` | How solid the fabric looks, `10` to `100`. Lower lets the window show through. Each room can set its own |
| `frame_style` | string | `realistic` | `realistic`: frame, sash and a deep sill. `simple`: a thin frame. Each room can set its own |
| `window_ratio` | string | `tall` | Shape of the window: `tall`, `square`, `landscape` (4:3), `wide` (2:1), or width:height such as `3:4`. Each room can set its own |
| `frosted_glass` | number | `0` | frosted glass (foil) at the bottom of the window, in % of its height. Each room can set its own |
| `vent` | number / string / list / boolean | – | panes with a ventilation grille at the top, counted from the left (`2`, `"1,2"`, `[1, 2]`), or `true` for all. Each room can set its own; not used for a room with two blinds |
| `mount` | string | `inside` | `inside` (in the window opening) or `front` (in front of the frame, as wide as the headrail, with the cords along its outer edges). Not for shutters, awnings and skylights. Each room can set its own |
| `wall` | boolean | `false` | a piece of wall around the window, with the sides of the opening. Each room can set its own |
| `wall_color` | colour | light warm grey | colour of the wall. Each room can set its own |
| `to_ceiling` | boolean | `false` | with `wall`, the wall runs up to the ceiling |
| `to_floor` | boolean | `false` | with `wall`, the wall runs down to the floor, with a skirting board |
| `sill` | boolean | `true` | the window sill. `false` for a window down to the floor. Each room can set its own |
| `window_panes` | number / string / list | `1` | Panes of glass behind one blind: a number of equal panes, or widths such as `"1:2:1"` or `[1, 2, 1]` (up to 6). Each room can set its own; not used for a room with two blinds |
| `cords` | boolean | `true` for pleated | Cords with small weights next to the fabric. Each room can set its own |
| `headrail` | boolean | `true` | A bar above the window that the blind hangs from. Each room can set its own |
| `pleats` | boolean | `true` for pleated | Fine lines in the fabric. Each room can set its own |
| `sun_glass` | boolean | `true` | The glass follows the sun (`sun.sun`). `false` uses `glass_color` or the theme colour |
| `glass_color` | colour | theme colour | Fixed glass colour, used when `sun_glass` is `false`. Each room can set its own |
| `weather` | entity | – | Weather entity: the glass turns greyer with clouds, and shows rain, snow and hail |
| `rain_drops` | boolean | `true` | Raindrops, snowflakes and hailstones on the glass, when `weather` is set |
| `invert_top` | boolean | `true` | Top rails report `100` at the top of the window, as MotionBlinds does. `false` for blinds such as Hunter Douglas PowerView. See [How the positions work](#how-the-positions-work) |
| `tap_to_move` | boolean | `true` | tap the window to move the nearest rail there |
| `travel_time` | number | `15` | seconds for a full move; the fabric glides at that speed after a button, tap or key. `0` = jump |
| `battery_low` | number | `20` | show the battery label at or below this % |
| `debug` | boolean | `false` | Write every command the card sends to the browser console |

### Room

| Option | Type | Description |
| --- | --- | --- |
| `name` | string | Room name. Defaults to the blind's friendly name |
| `icon` | icon | Room icon |
| `floor` | string | Rooms with the same floor are grouped under one heading |
| `floor_icon` | icon | Icon for the floor heading (set it on the floor's first room) |
| `bottom` | entity | Bottom rail (or the curtain), a cover or a cover group. Leave it out for a top-down blind |
| `top` | entity | Top rail, a cover or a cover group. Leave it out for a blind with only a bottom rail |
| `tilt` | entity | Venetian and vertical blinds: the cover to tilt. Leave it out to tilt the bottom covers. A room with only `tilt` is a blind whose slats only turn. With a type that doesn't tilt, the card shows a note that it is not used |
| `left_bottom`, `left_top` | entity | The left blind's own entities |
| `right_bottom`, `right_top` | entity | The right blind's own entities |
| `left_name`, `right_name` | string | Labels under the small windows. Default: Left / Right |
| `door` | entity | `binary_sensor` that is `on` when the door or window is open |
| `door_side` | string | `both` (default), `left` or `right`: the blind the door sits behind |
| `facing` | number / string | where the window looks out to, in degrees or `N`…`NW`. Shows when the sun shines on it |
| `battery` | entity / list | battery sensor(s) in %, or low-battery binary sensor(s) |
| `invert_top` | boolean | This room's own `invert_top`, when it differs from the card |
| `blind_type`, `curtain_open`, `frame_style`, `window_ratio`, `window_panes`, `frosted_glass`, `cords`, `headrail`, `pleats`, `sill` | string / boolean | This room's own look. Leave them out to use the card's |
| `fabric_color`, `rail_color`, `frame_color`, `glass_color`, `wall_color`, `fabric_opacity` | colour / number | This room's own colours. Leave them out to use the card's |
| `buttons` | list | Buttons for the room. Leave it out for the standard buttons. `[]` shows no buttons |

Each room needs at least `bottom`, `top` or `tilt`, or a pair: `left_bottom` and `right_bottom`, or `left_top` and `right_top`.

### Button

| Option | Type | Description |
| --- | --- | --- |
| `name` | string | Button text |
| `icon` | icon | Button icon |
| `script` | entity | Script to run |
| `entity` | entity | Scene, script, button or automation to run instead of `script` |
| `position` | map | Move the room's blinds: `top` and/or `bottom` (`left` and/or `right` for a curtain with two moving edges), see [Button positions](#button-positions) |
| `tilt` | number | Turn the slats to this tilt position, `0` to `100`. For most slats `0` is closed and `100` open; slats that turn 180° are open at `50` |
| `action` | string | `stop`: stop all blinds in the room |
| `door_check` | boolean | Block the button while the door is open. Set it on scripts and scenes that move the blind down |
| `data` | map | Variables passed to a script, or data for an automation |

## More examples

### Your own buttons, with a door behind the right blind

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Living room
    icon: mdi:sofa
    top: cover.living_top            # cover group: both top rails
    bottom: cover.living_bottom      # cover group: both bottom rails
    left_top: cover.living_left_top
    left_bottom: cover.living_left_bottom
    right_top: cover.living_right_top
    right_bottom: cover.living_right_bottom
    door: binary_sensor.terrace_door
    door_side: right
    buttons:
      - name: Up
        icon: mdi:arrow-collapse-up
        position: { top: 0, bottom: 100 }
      - name: Privacy
        icon: mdi:arrow-collapse-down
        position: { top: 50, bottom: 0 }
      - name: Down
        icon: mdi:arrow-collapse-down
        position: { top: 0, bottom: 0 }
```

### Hunter Douglas PowerView and MotionBlinds in one card

```yaml
type: custom:window-cover-card-pro
invert_top: false         # PowerView: every room below
rooms:
  - name: Living room
    top: cover.living_top
    bottom: cover.living_bottom
  - name: Bedroom         # a MotionBlinds blind in the same card
    top: cover.bedroom_top
    bottom: cover.bedroom_bottom
    invert_top: true
```

### The whole house, grouped by floor, with your own scripts

```yaml
type: custom:window-cover-card-pro
title: Whole house
all_up: script.blinds_all_up
all_down: script.blinds_all_down
weather: weather.home
menu:
  - name: Update positions
    icon: mdi:update
    entity: automation.blinds_update_positions
    data: { skip_condition: true }
rooms:
  - name: Kitchen
    icon: mdi:chef-hat
    floor: Ground floor
    floor_icon: mdi:home-floor-0
    bottom: cover.kitchen_blind
    blind_type: roller
  - name: Dining room
    icon: mdi:silverware-variant
    floor: Ground floor
    top: cover.dining_top
    bottom: cover.dining_bottom
    door: binary_sensor.dining_door
    buttons:
      - { name: Up, icon: mdi:arrow-collapse-up, script: script.dining_up }
      - { name: Down, icon: mdi:arrow-collapse-down, script: script.dining_down, door_check: true }
  - name: Bedroom
    icon: mdi:bed
    floor: First floor
    floor_icon: mdi:home-floor-1
    bottom: cover.bedroom_curtains
    blind_type: curtain
```

## New in 2.0

Everything from 1.x keeps working: there is nothing to change in your cards, as long as they use `custom:window-cover-card-pro` (the old `custom:tdbu-blind-card-plus` is gone since 2.0.4). What's new since 1.0:

- **New types:** skylights and awnings, next to pleated, roller, shutter, venetian, curtain and vertical.
- **Your own window:** its shape and panes of glass, frosted glass, a ventilation grille, no sill for a window down to the floor, the blind inside the opening or in front of the frame, and a piece of your own wall around it (see [Make it look like your own](#make-it-look-like-your-own)).
- **Sun and battery:** which windows the sun shines on, and a warning when a blind's battery runs low.
- **Tap and glide:** tap anywhere in the window to move a rail there; the fabric glides at the speed of your blind.
- **Safer:** All down asks for a second tap when a door is open and passes your script the blinds to leave out; a door sensor that can't be reached counts as open; holding an arrow key sends one command, not dozens.
- **Lighter:** one shared stylesheet for all cards, and no work when something else in the house changes.

**One thing looks different:** the fabric of a blind now hangs as one piece over the whole frame, with the rails exactly as wide as the fabric and thin, light cords. In 1.x it only covered the glass. Roller shutters, awnings and skylights look as before.

Found something odd? [Open an issue](https://github.com/sebastiaan001/window-cover-card-pro/issues).

### Skylights and awnings

`blind_type: skylight` draws a roof window at an angle, with a blind that rolls down from the top, like a roller blind. `blind_type: awning` draws a striped awning outside the window, rolling out from a cassette. For an awning, the cover's position `100` means fully extended; its buttons are **Extend**, **Stop** and **Retract**, and its status reads *Extended 65%*. A door sensor isn't used for an awning.

**Motionblinds awnings need Home Assistant 2027.1 or newer.** Before 2027.1, Motionblinds counted an awning the other way round, so the card showed an extended awning as retracted. From 2027.1 it is right. Did you work around this with your own buttons? Replace each position with `100 - position`.

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Attic
    bottom: cover.attic_skylight
    blind_type: skylight
  - name: Terrace
    bottom: cover.terrace_awning
    blind_type: awning
```

![A skylight with its blind halfway, and an awning 65% extended in the sun](images/skylight-awning.png)

### Sun on the window and low battery

Give a room the direction its window looks out to with `facing`: degrees (`0` north, `90` east, `180` south, `270` west) or `N`, `NE`, `E`, `SE`, `S`, `SW`, `W`, `NW`. When the sun shines on that window (above the horizon, within 80° of where it faces, and not cloudy if you set `weather`), the glass glows warm and the room shows **Sun**, so you see at a glance which windows to close.

Add `battery` with a battery sensor (in %) or a low-battery binary sensor, or a list of them. When a battery is at or below `battery_low` (20% by default), the room shows a red battery label.

```yaml
type: custom:window-cover-card-pro
weather: weather.home
rooms:
  - name: Living room
    top: cover.living_room_top
    bottom: cover.living_room_bottom
    facing: S
  - name: Bedroom
    top: cover.bedroom_top
    bottom: cover.bedroom_bottom
    facing: 0
    battery: sensor.bedroom_blind_battery
```

![The sun on a south-facing window, and a bedroom blind with a low battery](images/sun-battery.png)

### Tap the window, and see it move

Tap anywhere in the window and the nearest rail (or the curtain or awning) moves there; no need to hit the handle. Turn it off with `tap_to_move: false`.

When you move a blind with a button, a tap or the keyboard, the fabric now glides to its new place at about the speed of the real blind, instead of jumping there. Set `travel_time` to the seconds your blind needs from fully open to fully closed (15 by default), or `0` to jump straight away. This also helps with integrations that only report the position at the end of a move, such as MotionBlinds via Matter.

In the editor: **Tap the window to move**, **Travel time** and **Battery warning below** under General; **Battery sensor** and **Window faces** in each room.

## Troubleshooting

- **"Custom element doesn't exist: tdbu-blind-card-plus"**: since 2.0.4 the card only has its new name. Change `type: custom:tdbu-blind-card-plus` to `type: custom:window-cover-card-pro` in your dashboard. Theme variables are called `window-cover-fabric-color`, `window-cover-rail-color` and `window-cover-frame-color`; the old `tdbu-…-color` names no longer work.
- **"Custom element doesn't exist: window-cover-card-pro"**: the resource isn't loaded. Check **Settings → Dashboards → Resources**, then reload the browser and clear the cache.
- **The card still looks like an older version**: the browser or the phone app holds the old file. Reload, or clear the app's frontend cache.
- **The rails are upside down**: check that `top` and `bottom` aren't swapped.
- **Only the top rail moves the wrong way, or a closed blind shows as "Up"**: the card counts your top rail the wrong way round. MotionBlinds needs `invert_top` on (the default), PowerView needs `invert_top: false`.
- **A MotionBlinds window shows the wrong position after a move**: the card shows what Home Assistant reports. The Motionblinds Matter bridge sometimes misses the last position of a move. "Moving…" goes away after 2 minutes, but the position stays at the bridge's last report until the next update.
- **After the update to Home Assistant 2027.1 a Motionblinds cover is the wrong way round**: its type in Home Assistant (**Show as**) is *Awning*, and 2027.1 turned those around. For a real awning, use `blind_type: awning`. For any other blind, set **Show as** back to the right type.
- **No tilt slider**: the cover must report `current_tilt_position`, and the type must be `venetian` or `vertical`.
- **The door doesn't block anything**: the sensor must be `on` when the door is open.
- **"Door sensor unreachable" and the blind won't go down**: the door sensor is unavailable or its entity ID is wrong. Check it under Settings → Entities.
- **Something else**: add `debug: true` to the card, and every command it sends is written to the browser console. Then [report a bug](https://github.com/sebastiaan001/window-cover-card-pro/issues/new?template=bug_report.yml).

## Questions, ideas and bugs

Everyone is welcome, also with a small question.

- **A question?** Ask it in [Discussions](https://github.com/sebastiaan001/window-cover-card-pro/discussions).
- **An idea?** [Suggest it](https://github.com/sebastiaan001/window-cover-card-pro/issues/new?template=feature_request.yml). A photo of your own window helps.
- **A bug?** [Report it](https://github.com/sebastiaan001/window-cover-card-pro/issues/new?template=bug_report.yml). The form asks for the version and your card's YAML.

## Support

The card is free, and I make it in my spare time. Do you enjoy using it? You can buy me a coffee on Ko-fi. Entirely optional, and much appreciated!

[![Buy me a coffee on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/sebastiaannl)

## Changelog

See [CHANGELOG.md](CHANGELOG.md), or the [releases](https://github.com/sebastiaan001/window-cover-card-pro/releases).

## Development

The card is one file, `window-cover-card-pro.js`, with no build step: what's in the repository is what Home Assistant loads. GitHub checks every pull request in three ways:

- **Lint** (`npm run lint`, ESLint): mistakes such as a key used twice in one object, or a variable that is never used or doesn't exist.
- **Type check** (`npm run typecheck`): TypeScript reads the JSDoc types in the card's comments (`// @ts-check`, with the room, position and button types at the top of the file, and `types.d.ts` for Home Assistant's parts). It only checks; nothing is built or changed.
- **Tests** (`npm test`) in [`tests/`](tests/README.md): checks on translations, version and README examples, functional tests that act on the card with a fake Home Assistant, and a pixel-by-pixel comparison of visual pages with the previous version.

`npm install` once, then `npm run check` runs all three.

## Credits

This card started from [TDBU Blind Card](https://github.com/WackeySSL/tdbu_blind_card) by WackeySSL. Thanks for the idea and the groundwork: a window you can drag, with both rails. It has been changed and extended a lot since, and is now Window Cover Card Pro.

## License

[Apache License 2.0](LICENSE), the same licence as TDBU Blind Card.
