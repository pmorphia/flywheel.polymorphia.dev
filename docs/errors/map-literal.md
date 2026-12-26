<!-- errors
maps cannot be repeated because keys must be unique
maps cannot be repeated
only arrays, tuples, and strings can be repeated
operator * needs numbers, got map<* and *
-->
# Values that cannot form this map

```text
maps cannot be repeated because keys must be unique
```

`*` repeats arrays, tuples, and strings. A map holds each key once, so it cannot be repeated.

This causes it:

```flywheel
var ages = {"Ann": 31}
print ages * 2
```

This works:

```flywheel
print [0] * 3, "ab" * 2
```

## Messages explained here

- `only arrays, tuples, and strings can be repeated`
- `operator … needs numbers, got map<… and …`
