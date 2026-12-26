<!-- errors
cannot modify a frozen array
cannot modify a frozen map
cannot modify a frozen set
cannot modify a frozen *
-->
# The collection is frozen

```text
cannot modify a frozen array
```

`freeze()` made this collection unchangeable for good, for everyone who holds it. Work on a copy, which is not frozen.

This causes it:

```flywheel
var primes = [2, 3, 5].freeze()
primes.push(7)
```

This works:

```flywheel
var primes = [2, 3, 5].freeze()
var more = primes.copy()
more.push(7)
print more
```

## Messages explained here

- `cannot modify a frozen map`
- `cannot modify a frozen set`
- `cannot modify a frozen …`
