# Live vision

Start one session for the requested app. The default capture target is 15 FPS. Set `fps` to 10–30 at open or attachment. Only the visible foreground client is streamed. Focus loss, window movement or resize, an obstructing window or a new dialog ends live control. Physical Esc and the Stop buttons on all monitors remain active. Never re-arm a stopped task.

```json
{"command":"open","app":"Example","look":"Is the preview fully loaded?"}
```

Use the returned session and numeric IDs. Check `skipped` for ambiguous or pending launches. An existing snapshot session can attach to its verified foreground client with `{"command":"live","session":"ID","window":123}`.

## Observe

For [compact feedback](flow.md), set `feedback` to `auto` without history. Use `delta.frame` to match the local answer when there is no full shot. Request a plain `live` before using image coordinates.

```json
{"command":"live","session":"ID","history":3,"look":"Is the preview fully loaded?","waitFor":true,"ms":4000}
```

- The local model classifies visible UI state by default. A `look` replaces that with one visual yes/no question. It persists across changed frames. Open returns the first image without waiting for inference. Live with a question waits up to 5 seconds by default for either a true or false answer. Use `ms:0` to return immediately. Live without a question returns immediately by default. Use `ms` up to 20000.
- Add `waitFor:true` or `waitFor:false` to wait for that specific answer without clicking. Nassimdive observes subsequent changes until a match, a model error or timeout. Verify `timedOut` and `live.error`. Only trust an answer whose `live.answer.frame` equals `shot.frame`. An answer is advisory. Verify outcomes visually. If the model is unavailable, live images and guarded manual actions still work.
- The last image is the current `shot`. Optional `history` selects up to three distinct views including that shot, oldest first. Earlier images are read-only. Live `shot` and `see` return the client scaled to at most 960 pixels on its long edge. Use the latest shot's own pixel coordinates. A high frame number is an opaque ID.
- Use `run` with a single-window plan such as `{"window":123,"frame":1000000001,"steps":["click 110 68","see"]}`. Keyboard, pointer and exact UI control input are guarded against the last delivered view. A redraw, including a hover or caret, can interrupt input. On a stale view inspect `completed`, the returned image and the actual outcome. Never automatically replay a possibly completed action. For continuous animation or a large edit switch to snapshot mode first.

## React locally

For authorized, reversible steps that have both a clear visual condition and an exact Windows accessibility name, send the whole sequence in one call.

```json
{"command":"live","session":"ID","react":[{"when":"Is the preview loaded?","click":"Details"},{"when":"Is the details panel open?","click":"Expand"}],"ms":10000}
```

The local model returns a boolean. It cannot supply the click target or invent commands. The controller checks one unique enabled control, ownership and current pixels before pressing. Each next step requires a different frame. Supply 1–4 steps. The total wait budget defaults to 10 seconds. Use `look` separately from `react`. Any mismatch, ambiguity, timeout, error or interruption halts remaining steps. Inspect `decisions`, `completed`, `skipped`, `error` and the final image. Never use this shortcut for an irreversible action or an external message.

## Lifecycle and data

Use `{"command":"live","session":"ID","stream":false}` before leaving the foreground client or using snapshot-only actions. This discards the live history and stops model requests while keeping desktop control active. Get a new image before acting. To release control use `finish:true` on the last call or `{"command":"stop","session":"ID"}`. The session has no idle expiry. Close it before waiting for the user.

Changed images stay in a per-session RAM buffer of up to 45 views or 12 MiB of encoded history. Older views age out after about three seconds. The newest view remains while attached. No recording file is created. Screen-sized transparent performance overlays can appear in captured pixels. The local model receives a smaller copy up to 560 pixels on its long edge via loopback Ollama and a checked local Qwen3-VL 2B build. Images requested by a chat agent go to that agent through its tool response. Nassimdive cannot insert images into an already-generating chat response.

Only one model request runs at a time. When the display changes faster than inference, Nassimdive skips intermediate frames and discards obsolete answers. During sustained animation there may be no current answer. `live.ticks` counts timer samples and `live.samples` includes input checks. `changes`, `inferences` and `discarded` are separate counters. The last inference duration includes local model loading when cold.

In a persistent Node integration, `connect(emit)` exposes `open(app,options)`, `live(options)` and an async `frames()` iterator for direct consumption of changing JPEG views. The iterator skips ahead for slow readers. It ends on detach or stop. Use `live()` to obtain an actionable frame. Always release control with `stop()` in a finally block.
