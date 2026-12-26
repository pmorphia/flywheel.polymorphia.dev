<!-- errors
expected do*
expected 'do', got *
*; assignments need 'do' ... 'end' or { ... }
expected a condition*
-->
# Missing do

```text
expected do
```

The headers `if`, `unless`, `while`, `for`, `when`, and `case` need a body: `do` ... `end`, braces, or `run` and a single call. `run` takes only a call, so an assignment needs a block.

This causes it:

```flywheel
int x = 0
if x == 0 run x = 1
```

This works:

```flywheel
int x = 0
if x == 0 { x = 1 }
while x < 3 do
    x += 1
end
if x == 3 run print x
```

## Messages explained here

- `expected 'do', got …`
- `…; assignments need 'do' ... 'end' or { ... }`
- `expected a condition`
