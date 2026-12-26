<!-- errors
unknown or unsupported type '*'
unknown type '*'
the initialized global *
-->
# Unknown type

```text
unknown or unsupported type '…'
```

No type has this name here. Types are case-sensitive (`string`, not `String`), a class from another module needs its import, and map types are written `map<string, int>`.

This causes it:

```flywheel
String name = "Ann"
```

This works:

```flywheel
string name = "Ann"
map<string, int> ages = {"Ann": 30}
print name, ages[name]
```

## Messages explained here

- `unknown type '…'`
- `the initialized global …`
