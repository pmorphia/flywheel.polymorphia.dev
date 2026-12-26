<!-- errors
enum requires at least one member
enum requires at least one member*
duplicate enum member '*'
enum * has no member '*'
an enum member name
-->
# Members of an enum

```text
enum requires at least one member
```

An enum lists its possible values, each with its own name and at least one. Members are separated by commas or new lines, and are case-sensitive.

This causes it:

```flywheel
enum Color
    Red, Green
end
print Color.Blue
```

This works:

```flywheel
enum Color
    Red, Green, Blue
end
print Color.Blue
```

## Messages explained here

- `duplicate enum member '…'`
- `enum … has no member '…'`
- `an enum member name`
