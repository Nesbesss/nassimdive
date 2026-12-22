# Reuse a target

Use `remember` for a button or tool you expect to click again in the same Nassimdive session. It records a target without clicking. `use` moves the pointer and clicks it. Both require the observed window ID and that window in the foreground.

Prefer a control ID from `ui`. For example, save a zoom button with `{"op":"remember","window":123,"target":"zoomIn","control":7}`. Later, even after another UI scan, send `{"op":"use","window":123,"target":"zoomIn"}`. The original control must still be enabled, visible and uncovered at its current center. Nassimdive checks the control again before each press.

For a custom canvas, take a foreground window shot and use its latest frame ID and image coordinates. For example, this plan saves two tools from one image and clicks the first.

```json
{"window":123,"frame":4,"steps":["remember brush 52 190","remember pan 52 316","use brush"]}
```

Switch back later with `{"window":123,"steps":["use pan"]}`. Equivalent actions are `{"op":"remember","window":123,"target":"pan","frame":4,"x":52,"y":316}` and `{"op":"use","window":123,"target":"pan"}`. The action accepts the same optional `button`, `count` and `modifiers` as `click`.

- Choose a distinctive, stable icon. Nassimdive rejects flat or duplicate patches in the observed frame. Use a window shot of at most 10 million source pixels. The visible crop needs at least 48 by 24 source pixels.
- Nassimdive checks the window placement, the native child at the point and every RGB byte of the patch. The patch must be fully on screen and uncovered. Nassimdive checks again after moving the pointer, so a hover highlight, selection change or animation can prevent a click. Check the current document or row separately if it matters.
- On failure, inspect the application before continuing. Do not repeat an uncertain action. For a changed target, use a fresh observation and bind the name again.
- Store up to 32 case-sensitive names per session. Start with an ASCII letter and use up to 31 more letters, digits, dots, underscores or hyphens. Once `remember` starts, it drops any old binding for that name, even if the replacement fails. Nassimdive discards all bindings and the last window image when the session ends.
