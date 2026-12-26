<!-- errors
'*' is used before it is initialized
class * used before its definition
field '*' of * is read before it is assigned
-->
# Used before it has a value

```text
'…' is used before it is initialized
```

Top-level code runs from top to bottom. A function ran, and read a variable or class, before the line that sets it up was reached. Move the declaration above the call.

In Flywheel Lite, this causes it:

```flywheel
function show()
    print limit
end
show()
int limit = 3
```

This works:

```flywheel
int limit = 3
function show()
    print limit
end
show()
```

## Messages explained here

- `class … used before its definition`
- `field '…' of … is read before it is assigned`
