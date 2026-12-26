<!-- errors
map key not found
key * not found
no * in *
no section '*' in *
-->
# The map has no such key

```text
map key not found
```

Reading a key that is not in the map is an error. Test with `in`, or read with a fallback.

This causes it:

```flywheel
map<string, int> ages = {"Ann": 30}
print ages["Bo"]
```

This works:

```flywheel
map<string, int> ages = {"Ann": 30}
if "Bo" in ages do
    print ages["Bo"]
else
    print "unknown"
end
```

## Messages explained here

- `key … not found`
- `no section '…' in …`
