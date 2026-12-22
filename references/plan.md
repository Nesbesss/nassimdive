# Compact desktop plans

For a [live session](live.md) always pass the latest image frame for pointer coordinates and split at visual transitions. Switch to snapshot mode before using dialogs, menus, previews, remembered targets or window operations. The full command set below applies in snapshot mode.

Send a `plan` instead of `actions` in a single `run` request. Nassimdive checks the whole plan first, then runs the chosen steps locally. Use the observed numeric window ID. Add the latest `frame` for image coordinates. Without it, pointer coordinates are physical screen pixels.

Snapshot runs support `feedback:"auto"` and `"full"`. Both honor explicit final views or add a local `see` after supported inputs within the 32-action limit. A terminal `see` can return a newly opened native dialog verified as belonging to that app. Check `shot.window`. No dialog is automatically accepted. The captured client excludes a hidden taskbar's activation strip of at most four pixels. Expanded taskbars and other obstructions still block guarded capture.

For example, in a media library with a known empty Search field, enter a query and preview the result when the button becomes enabled.

```json
{
  "command":"run","session":"ID",
  "plan":{"window":123,"steps":[
    "focus",
    {"if":"ui Search","then":["fill match river"],"else":["ui","shot 900"]},
    {"if":"until Preview","then":["click match"]},
    "ready 0","shot 1024"
  ]}
}
```

## Conditions

For the common case of waiting for one button and clicking, write `["until Preview","click match","shot"]`. This is shorthand for `[{"if":"until Preview","then":["click match"]},"shot"]`. Use the explicit condition form for more complex branches.

- `ui NAME` requires one enabled control with the exact name. `until NAME` waits up to two seconds for it. A bare `until` only needs the name to appear, so a tab and page sharing a title still pass. Before `click match`, `fill match` or `remember NAME match` it needs exactly one. Start `then` with `click match`, `fill match TEXT` or `remember NAME match` to use its live ID. Every UI scan invalidates earlier numeric control IDs.
- `ocr LINE` requires one exact line from an uncovered client area. Names and lines ignore case. OCR can misread text. Use it only for low-risk decisions.
- `state ready` requires the window active, enabled, restored or maximized, with no detected owned popup. It does not check application content.
- On success, execute `then` and continue. Only a complete `ui` or `ocr` scan with no exact match runs the optional `else`. Use only `state`, `ui`, `ocr`, `observe` status or a final `shot` there. **Any failed condition ends the plan**, including the steps after it. Ambiguity, lost focus, partial scans and timeouts skip both branches.

## Commands

One string per command. Spaces inside labels and text are literal. Brackets below indicate optional arguments.

