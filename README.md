# Window Cover Card Pro

*Formerly **TDBU Blind Card Plus**. Your existing cards keep working.*

A Home Assistant dashboard card for **blinds, shutters and curtains**: top-down/bottom-up (TDBU) and pleated blinds, roller blinds, roller shutters, venetian blinds, vertical blinds and curtains. Each window is a picture you drag, and it looks like your own: your colours, the sky behind the glass, raindrops when it rains. Made for **MotionBlinds**, and works with any cover in Home Assistant.

For TDBU blinds: MotionBlinds counts both rails from the bottom of the window, so `100` is the top of the window for the top rail too. The card reads the blinds that way by default. Other TDBU blinds, such as Hunter Douglas PowerView, need `invert_top: false`.

Each window gets one picture you can drag. The big **Both** window moves both blinds in the window together, and the small **Left** and **Right** windows move one blind at a time. Buttons always work on the whole room, and an open door only stops the blind from going *down*.

Make it look like your own blinds: pick the colours of the fabric, rails and frame, and how much light the fabric lets through. The glass shows the sky outside, following the sun from day to sunset to night, and turns greyer when it rains if you add a weather entity. Raindrops, snowflakes and hailstones then show on the glass too.

<a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=sebastiaan001&repository=window-cover-card-pro&category=plugin" target="_blank" rel="noreferrer noopener"><img src="https://my.home-assistant.io/badges/hacs_repository.svg" alt="Open your Home Assistant instance and open this repository in HACS." /></a>

![Three MotionBlinds windows in one card, with the whole-house header, in the light theme](images/overview-light.png)

<p align="center">
  <img src="images/phone-dark.png" alt="The same MotionBlinds windows on a phone in dark mode" width="300">
  &nbsp;&nbsp;
  <img src="images/editor.png" alt="The visual editor in Home Assistant" width="380">
</p>

![The same blind through the day: light blue by day, orange at sunset, purple-blue at dusk, dark blue at night, and greyer in rain and clouds](images/sky.png)

## Contents

