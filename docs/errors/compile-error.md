<!-- errors
type:compile
-->
# A compile error

The program was not started, because a line of it is not valid Flywheel. The message says what is wrong, and the `^` marks where. Fix the first error first: later ones are often caused by it.

This causes it:

```flywheel norun
print 1 +
```

This works:

```flywheel
print 1 + 1
```

What to do:

- Read the marked line and the one before it, where a bracket or an `end` may be missing.
- Look up the construct in the [language guide](../language.md).
- Remove parts of the line until it compiles, and add them back one at a time.
