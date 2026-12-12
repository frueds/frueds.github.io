# Simulation tests

Stubs of `@minecraft/server` and `@minecraft/server-ui` live in `stub_modules/`.
Run with Node 18+:

```bash
cp stub_modules node_modules -r   # one-time
node simulation.test.mjs
```

The suite drives the real script modules through 27 checks: deposit/ignite,
smelting rates (metal 3/10s, sulfur 3/5s), charcoal batches (3 per 4 wood),
stall-when-output-full with zero item loss, persistence across reload,
break-drops, and exact half-take transfers.
