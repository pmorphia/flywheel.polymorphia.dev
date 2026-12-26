<!-- errors
type '*' has no field '*'
type * has no method '*'
unknown field '*' on *
* has no field '*'
* has no member '*'
* has no method '*'
* has no static field '*'
no method '*'
unknown string method '*'
unknown set method '*'
* has no fields; use it as a value
-->
# No such field or method

```text
type '…' has no field '…'
```

The type has no member with this name. Check the spelling and the type of the value: a variable declared as a base class shows only the members of the base class.

This causes it:

```flywheel
print "hello".uppercase()
```

This works:

```flywheel
print "hello".upper(), "hello".length
```

All string methods are in the [library reference](../../stdlib/README.md#strings), those of arrays, maps, and sets in [collections](../collections.md).

## Messages explained here

- `type … has no method '…'`
- `unknown field '…' on …`
- `… has no field '…'`
- `… has no member '…'`
- `… has no method '…'`
- `… has no static field '…'`
- `unknown string method '…'`
- `unknown set method '…'`
- `… has no fields; use it as a value`
