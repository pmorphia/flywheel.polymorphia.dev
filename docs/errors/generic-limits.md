<!-- errors
generic instantiation of * is too deeply nested
generic structs are not supported; declare one struct per field type, or use a generic class
static methods of generic classes and generic static methods are not supported
-->
# Limits of generics

```text
generic instantiation of … is too deeply nested
```

Generics compile one copy per type, so a generic that keeps using itself with a bigger type would never end. Structs and static methods cannot be generic.

This causes it:

```flywheel
struct Pair<T>
    T a
    T b
end
```

This works:

```flywheel
class Pair<T>
    T a
    T b
end
print Pair(1, 2).b
```

## Messages explained here

- `generic structs are not supported; declare one struct per field type, or use a generic class`
- `static methods of generic classes and generic static methods are not supported`
