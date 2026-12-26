<!-- errors
map keys must be integers, bool, char, enum, string, tuples of these, or classes with hash() and equals()
set elements must be integers, bool, char, enum, string, tuples of these, or classes with hash() and equals()
class * is used as a map key or set element, so it must define hash() returns int and equals(* other) returns bool
hash() must return int
value is not hashable
-->
# Not usable as a map key or set element

```text
map keys must be integers, bool, char, enum, string, tuples of these, or classes with hash() and equals()
```

Keys are found by their hash, so they must have one and must not change. Numbers with a fraction, arrays, and structs do not qualify. A class does when it defines `hash` and `equals`.

This causes it:

```flywheel
map<double, string> names = {1.5: "a"}
```

This works:

```flywheel
map<int, string> names = {15: "a"}
map<[int, int], string> cells = {[1, 2]: "b"}
print names[15], cells[[1, 2]]
```

## Messages explained here

- `set elements must be integers, bool, char, enum, string, tuples of these, or classes with hash() and equals()`
- `class … is used as a map key or set element, so it must define hash() returns int and equals(… other) returns bool`
- `hash() must return int`
- `value is not hashable`
