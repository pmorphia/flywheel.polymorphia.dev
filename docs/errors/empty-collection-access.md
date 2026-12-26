<!-- errors
pop from empty array
pop from an empty array
first of an empty sequence
last of an empty sequence
random.choice of an empty array
generator.choice of an empty array
-->
# Taking an item from an empty collection

```text
pop from empty array
```

There is no item to return. Check the length first.

This causes it:

```flywheel
int[] xs = []
print xs.pop()
```

This works:

```flywheel
int[] xs = []
if xs.length > 0 do
    print xs.pop()
else
    print "empty"
end
```

## Messages explained here

- `pop from an empty array`
- `first of an empty sequence`
- `last of an empty sequence`
- `random.choice of an empty array`
- `generator.choice of an empty array`
