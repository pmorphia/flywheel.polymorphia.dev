<!-- errors
cannot format value of type *
formatting nesting exceeds 256
* *.to_string must return string
*.to_string must return string
the function *
-->
# This value cannot be formatted

```text
cannot format value of type …
```

Functions and similar values have no text form, and a `to_string` method must return a `string`. A structure nested more than 256 levels deep, or one that contains itself, cannot be shown either.

This causes it:

```flywheel
class Money
    int cents
    function to_string() returns int
        return this.cents
    end
end
print Money(5)
```

This works:

```flywheel
class Money
    int cents
    function to_string() returns string
        return "{this.cents} cents"
    end
end
print Money(5)
```

## Messages explained here

- `formatting nesting exceeds 256`
- `… ….to_string must return string`
- `….to_string must return string`
- `the function …`