| Command | Behavior |
|---|---|
| `see [deadlineMs]` | End immediately after a click, right-click, double-click, key, text, scroll, drag or use in the same window. Locally compare the client before that input with the result and return a fresh full client view. The default deadline is 1200 ms, range 150–5000. See [visual feedback](actions.md#visual-feedback). |
| `focus`, `state`, `ready [settleMs]` | Activate, inspect, or wait for the enabled foreground window. Settle for 0–750 ms of quiet if specified. |
| `focus X Y` | First step only. Choose a blank spot in the latest frame of a visible window. Click only if inactive, then verify focus. Never target a control. |
| `ui [filter]`, `ocr [filter]`, `until NAME` | Read controls or lines by substring, or wait for one exact enabled control. |
| `key ctrl+f`, `text TEXT`, `fill ID TEXT` | Send a chord, type into confirmed focus, or click an editable field and type with focus checks. Fill preserves existing text unless the app selects it. |
| `title EXACT WINDOW TITLE` | Require the exact window title (case ignored). Needed before destructive keys; see below. |
| `click ID`, `click X Y [mods]`, `right X Y [mods]`, `double X Y [mods]` | Click a control or point. Combine modifiers as `ctrl+shift`. |
| `move X Y`, `drag X Y X2 Y2 [ms]`, `scroll X Y ticks` | Move, left-drag, or scroll vertically. Positive ticks go down. |
| `menu X Y LABEL` | Open a native dropdown and choose the exact item. |
| `select X Y1,Y2,…` | Click the first row and Ctrl-click each remaining row. Requires a frame and a list that supports multiple selection. |
| `rows X Y1,Y2,… KEYS [settleMs]` | Click each visible row in order, sending the same shortcut after each click. Requires a frame. |
| `menus X Y1 Label\|Y2 Other label[\|ready MS]` | Choose one exact menu label per visible row in order. Requires a frame. |
| `dialog TITLE` | Wait for the exact foreground dialog in the same process. Follow immediately with `viewDialog`, or an authorized `accept` (Enter) or `dismiss` (Esc). Add `ready` before any further steps after closing. |
| `observe start [interval] [X Y W H]`, `observe`, `check V`, `wait [V [settleMs [deadlineMs]]]`, `observe stop` | [Sample a region](observe.md) in absolute pixels, read status, guard a version or wait for a newer change. `check` and `wait` need an active observer; without one the plan is refused before any input. Bare `wait` adds no version condition. For a plain pause use `ready [settleMs]`. |
| `remember NAME ID`, `remember NAME X Y`, `use NAME [mods]` | [Save and recheck a target](memory.md). Points require a frame. |
| `peek [max]` | Return one intermediate view, 128–1440 pixels on its long side at most. It does not replace the frame. |
| `shot [max]`, `png`, `viewDialog` | Put the final image last. Use `png` only for a requested full-size file. |

## Destructive keys

`ctrl+a`, `ctrl+x`, `delete` (any modifiers), `ctrl+backspace` and the close keys `ctrl+w`, `ctrl+shift+w`, `ctrl+f4` and `alt+f4` can wipe, delete or close the wrong document when a tab changed under the input. Put `title EXACT WINDOW TITLE` earlier in the plan. Nassimdive then checks that title again right before each such key and stops without pressing if it changed. Tab, close and file-open keys (`ctrl+tab`, `ctrl+1`–`9`, `ctrl+pageup`/`pagedown`, `ctrl+n`, `ctrl+t`, `ctrl+o`, `alt+left`/`right`, the close keys), `picker`, `multi`, `accept` and `dismiss` end the check: add another `title` before the next destructive key. An `until` with the window title does not count. In raw `run` actions pass `"title"` on the key itself. Keys sent to an observed control ID and objective steps are exempt, because they already prove the target field.

```json
{"window":123,"steps":["title Notes.txt - Notepad","key ctrl+a","text New text","key ctrl+s"]}
```

## Fixed rows

Use the **latest window frame** and its image pixels for two or more distinct rows at the same X. A whole-display shot does not pin window geometry. Read every Y from the window frame. Use these commands only when the positions stay fixed. A frame maps coordinates and checks window geometry, but cannot detect a list sorting or scrolling inside the window. If the list can move, inspect after each action. Clear any group selection that would apply a menu choice to multiple rows.

```json
{"window":123,"frame":4,"steps":["rows 85 240,217,194 ctrl+shift+r 120","shot"]}
```

This clicks the bottom row first, sends Ctrl+Shift+R and waits for 120 ms of quiet after each shortcut. Omit the final number to skip those waits. Each row costs two actions, plus one if settling.

```json
{"window":123,"frame":5,"steps":["menus 420 194 High|217 Medium|240 On hold","shot"]}
```

Each menu action already checks the label, popup closure and return to the parent. Append `|ready 120` to the string for an additional 120 ms of quiet after **each** choice, or follow the group with a single `ready 120`. Each row costs one menu action, plus one if settling. Use individual `menu` commands for labels containing a literal `|`.

## File dialogs

For a standard file dialog, use `picker [settleMs] ctrl+i Import File` or `picker [settleMs] ctrl+o Open` with the actual caption. Append 1–10 absolute files, or a shared directory followed by bare filenames. The default quiet interval is 250 ms per file, adjustable from 50 to 750 ms. Check the result after submission.

```json
{"window":123,"steps":["picker 450 ctrl+i Import File|C:\\Clips\\one.mp4|D:\\Media\\two.mov","shot"]}
```

```json
{"window":123,"steps":["picker ctrl+o Open|C:\\Media|one.mp4|two.mov","shot"]}
```

For a verified multi-select dialog, use `multi` to submit 2–10 files from the same directory in a single opening. If quoted paths exceed 259 UTF-16 units, Nassimdive verifies the folder in the address bar before submitting short names. The folder and quoted name list must each fit separately. Inspect the imported items before dependent work. If selection is uncertain, inspect the dialog and the result before sending more input. Do not repeat a submission.

```json
{"window":123,"steps":["multi 450 ctrl+i Import File|C:\\Media|one.mp4|two.mov","shot"]}
```

## Intermediate view

If the next step is safe regardless of the import outcome, you can see both the imported list and the next dialog in one call.

```json
{"window":123,"steps":["multi 450 ctrl+i Import File|C:\\Media|one.mp4|two.mov","peek 960","key ctrl+n","dialog Options","viewDialog"]}
```

`peek` is a passive snapshot returned separately from the final image. It does not pause the plan for review or issue a frame for clicks. If the next step depends on what you see, finish with `shot` and inspect first. Use `peek` at most once, before another action and outside `else`. Follow dialog commands with their normal confirmation and readiness checks.

## Limits

Allow at most four conditions, no nesting, and 32 expanded actions counting both branches. Each condition counts once and `fill` counts twice. Keep the full plan under 25 seconds. Check `completed`, `results`, `skipped`, `error` and `stopped` before continuing. Inspect uncertain outcomes without repeating input. A stopped session ends the task.
