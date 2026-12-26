<!-- errors
'*' is a negated alias of '*'; assign it with =
a negated alias needs a different name
a negated alias needs a different name*
negated aliases (name/negated) are only for bool*
negated aliases need the bool type: *
-->
# Rules for name/negated pairs

```text
'…' is a negated alias of '…'; assign it with =
```

`bool open/closed = true` declares one value with two names, the second always the opposite of the first. It works only for `bool`, the names must differ, and the second can only be set with `=`.

This causes it:

```flywheel
int on/off = 1
```

This works:

```flywheel
bool open/closed = true
closed = true
print open, closed
```

## Messages explained here

- `a negated alias needs a different name`
- `negated aliases (name/negated) are only for bool`
- `negated aliases need the bool type: …`
