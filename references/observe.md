# Observe a changing window

Use `observe` across decisions when a visible panel can change while you plan. Nassimdive samples it locally while the session is armed. The next batch can check whether the view stayed the same or wait for a change that may already have happened. For a single action followed by a cropped image or OCR, use `watch`.

Screen-sized, click-through tool overlays can draw on the desktop. Passive sampling and requested screenshots include their visible pixels. A visible overlay can trigger a change. Conditional OCR and remembered pixel clicks retain stricter coverage checks.

## Example

Focus the intended window, then start the observer on its client area. Replace 123 with its window ID. A small result panel is usually best. The optional rectangle below uses **absolute physical screen pixels**, including negative coordinates on displays to the left.

```json
{"op":"observe","mode":"start","window":123,"x":430,"y":260,"w":600,"h":180,"interval":80}
```

Omit all four coordinates to watch the whole client area. If the result says `version:7`, put the following guard immediately before input that depends on that view. It takes a fresh sample. A different version or interrupted observation cancels the rest of the batch.

```json
{"op":"observe","mode":"check","window":123,"version":7}
```

After the intended action, require a newer sampled change and 100 ms of quiet. Pair the wait with a UI scan, OCR or a shot to verify the actual outcome.

```json
[
  {"op":"observe","mode":"wait","window":123,"after":7,"settle":100,"ms":2000},
  {"op":"ui","window":123}
]
```

Omit `after` to require only quiet. Quiet already measured while planning counts. For an update caused by a specific action, check the version immediately before that action and use it as `after`. A timeout or stale version ends the batch. Inspect the result before considering another input.

Use a longer background interval to reduce work between decisions. During an explicit wait for a change, Nassimdive checks the area every 40–200 ms depending on its size, plus capture time. Once it detects a change, it checks again when the requested quiet period ends. Cancellation checks run independently of this cadence.

## Status and limits

- `{"op":"observe","mode":"status"}` checks ownership and reports the latest local summary. Pin `window` on status, check and wait to reject a different target. Only one observer can run. A new start replaces it.
- `watching` reports `window`, `pid`, `bounds`, effective `interval`, `samples`, `version`, `ageMs` since the last sample, `quietMs` through that sample, and `change`, the absolute bounding box of the latest changed tiles or null. Version numbers belong to this session. They are separate from screenshot frame IDs.
- `popup` suspends sampling while the host is disabled or another same-process window takes focus or covers the region. The optional `popup` field identifies that window. Verify it before acting. When the host returns, sampling resumes with a fresh baseline. Earlier versions no longer qualify for checks or waits.
- `focus` or `invalid` disarms the observer on lost foreground, foreign overlap, unavailable window, changed process or geometry, or capture failure. Inspect the target before starting a new observer. Never re-arm a stopped Nassimdive session automatically.
- `{"op":"observe","mode":"stop"}` releases the observer and returns `stopped`. The Nassimdive session stays armed until finished or stopped separately. Session shutdown always releases the observer.
- Use an on-screen rectangle entirely inside the client area, at most 10 million pixels. `interval` accepts 40–500 ms and defaults to 100 ms. Large regions have a longer minimum interval to limit work. `ms` accepts 50–5000 and defaults to 2000. `settle` accepts 0–750 and defaults to 100. Keep `settle` below `ms` and allow time for at least one sample.

The observer keeps tile signatures and summary data between samples. It saves no images. Sampling can miss tiny or brief changes, and a blinking caret or animation may prevent quiet. Avoid moving areas and keep the input's own window and focus checks. A quiet view alone does not prove success.
