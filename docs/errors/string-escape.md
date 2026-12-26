<!-- errors
unknown string escape
unknown string escape '*'
invalid escape '*'
incomplete escape
incomplete escape*
-->
# Unknown string escape

```text
unknown string escape
```

A backslash in a string starts an escape: `\n` (new line), `\t` (tab), `\r`, `\"`, `\'`, `\\` (a backslash), `\0`, and `\u{...}`. Any other character after it is an error, so that typing mistakes are not lost silently.

This causes it:

```flywheel
print "C:\dir"
```

This works:

```flywheel
print "C:\\dir"
```

Flywheel accepts `/` in paths on Windows too, which needs no escaping.

## Messages explained here

- `invalid escape '…'`
- `incomplete escape`
