<!-- errors
range endpoints must be integers
range endpoints must be int
-->
# Ranges take integers

```text
range endpoints must be integers
```

`a..b` counts in steps of 1, so both ends are integers. For fractions, count with an integer and scale it.

This causes it:

```flywheel
for x in 0.0..1.0 do
    print x
end
```

This works:

```flywheel
for i in 0..4 do
    print i / 4
end
```
