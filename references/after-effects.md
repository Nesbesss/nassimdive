# After Effects on Windows

Use one verified instance. With a known process and main window, start with `windows` filtered by `pid`, `state` and a client `shot` in one request. Read any owned dialog first. On Home choose **New project** only in an empty instance when requested. Preserve unsaved work. AE panels often expose little UI Automation data.

## Local plans for multi-layer edits

Use `{"command":"run","session":"ID","plan":{"window":123,"steps":[...]}}`. Supply the actual parent ID. For each coordinate plan, add the latest **parent** image's `frame` next to `window`. Substitute live image pixels for X and Y below. Use only the steps needed for the user's edit.

1. For a blank project that needs both footage and a new composition, use one plan. If visible but inactive without a popup, add the latest frame and start with `"focus X Y"` on blank space in the empty Project panel. Verify the Project list in the first image and the settings in the second. The settings dialog can be opened independently of the import result.
   ```json
   ["multi 450 ctrl+i Import File|C:\\Media|a.mp4|b.mp4|c.mp4","peek 1440","key ctrl+n","dialog Composition Settings","viewDialog"]
   ```
2. If the settings match, send `["dialog Composition Settings","accept","ready 150","shot"]` on the parent. Otherwise inspect and edit the actual dialog. After closing a dialog by its own ID, wait for the parent using regular actions.
3. In an empty composition at zero, insert footage bottom first using `["rows X Ybottom,Ymiddle,Ytop ctrl+slash 100","shot"]`. Use fixed Project rows, never an approximate drop on the ruler for a frame-accurate start. Confirm all left edges meet zero. When unclear expand the In/Out/Duration/Stretch panes and read In. Home returns the timeline to zero. Alt+Home aligns selected starts to the composition start.
4. If the timeline shows fixed rows and the Mode column, the following example fits three layers to width, assigns modes, seeks, moves off the ruler to a neutral point and saves a requested screenshot in one plan. Match the actual rows, labels and desired time. If Mode is hidden, first toggle F4 and observe the new layout.
   ```json
   ["select Xname Y1,Y2,Y3","key alt+home","key ctrl+alt+shift+h","ready 150","key ctrl+shift+a","menus Xmode Y1 Lighten|Y2 Add|Y3 Overlay","click Xtime Yruler","move Xtime Ysafe","ready 200","png"]
   ```
   Include Alt+Home only for requested zero starts. Ctrl+Alt+Shift+G fits height instead. **Deselect before menus** or all selected layers may receive the same mode. Use exact menu labels. Click the time ruler and move to empty space at the **same X** to avoid scrubbing or leaving a tooltip. Check the rendered frame, time, layer order and modes on the returned preview. Use the saved PNG path in the answer. Use `shot` if no file was requested. Release control when done.

## Recovery

- Inspect `completed`, `submitted`, dialogs and actual imports before further input. Never repeat uncertain actions. If multi-selection is unavailable with no files submitted, dismiss only your verified Import File dialog, check the Project panel, then use `picker` in place of `multi` to submit the remaining files individually.
- If a capture is obstructed, inspect once. Move off a tooltip or handle the verified dialog within scope. Never dismiss unknown warnings blindly. Physical Esc, Stop, a lost session or a user interruption ends input.
- Adapt [Adobe's default shortcuts](https://helpx.adobe.com/after-effects/desktop/get-started/keyboard-shortcuts/keyboard-shortcuts-reference.html) and exact captions to the live application. See [plan syntax](plan.md) for limits and other commands.
