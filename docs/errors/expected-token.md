<!-- errors
expected '*', got '*'
expected *, got *
not a call
not a call*
expected '*' to close *
-->
# Expected one thing, got another

```text
expected '…', got '…'
```

The grammar allows only certain words at this place, and the message names the one that was expected. When it is `end`, a block that started earlier was never closed; when it is `do`, a condition is missing its `do`.

This causes it:

```flywheel
if 1 < 2
    print "yes"
end
```

This works:

```flywheel
if 1 < 2 do
    print "yes"
end
```

Indent the inside of each block: the block without an `end` is then easy to see. `flywheel --format` does it for you.

## Messages explained here

- `expected …, got …`
- `expected '…' to close …`
