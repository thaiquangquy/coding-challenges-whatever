# Scale (AC-09)

Unzip the 1M file first (it is gitignored): `gunzip -c ../load/orders-1m.jsonl.gz > ../load/orders-1m.jsonl`.

Measured on Node 24, single process, warm `dist/`:

```text
$ /usr/bin/time -p sh -c './run.sh ../load/data < ../load/orders-1m.jsonl | wc -l'
1000000
real 10.71
user 10.12
sys 2.19
```

**1,000,000 orders in 10.7 s** (target < 60 s), writing 1,000,000 quote lines.

## 20M/day on several machines

- **Can run in parallel:** loading the read-only `DataSet` once per worker; validation and pricing
  for an order (stateless); distance lookup (memoised per depot pair); formatting the output line.
- **Must keep arrival order:** the first-line dedupe rule per `order_id`, and the capacity ledger
  per `(hub, day)` — first fit in order of arrival.
- **Where the state lives:** partition the input by `order_id` hash for dedupe and by hub for
  capacity. One ordered writer per hub (or per `(hub, day)`) owns the capacity map; the dedupe map
  is partitioned by `order_id`; outputs are merged in input order. No worker reads a clock: the
  order's `created_at` selects the rule set.
