<!-- errors
a top-level return cannot return *
a top-level return of * needs `flywheel --desktop` or `flywheel --serve`; running and `--build` expect an int exit status
top-level return expects an int exit status*
flywheel * expects the program to `return` an element or fragment at top level
-->
# What the main file can return

```text
a top-level return cannot return …
```

At the top level, `return n` ends the program with the exit status `n`, an `int`. An element is shown as a page by `flywheel --desktop` and `flywheel --serve`, and any other value is for `--export` and `--debug`.

This causes it:

```flywheel
return "done"
```

This works:

```flywheel
print "done"
return 0
```

## Messages explained here

- `a top-level return of … needs 'flywheel --desktop' or 'flywheel --serve'; running and '--build' expect an int exit status`
- `top-level return expects an int exit status`
- `flywheel … expects the program to 'return' an element or fragment at top level`
