# Canvas gestures

Use only for requested drawing inside a verified live foreground canvas. Select and confirm the correct editor tool first. If necessary prepare layers and choose tools in snapshot mode, then attach with `live` and inspect the full view. A shape pass sends real pointer and keyboard events. It does not import an image or call editor APIs.

```json
{"command":"draw","session":"ID","drawing":{"window":123,"frame":1000000001,"tool":"brush","canvas":[40,80,720,410],"shapes":["stroke current 80,200 150,160 220,210 330,170"]}}
```

Use full live image pixels throughout. The canvas is [left, top, width, height] inside the artwork. A brush path is one continuous pressed gesture. The brush size and style come from the editor.

For a polygonal lasso only, confirm that Enter closes a selection, Alt+Backspace fills it and Ctrl+D deselects. An optional `colorAt` must be a confirmed inline six-digit RGB text field outside the canvas that accepts Ctrl+A, six hex digits and Enter. Otherwise use `current`. Try one small reversible shape and inspect it before grouping. If those shortcuts have other meanings, do not use the lasso pass.

```json
{"command":"draw","session":"ID","drawing":{"window":123,"frame":1000000003,"tool":"lasso","canvas":[40,80,720,410],"colorAt":[900,40],"shapes":["polygon 364152 80,100 200,100 140,190","ellipse 80CDEF 320,200 60,40"],"verify":"Is a blue ellipse visible?"}}
```

Ellipse arguments are center and radii. Nassimdive approximates an ellipse with a polygon. It halts on a missing selection redraw, wide unexpected artwork change or missing visible result. Pixel changes cannot guarantee that the tool or selection is correct. An error may leave an unfinished path or changed pixels. Never repeat a fill automatically.

Use up to 32 shapes and 512 total vertices per pass, within the execution budget. `drawing.background:true` returns a collect ticket. Default `drawing.feedback` is `crop`, with `summary` and `full` also available. `verify` asks local vision about the changed crop after execution. An unconfirmed answer returns the full view. Inspect `drawing.completedShapes`, `drawing.attempting`, `error` and `skipped`. Use `drawing.frame` only for another confirmed pass on the same canvas. Get a full view before ordinary point actions. Use `stop` when finished.