- [Features](#features)
- [Installation](#installation)
- [Set it up with the visual editor](#set-it-up-with-the-visual-editor)
- [How the positions work](#how-the-positions-work)
- [YAML reference](#yaml-reference)
- [Examples](#examples)
- [Doors and windows](#doors-and-windows)
- [Troubleshooting](#troubleshooting)
- [Changelog](#changelog)
- [Credits](#credits)

## Features

- **Made for MotionBlinds.** Both rails are read the way MotionBlinds reports them, and "Moving…" goes away on its own when the bridge misses the end of a move. Tested with MotionBlinds through the Motionblinds Matter bridge.
- **Drag the rails.** Drag the top and bottom rails in the window picture. While you drag, the card shows how much of the window is covered. With the keyboard, focus a rail and use the arrow keys (5%), Page Up/Down (20%) or Home/End (all the way).
- **Pleated blinds, roller blinds, roller shutters, venetian blinds, curtains and vertical blinds.** Pick the type and the window looks like it: pleats and cords, a plain roller fabric, slats outside the glass, slats that tilt with a tilt slider, curtains you drag open sideways, or standing slats that slide and turn.
- **Top-down, bottom-up or both.** Blinds with only a bottom rail (bottom-up) or only a top rail (top-down) work too. A top-down blind gets Open · Stop · Close buttons.
- **Two blinds in one window.** "Both" moves the left and right blinds together. "Left" and "Right" move one blind. When the two blinds stand differently, the big window shows each side as it really is.
- **Buttons for the whole room.** Use the standard Up · Stop · Down buttons, or make your own: run a script, activate a scene, or move to fixed positions.
- **Door and window safety.** If the door behind a blind is open, the bottom rail can't be moved down, by dragging or with a button. You can still move it up.
- **One room or the whole house.** Use one card per room, or put every room in a single card, grouped by floor. The whole-house header has *All up* and *All down* buttons and shows how many rooms are down.
- **Your own colours.** Set the fabric, rail and frame colours to match your blinds, and how much light the fabric lets through, for the whole card or per room.
- **Looks like the real thing.** A headrail above the window, cords with small weights hanging to halfway the window, and pleats in the fabric. Turn each off if your blinds look different.
- **A window that shows the sky.** The glass follows the sun: light blue by day, orange at sunrise and sunset, dark blue at night. Add a weather entity and clouds, rain and fog make it greyer, with raindrops, snowflakes or hailstones on the glass.
- **Visual editor.** You can set up everything without YAML. Pick blinds, sensors and scripts from lists, and add, remove and reorder rooms and buttons.
- **Light and dark themes**, phone and desktop layouts, and English, Danish, Dutch, German, French, Spanish, Italian, Polish, Swedish, Norwegian and Portuguese text. The card follows your Home Assistant language.

## Installation

### HACS (recommended)

1. Open **HACS** in Home Assistant.
2. Open the menu (⋮) at the top right and choose **Custom repositories**.
3. Add `https://github.com/sebastiaan001/window-cover-card-pro` with the type **Dashboard**.
4. Search for **Window Cover Card Pro**, open it and choose **Download**.
5. Reload your browser. On the phone app, pull down to refresh, or clear the app's frontend cache.

HACS adds the resource for you.

Tested with Home Assistant 2026.12. The card asks for at least 2024.11.

### Manual

1. Download `window-cover-card-pro.js` from the [latest release](https://github.com/sebastiaan001/window-cover-card-pro/releases/latest).
2. Copy it to `/config/www/window-cover-card-pro.js`.
3. Go to **Settings → Dashboards → ⋮ → Resources → Add resource**. Enter the URL `/local/window-cover-card-pro.js`, choose the type **JavaScript module**, and save.
4. Reload your browser.

## Set it up with the visual editor

1. Open a dashboard, choose **Edit dashboard**, and then **Add card**.
2. Search for **Window Cover Card Pro**.
3. For each room:
   - **Bottom rail** and **Top rail**: pick the cover entities for the window. If the window has two blinds, pick a [cover group](https://www.home-assistant.io/integrations/cover.group/) here so "Both" moves them together.
   - **Two blinds in the window**: pick the left and right blind's own entities. This adds the small Left and Right windows.
   - **Top rail reports 100 at the top of the window**: leave it on for MotionBlinds. Turn it off for blinds such as Hunter Douglas PowerView.
   - **Door / window sensor** and **Door is behind**: pick the sensor and the blind it sits behind.
   - **Buttons**: leave them as they are for Up · Stop · Down, or add your own.
4. To put several rooms in one card, use **Add room**. Rooms with the same **Floor** are grouped under one heading. Turn on **Show whole-house header** to get All up and All down.

## How the positions work

MotionBlinds gives both rails a position counted from the bottom of the window:

| Rail | Entity | Position |
| --- | --- | --- |
| Top rail | `top` (the "top" cover) | `100` = rail at the top of the window, `0` = rail at the bottom |
| Bottom rail | `bottom` (the "bottom" cover) | `100` = blind fully up, `0` = blind fully down |

The card reads the blinds this way by default (`invert_top` is on).

### Hunter Douglas PowerView and others

Some integrations, such as Hunter Douglas PowerView, count the top rail from the top of the window: `0` is the top. Turn off `invert_top` for the whole card, or for one room (in the editor: **Top rails report 100 at the top of the window** under General, or the same switch in a room). A room's own setting wins over the card's.

### Button positions

Button positions in the card config always count the top rail from the top of the window, whatever the blind reports:

| Rail | Button position |
| --- | --- |
| Top rail | `top: 0` = rail at the top of the window, `top: 100` = rail at the bottom |
| Bottom rail | `bottom: 100` = blind fully up, `bottom: 0` = blind fully down |

So *fully down* is `top: 0, bottom: 0`, and *fully up* is `top: 0, bottom: 100`. Blinds that only move from the bottom need just `bottom`.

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
| `fabric_color`, `rail_color`, `frame_color` | colour | theme colours | Colours of the fabric, the rails and the window frame, as `"#rrggbb"` or any CSS colour. Each room can set its own. See [Your own colours](#your-own-colours) |
| `sun_glass` | boolean | `true` | The glass follows the sun (`sun.sun`). Set `false` to use `glass_color` or the theme colour instead |
| `weather` | entity | – | Weather entity. Clouds, rain, fog and snow make the glass greyer (with `sun_glass`), and rain, snow and hail show on the glass |
| `rain_drops` | boolean | `true` | Raindrops, snowflakes and hailstones on the glass, when `weather` is set. Set `false` to leave them out |
| `glass_color` | colour | theme colour | Fixed glass colour, used when `sun_glass` is `false`. Each room can set its own |
| `blind_type` | string | `pleated` | `pleated` (pleated or honeycomb), `roller` (roller blind) or `shutter` (roller shutter outside the window) `venetian` (venetian blind with tilting slats) `curtain` (curtains that open sideways) or `vertical` (vertical blind: standing slats that slide sideways and tilt). Sets the look; cords and pleats are only on by default for `pleated`. Each room can set its own |
| `curtain_open` | string | `center` | Curtains and vertical blinds: `center` (two halves that part in the middle), `left` or `right` (one curtain that gathers on that side). Each room can set its own |
| `frame_style` | string | `realistic` | `realistic`: frame, sash and a deep sill. `simple`: a thin frame. Each room can set its own |
| `cords` | boolean | `true` | Cords with small weights next to the fabric. Each room can set its own |
| `headrail` | boolean | `true` | A bar above the window that the blind hangs from. Each room can set its own |
| `pleats` | boolean | `true` | Fine horizontal lines in the fabric, like a pleated or honeycomb blind. Each room can set its own |
| `fabric_opacity` | number | `100` | How solid the fabric looks, `10` to `100`. `100` = blackout; lower lets the window show through, like a light-filtering fabric. Each room can set its own |
| `invert_top` | boolean | `true` | Top rails report `100` at the top of the window, as MotionBlinds does. Set `false` for blinds such as Hunter Douglas PowerView. Applies to every room. See [How the positions work](#how-the-positions-work) |

### Room

| Option | Type | Description |
| --- | --- | --- |
| `name` | string | Room name. Defaults to the blind's friendly name |
| `icon` | icon | Room icon |
| `floor` | string | Rooms with the same floor are grouped under one heading |
| `floor_icon` | icon | Icon for the floor heading (set it on the floor's first room) |
| `bottom` | entity | Bottom rail of the window (a cover, or a cover group for two blinds). Leave it out for a top-down blind that only has a top rail |
| `top` | entity | Top rail of the window (a cover or cover group). Leave it out for a bottom-up blind that only has a bottom rail |
| `invert_top` | boolean | Set it for one room when it differs from the card: `false` for a top rail that reports `0` at the top of the window, such as PowerView. Applies to `top`, `left_top` and `right_top`, also on a top-down blind |
| `blind_type`, `frame_style`, `cords`, `headrail`, `pleats` | string / boolean | This room's own look. Leave them out to use the card's |
| `fabric_color`, `rail_color`, `frame_color`, `glass_color`, `fabric_opacity` | colour / number | This room's own colours and opacity. Leave them out to use the card's |
| `tilt` | entity | Venetian and vertical blinds: the cover to tilt. Leave it out to tilt the bottom covers. A room with only `tilt` is a blind whose slats only turn. With a type that doesn't tilt, the card shows a note that the tilt entity is not used |
| `left_bottom`, `left_top` | entity | The left blind's own entities |
| `right_bottom`, `right_top` | entity | The right blind's own entities |
| `left_name`, `right_name` | string | Labels under the small windows. Default: Left / Right |
| `door` | entity | `binary_sensor` that is `on` when the door or window is open |
| `door_side` | string | `both` (default), `left` or `right`: the blind the door sits behind |
| `buttons` | list | Buttons for the room. Leave it out for Up · Stop · Down (Open · Stop · Close on a top-down blind). `[]` shows no buttons |

Each room needs at least `bottom`, `top` or (venetian and vertical blinds) `tilt`, or a pair: `left_bottom` and `right_bottom`, or `left_top` and `right_top`.

### Button

| Option | Type | Description |
| --- | --- | --- |
| `name` | string | Button text |
| `icon` | icon | Button icon |
| `script` | entity | Script to run |
| `entity` | entity | Scene, script, button or automation to run instead of `script` |
| `tilt` | number | Turn the slats to this tilt, `0` (closed) to `100` (open). Venetian and vertical blinds |
| `position` | map | Move the room's blinds: `top` and/or `bottom`, see [Button positions](#button-positions) |
| `action` | string | `stop`: stop all blinds in the room |
| `door_check` | boolean | Block the button while the door is open. Buttons with `position` work this out themselves. Set it on scripts and scenes that move the blind down |
| `data` | map | Variables passed to a script, or data for an automation |

## Examples

### One MotionBlinds blind, standard buttons

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Office
    top: cover.office_top
    bottom: cover.office_bottom
```

### Only a top rail or only a bottom rail

A top-down blind opens by lowering the top rail; the fabric stays fixed at the bottom of the window. A bottom-up blind is a regular blind with only a bottom rail. A regular roller blind that closes from the top is a bottom-up blind here: use `bottom`.

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Bathroom        # top-down: only a top rail
    top: cover.bathroom
  - name: Study           # bottom-up: only a bottom rail
    bottom: cover.study
```

A top-down blind uses `invert_top` like the top rail of any other blind: on (the default) for MotionBlinds, where `100` means the rail is at the top, `false` for blinds that report `0` at the top. Its standard buttons are **Open** (rail down, window free), **Stop** and **Close** (rail up). A door sensor isn't used, as the fabric never goes lower than the sill.

![A top-down blind, a bottom-up blind, and two top-down blinds in one window](images/one-rail.png)

### Roller blinds and roller shutters

Set `blind_type` for the whole card or per room. A roller blind gets a plain fabric hanging from a roll; a roller shutter gets a box above the window and slats outside the glass, behind the frame. Both usually have only a bottom rail.

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Bedroom
    bottom: cover.bedroom_roller
    blind_type: roller
    fabric_color: "#5b6b7a"
  - name: Living room
    bottom: cover.living_shutter
    blind_type: shutter
    fabric_color: "#9aa0a6"
```

In the editor, pick the type under **Look → Type of blind**.

![A pleated blind, a roller blind, a roller shutter and a roller blind with a simple frame](images/types.png)

### Venetian blinds with tilting slats

```yaml
type: custom:window-cover-card-pro
blind_type: venetian
rooms:
  - name: Kitchen
    bottom: cover.kitchen_blind
```

The window shows the slats as the cover reports them: closed at tilt `0`, wide open at `100`. A tilt slider under the window sets the tilt with `cover.set_cover_tilt_position`; the slats move along while you slide. The slider only shows when the cover reports a tilt position (`current_tilt_position`). Is the tilt a separate entity? Set it with `tilt`.

![Venetian blinds with closed, half open and open slats, and one without tilt](images/venetian.png)

### Curtains

A curtain uses `bottom` as its cover: `100` is open, `0` is closed, as Home Assistant reports curtain motors. Drag the round handle sideways to open or close it.

```yaml
type: custom:window-cover-card-pro
blind_type: curtain
rooms:
  - name: Living room       # two halves that part in the middle
    bottom: cover.living_curtains
  - name: Bedroom           # one curtain that gathers on the left
    bottom: cover.bedroom_curtain
    curtain_open: left
```

The standard buttons are **Open**, **Stop** and **Close**. In the editor, pick **Curtain** under **Look → Type of blind**, then where it opens to.

![Curtains: two halves 40% open, closed, gathering to the left, and fully open to the right](images/curtains.png)

### Vertical blinds

Vertical blinds open sideways like curtains and tilt like venetian blinds. `bottom` is the cover that slides them (`100` = open), the tilt slider turns the slats, and `curtain_open` sets where they gather.

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Office
    blind_type: vertical
    bottom: cover.office_vertical
    curtain_open: left
```

![Vertical blinds: closed with closed slats, closed with open slats, half open to the left, and parted in the middle](images/vertical.png)

### Slats that only turn

Some venetian and vertical blinds can only turn their slats. Give the room just a `tilt` entity, or a `bottom` cover that reports a tilt but no position: the slats then cover the whole window, there is nothing to drag, and the tilt slider and the **Open** · **Stop** · **Close** buttons turn them. The status reads *Slats open*, *Slats closed* or *Slats 40% open*.

```yaml
type: custom:window-cover-card-pro
rooms:
  - name: Bathroom
    blind_type: venetian
    tilt: cover.bathroom_slats
```

![Slats that only turn: a venetian blind 40% open, closed vertical slats, and a normal venetian blind for comparison](images/tilt-only.png)

### Hunter Douglas PowerView (top rail counted from the top)

```yaml
type: custom:window-cover-card-pro
invert_top: false         # every room below
rooms:
  - name: Living room
    top: cover.living_top
    bottom: cover.living_bottom
  - name: Study
    top: cover.study_top
    bottom: cover.study_bottom
  - name: Bedroom         # a MotionBlinds blind in the same card
    top: cover.bedroom_top
    bottom: cover.bedroom_bottom
    invert_top: true
```

### Two blinds in one window, with a terrace door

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

### Your own colours

Make the card look like your blinds. Here a light grey, light-filtering fabric with black rails and frame, and a dark blue blackout blind in the bedroom:

```yaml
type: custom:window-cover-card-pro
fabric_color: "#d9d9d6"
rail_color: "#151515"
frame_color: "#151515"
fabric_opacity: 70
rooms:
  - name: Living room
    bottom: cover.living_room_bottom
    top: cover.living_room_top
  - name: Bedroom
    bottom: cover.bedroom_bottom
    top: cover.bedroom_top
    fabric_color: "#3b4a6b"
    fabric_opacity: 100
```

In the visual editor, open **Colours** and turn on **Use own colours** to get a colour picker for each part and a slider for the fabric's opacity. Each room has the same under **Own colours for this room**. Turn the switch off to go back to the theme colours.

**Glass and the sun.** By default the glass shows the sky: light blue by day, an orange glow when the sun is near the horizon, purple-blue at dusk and dark blue at night. It uses the `sun.sun` entity that Home Assistant has by default. Add `weather: weather.home` (or pick it in the editor under **Sky and weather**) and the glass turns greyer with clouds, rain, fog or snow. Raindrops show on the glass when it rains (more and bigger when it pours), snowflakes when it snows and hailstones with hail. Turn **Drops on the glass** off (`rain_drops: false`) if you don't want them. Turn **Glass follows the sun** off (`sun_glass: false`) for a fixed `glass_color`.

![Raindrops, heavy rain, rain at night, snowflakes and hailstones on the glass](images/weather.png)

**Cords, headrail and pleats.** The card draws a headrail above the window, two fixed cords that hang to halfway the window with a small weight at the end, and fine pleats in the fabric. They take the rail colour. Turn them off under **Look** in the editor, or with `cords: false`, `headrail: false` or `pleats: false`, for the whole card or one room. The window has a realistic frame with a sash and a deep sill; `frame_style: simple` gives a thin frame instead.

![Cords, headrail and pleats on a top-down/bottom-up blind, a top-down blind and a bottom-up blind, and a blind with all three turned off](images/look.png)

![The same window on a dark theme](images/window-dark.png)

You can also set the colours in a theme with `tdbu-fabric-color`, `tdbu-rail-color` and `tdbu-frame-color`. Colours set on the card win over the theme.

### The whole house, grouped by floor, with your own scripts

```yaml
type: custom:window-cover-card-pro
title: Whole house
all_up: script.blinds_all_up
all_down: script.blinds_all_down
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
    bottom: cover.kitchen_bottom
    left_bottom: cover.kitchen_left
    right_bottom: cover.kitchen_right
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
    top: cover.bedroom_top
    bottom: cover.bedroom_bottom
```

## Doors and windows

When `door` is `on`:

- the room shows a **Door open** label;
- the bottom rail can't be dragged lower, in "Both" or on the door's side (`door_side`). Up still works;
- buttons that would move the blind down show a lock, and the card says why when you press them. Buttons with `position` work this out themselves. For scripts and scenes, set `door_check: true`;
- **All down** says which rooms are skipped. Your script decides whether they are actually skipped, so add the door check to the script as well.

The card only blocks what it sends itself. Automations and scripts still need their own door checks.

## Troubleshooting

- **"Custom element doesn't exist: window-cover-card-pro"**: the resource isn't loaded. Check **Settings → Dashboards → Resources**, then reload the browser and clear the cache.
- **The rails are upside down**: check that `top` and `bottom` aren't swapped. The top rail uses the top entity.
- **Only the top rail moves the wrong way, or a closed blind shows as "Up"**: the card counts your top rail the wrong way round. MotionBlinds needs `invert_top` on, which is the default. PowerView needs `invert_top: false` on the card or the room.
- **A MotionBlinds window shows the wrong position after a move**: the card shows what Home Assistant reports. The Motionblinds Matter bridge sometimes misses the last position of a move. "Moving…" then goes away after 2 minutes, but the position stays at the bridge's last report until the next update.
- **The door doesn't block anything**: the sensor must be `on` when the door is open (device class door, window or opening).
- **Something else**: add `debug: true` to the card, and every command it sends is written to the browser console. Then [open an issue](https://github.com/sebastiaan001/window-cover-card-pro/issues).

## Changelog

### 1.16.0

- Editor: every room now has its own **Type of blind** (and, for curtains and vertical blinds, **Curtain opens to**). "Same as the card" keeps the card's type, so one card can show, say, pleated blinds and a curtain. Before, a room's own type could only be set in YAML.
- A `tilt` entity on a type that doesn't tilt (pleated, roller, shutter, curtain) is no longer ignored without a word: the card says the tilt entity is not used, and the editor keeps the field visible so you can remove it.
- Drops on the glass now disappear and reappear together with the moving fabric, instead of jumping ahead of it.
- In all 11 languages.

### 1.15.1

Bug fixes from a full code review:

- Rain, snow and hail no longer show through the fabric with the realistic frame (the default). Before, the drops were only hidden behind the fabric with the simple frame.
- Slats that only turn get Open · Stop · Close for the tilt, also when the cover was unavailable when the dashboard loaded (for example right after a restart). Before, the card kept the up/down buttons until the page was reloaded.
- When Home Assistant refuses a command, the card goes straight back to the real position of the blind instead of showing the asked position for 90 seconds.
- The curtain and vertical-blind handle now also moves with the Left and Right arrow keys, and a small arrow step now moves a fully raised rail or a fully open curtain (it used to snap back).
- Editor: deleting or moving a room keeps the right rooms opened, and the "Show header" switch is only stored when you change it.

### 1.15.0

- **New name: Window Cover Card Pro** (was TDBU Blind Card Plus), now that the card does much more than TDBU blinds. The card type is `custom:window-cover-card-pro`; the old `custom:tdbu-blind-card-plus` keeps working, so you don't have to change your dashboards. The file is now `window-cover-card-pro.js` and the repository `sebastiaan001/window-cover-card-pro`.

### 1.14.0

- Slats that only turn: a venetian or vertical blind with only a `tilt` entity, or with a cover that reports a tilt but no position, now works. The slats cover the window, the drag handle is hidden, and the tilt slider and Open · Stop · Close turn them (Stop uses `stop_cover_tilt`). The status shows how far the slats are open.
- Buttons can turn slats with `tilt: 0`–`100`.
- In all 11 languages.

### 1.13.0

- Vertical blinds: `blind_type: vertical` draws standing slats that slide sideways like curtains (drag the handle, `curtain_open` for the side) and turn with the cover's tilt, with the tilt slider under the window. In all 11 languages.

### 1.12.0

- Curtains: `blind_type: curtain` draws curtains on a rod in front of the window, with folds. Drag the handle sideways to open or close; the card sends the position to the `bottom` cover (`100` = open). `curtain_open` sets where they gather: `center` (two halves, the default), `left` or `right`. Standard buttons: Open · Stop · Close. In all 11 languages.

### 1.11.0

- Venetian blinds: `blind_type: venetian` draws slats that open and close with the cover's tilt position, and adds a tilt slider under the window (`cover.set_cover_tilt_position`). The slider shows when the cover reports a tilt. A room can name its own tilt entity with `tilt`; in the editor that field appears for venetian blinds. In all 11 languages.

### 1.10.0

- New option `blind_type`: `pleated` (the default, as before), `roller` for a roller blind and `shutter` for a roller shutter, for the whole card or per room. A roller blind has a plain fabric and a round roll in the headrail; a roller shutter has slats outside the glass and a box above the window. Cords and pleats are only on by default for pleated blinds. In the editor under **Look → Type of blind**, in all 11 languages.

### 1.9.2

- Lower cards: the label under the window only shows with two blinds in one window, and the message line only takes room while it says something (such as "The door is open").

### 1.9.1

- Fix: in a narrow card, for example three cards side by side on a phone, the room name was cut off. Long names now end in "…", and below 200 pixels the icon is hidden so the name gets the room.

### 1.9.0

- A more realistic window: a frame with a sash per blind, a thin glazing bead and a deeper sill. Prefer the old thin frame? Set `frame_style: simple`, for the whole card or per room, or pick **Simple** under **Look** in the editor.
- Fix: when the top rail is at the top (or the blind only has a bottom rail), the fabric now runs over the top of the frame up to the headrail, as a real blind hangs.
- The headrail now sits directly on top of the frame, without a gap.
- Fix: the cords now start at the headrail instead of below the top of the frame.
- Fix: with two blinds in one window, the big "Both" window drew every blind's rail at the top of the window (since 1.7.0). Each rail is now at its own height again.
- Fix: on a dark theme a black headrail and black rails disappeared into the card. They now have a faint edge.

### 1.8.1

- Raindrops are smaller and there are more of them, like real drops on a window. Heavy rain has the most, with a few streaks.

### 1.8.0

- The blind looks more like the real thing: a headrail above the window, fixed cords with small weights hanging to halfway the window, and pleats in the fabric. All three are on by default and take the rail colour; turn them off with `cords: false`, `headrail: false` or `pleats: false`, for the whole card or per room. In the editor they are under **Look**.

### 1.7.0

- Blinds with only a top rail (top-down) work now: leave `bottom` out. The fabric stays at the bottom of the window, the standard buttons are Open · Stop · Close, and `invert_top` works as on any top rail. Also for two top-down blinds in one window (`left_top` and `right_top`).
- Blinds with only a bottom rail (bottom-up) were already supported; the README now says so.
- Editor: **Top rail reports 100 at the top** only shows when the room has a top rail, the door sensor only when it has a bottom rail, and the bottom rail field explains it can stay empty.
- README: tested with Home Assistant 2026.12.

### 1.6.1

- Removed the conversion of old version 1 settings (`entity_bottom`, `entity_top`, `disable_if_sensor_open`). This card never registered the version 1 name, so no card could use it. The "Upgrading from version 1" section is gone from the README too.

### 1.6.0

- Editor: sun, weather and drops are grouped under **Sky and weather**, and **Door is behind** only shows once a door sensor is picked.
- The ⋯ menu also closes when you click outside the card.
- Keyboard: Page Up/Down move a rail 20%, Home/End all the way, next to the arrow keys.
- Fix: the "Documentation" link in the card picker now opens this repository.
- Fix: error messages now name the card `tdbu-blind-card-plus`, as in your dashboard YAML.
- Fix: the card stops its timers when you leave the dashboard, and picks up again when you come back.
- Fix: in the editor, turning a room's own colours on or off no longer drops that room's `invert_top`.

### 1.5.0

- Drops on the glass: raindrops when it rains (more and bigger when it pours), snowflakes when it snows, hailstones with hail. They only show on the open part of the window, not through the fabric. Needs the `weather` entity; turn it off with `rain_drops: false`.
- The `weather` entity also works with `sun_glass: false`, for the drops only.

### 1.4.0

- The glass follows the sun: light blue by day, orange at sunrise and sunset, dark blue at night. On by default; turn it off with `sun_glass: false`.
- Optional `weather` entity: clouds, rain, fog and snow make the glass greyer.
- `glass_color` for a fixed glass colour when the sun is off, for the whole card or per room.

### 1.3.0

- Your own colours: `fabric_color`, `rail_color` and `frame_color` for the whole card or per room, with colour pickers in the visual editor. Without them the card looks as before.
- `fabric_opacity`: make the fabric see-through (light-filtering) or solid (blackout), for the whole card or per room.
- Theme variables `tdbu-rail-color` and `tdbu-frame-color`, next to the existing `tdbu-fabric-color`.

### 1.2.0

- New languages for the card and the editor: German, French, Spanish, Italian, Polish, Swedish, Norwegian and Portuguese. Norwegian also works with `no` and `nn`.

### 1.1.0

- Made for MotionBlinds: `invert_top` is now on unless you set it to `false`. **PowerView users: add `invert_top: false` to the card.** Cards converted from version 1 get `invert_top: false` by themselves.
- README written for MotionBlinds first, with new screenshots.
- The repository is now `sebastiaan001/tdbu-blind-card-plus`.

### 1.0.0

First release of TDBU Blind Card Plus.

- Card name `custom:tdbu-blind-card-plus` and file `tdbu_blind_card_plus.js`.
- Editor: button data and entities are kept when you edit a button, and the standard button names are fixed.
- Dutch translation (card and editor).
- "Moving…" is only shown while the blind has reported in the last 2 minutes. Some integrations (MotionBlinds via Matter) leave a blind on opening/closing long after it stopped.
- New option `invert_top`, for the whole card or per room, for top rails that report `100` at the top of the window, such as MotionBlinds. Also in the visual editor.

## Credits

This card started from [TDBU Blind Card](https://github.com/WackeySSL/tdbu_blind_card) by WackeySSL. Thanks for the idea and the groundwork: a window you can drag, with both rails. It has been changed and extended a lot since, and is now Window Cover Card Pro.

## License

[Apache License 2.0](LICENSE), the same licence as TDBU Blind Card.
