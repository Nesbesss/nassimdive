# Local workflows

A flow is a sequence of decisions on one foreground client. Use it when you know the intended control names and expected transitions. No clicks are generated from screen text or model output. Keep consequential actions separate until their exact target, content, effect and authorization are established. Follow host permissions. Never hand an active session to a different operator.

## Search or navigate

Use the session and frame from `open` or `live`. Use `run` with `ui` if you need to discover a control's exact accessible name. A name may differ from a visible label. On a highly animated UI, incomplete accessibility tree, or unexpected redraw, use a fresh full observation before another decision.

```json
{"command":"flow","session":"ID","background":true,"flow":{"window":123,"frame":1000000001,"steps":[{"key":"ctrl+f"},{"fill":"Search","replace":true,"text":"lighthouse","enter":true},{"wait":"Results"},{"click":"Details"}]}}
```

The optional first shortcut uses the delivered view. Every named step scans again for one exact enabled control. Missing, duplicate and partially scanned matches cancel the remaining steps. Read-only scans may repeat when the view changes. Nassimdive does not repeat presses. Use the shortcut only when it is appropriate for that app.

If the Results control stays enabled during loading, use a visual condition on Details, for example `{"click":"Details","when":"Are the lighthouse results loaded and ready?"}`. If a name is ambiguous, inspect the returned image and use a read-only scan such as `{"command":"run","session":"ID","plan":{"window":123,"steps":["ui Compact layout"]}}`. No frame is required for this lookup. Do not guess between matching controls.

While a background job is running, plan from already known details. The operator retains the only input gate until collection. Use `{"command":"collect","session":"ID","job":"TICKET"}` once. Wait for the result before dependent work. Collecting an already completed job checks whether the live view changed again. A lost ticket or cancellation does not establish that no input ran. Stop if ownership is lost.

## Forms and settings

```json
{"command":"flow","session":"ID","feedback":"summary","flow":{"window":123,"frame":1000000007,"steps":[{"fill":"City","text":"Amman","replace":true},{"toggle":"Compact layout","on":true},{"wait":"Preferences"}]}}
```

- `fill` requires an editable, non-password Windows Edit control. It clicks and types, checking field focus. By default it types at the insertion point. `replace:true` selects the old contents first. `enter:true` sends Enter to the same field after typing. It can submit a form or send a message. Never guess that the user wants this.
- `toggle` requires a reported On or Off state. It skips an already correct setting. After a click it rechecks the state and never double-clicks to recover. Indeterminate or unreported states stop the flow.
- `wait` checks presence and availability of an exact enabled control. This does not prove the contents of a document, recipient or result. Use a full image for decisions requiring that evidence.
- `click` targets one exact name. Add `"when":"Is the preview fully loaded?"` for a visual prerequisite. A standalone `{"check":"Is the preview fully loaded?"}` waits for a positive local answer. The current frame must still match before clicking. If local vision is unavailable or uncertain, inspect the returned image. Never rely on the model alone for external or irreversible actions.
- Use 1–16 steps. `flow.ms` defaults to 12000 and accepts 200–20000. A single control wait is capped at 5 seconds. The controller watchdog is 25 seconds. An incomplete step may already have sent some input. Check `flow.attempting`, `flow.inputs`, `completed`, `error`, `skipped` and the image. The `inputs` count covers completed input operations, not individual key events.

## Feedback and planning

Choose top-level `feedback` on `flow`, live-mode `run` or `live`. A plain `live` returns the full image.

- `auto` returns a changed-region crop or no image for an unchanged view. Changes spanning more than 55% of the view return the full image. Crops are up to 560 pixels on their long edge. Change detection uses sampled tile hashes, so small differences can be missed.
- `summary` is useful for steps with a clear local verification. `crop` requests a preview even for large changes. `full` requests a whole view. Missing baselines, errors or uncertain results can force full feedback.
- `preview.region` and `delta.region` use full image coordinates. Preview pixels are never point targets. Use a full `shot.frame` for pointing. A fresh `delta.frame` can drive named steps and keyboard input. A new `live` can supply a full shot. Do not use `history` with compact feedback.
- For apps with inaccessible controls, use `run` and a verified shortcut or point. For dialogs, menus, file pickers and multiple windows use snapshot mode and [regular plans](plan.md). `background:true` also works with snapshot `run`. Its image shows the state at execution time. Check for later changes before input.
- A background ticket needs the same active session. Use `finish:true` on collect to release control after the result. If a user interrupts, stop the session, discard all pending work and never resume it automatically.

Session timing includes `flows`, completed `flowSteps`, `flowInputs`, `crops`, `afterImageMs` and `overlapMs`. Overlap measures job time between returning a ticket and receiving collect. It cannot prove that a chat model used the whole interval to plan.
