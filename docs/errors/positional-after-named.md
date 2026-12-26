<!-- errors
positional arguments come before named ones (name=value)
positional arguments come before named ones (name=value)*
-->
# Positional arguments come first

```text
positional arguments come before named ones (name=value)
```

After an argument with a name, position no longer says which parameter is meant. Put the ones without names first.

This causes it:

```flywheel
function box(int width, int height)
    print width, height
end
box(width=3, 4)
```

This works:

```flywheel
function box(int width, int height)
    print width, height
end
box(3, height=4)
```
