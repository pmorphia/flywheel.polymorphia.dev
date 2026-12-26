<!-- errors
unknown unit namespace '*'; *
unknown unit namespace '*' in *; *
unit namespace '*' has no units; add one, such as unit *.base = 1
-->
# Unknown unit namespace

```text
unknown unit namespace '…' …
```

A unit belongs to a namespace, such as `time` or `length`, which is declared first with `unitns` and has at least one unit.

This causes it:

```flywheel
unit weight.kg = 1
```

This works:

```flywheel
unitns weight
unit weight.kg = 1
unit weight.t = 1000
print 2t in kg
```

## Messages explained here

- `unknown unit namespace '…' in … …`
- `unit namespace '…' has no units; add one, such as unit ….base = 1`
