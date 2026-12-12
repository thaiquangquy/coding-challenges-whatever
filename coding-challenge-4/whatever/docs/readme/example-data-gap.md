# Known data gap: the example capacity boards are incomplete

`coding-challenge-4/data/capacity.json` lists only six motorbike hubs (four after the merger),
while the brief promises complete boards. A valid motorbike order from a province that is not in
the file (for example Kiên Giang / An Giang or Bình Phước) makes `dispatch` throw

```text
Error: capacity.json: no motorbike capacity for hub "Kiên Giang" on 2025-06-30
```

and the stream stops. The judge's folder is expected to be complete; throwing is deliberate, so a
real data-integrity error is not silently hidden. The AC-07 compat test synthesises complete boards
from `provinces.json` / `regions.json`. For a live demo, run against a completed data folder (or a
demo copy with the missing hubs); the base `data/` folder is untouched. The 1M fixture in
`load/data/` has large boards and does not hit this gap.
