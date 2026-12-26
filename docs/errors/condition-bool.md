<!-- errors
if condition must be bool (no implicit truthiness)
while condition must be bool
condition must be bool, got *
conditions must be bool, got *
boolean operators require bool operands
'not' requires bool (no implicit truthiness)
'not' needs a bool*
'and' needs bool operands
'or' needs bool operands
the condition of 'x if condition else y' must be bool*
case guard must be bool
assert requires bool
'*' needs bools
a bool
-->
# Conditions must be bool

```text
if condition must be bool (no implicit truthiness)
```

A condition is `true` or `false`, never a number, a string, or null. Write out the comparison that you mean.

This causes it:

```flywheel
int n = 3
if n do
    print "some"
end
```

This works:

```flywheel
int n = 3
string s = "hi"
if n != 0 and s.length > 0 do
    print "some"
end
```

## Messages explained here

- `while condition must be bool`
- `condition must be bool, got …`
- `conditions must be bool, got …`
- `boolean operators require bool operands`
- `'not' requires bool (no implicit truthiness)`
- `'not' needs a bool`
- `'and' needs bool operands`
- `'or' needs bool operands`
- `the condition of 'x if condition else y' must be bool`
- `case guard must be bool`
- `assert requires bool`
- `'…' needs bools`
