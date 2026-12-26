<!-- errors
unitconv = relates two different namespaces
unitconv = relates two different namespaces*
unitconv already relates *
unitconv amounts must be positive
unitconv amounts must be positive*
unitconv divides *, which another module declares; *
unitconv expects * or /, or = to relate two namespaces that measure the same thing
unitconv expects * or /, or = to relate two namespaces that measure the same thing*
unitconv names units with their namespace, such as 1time.s
unitconv names units with their namespace, such as 1time.s*
unitconv needs unit namespaces; declare them with*
unitconv relates namespaces of other modules; *
unitconv relates quantities, such as *
-->
# Writing a unitconv

```text
unitconv = relates two different namespaces
```

A relation is written once, as `unitconv 1a.x / 1b.y = 1c.z` or with `*`, using amounts with full unit names. `unitconv 1a.x = 2b.y` says that two namespaces measure the same thing. One of them must be declared in the same module.

This causes it:

```flywheel
unitns length
unit length.m = 1
unitns area
unit area.m2 = 1
unitconv 1length.m = 2length.m
```

This works:

```flywheel
unitns length
unit length.m = 1
unitns area
unit area.m2 = 1
unitconv 1length.m * 1length.m = 1area.m2
print 3m * 4m
```

## Messages explained here

- `unitconv already relates …`
- `unitconv amounts must be positive`
- `unitconv divides …, which another module declares …`
- `unitconv expects … or /, or = to relate two namespaces that measure the same thing`
- `unitconv names units with their namespace, such as 1time.s`
- `unitconv needs unit namespaces; declare them with`
- `unitconv relates namespaces of other modules …`
- `unitconv relates quantities, such as …`
