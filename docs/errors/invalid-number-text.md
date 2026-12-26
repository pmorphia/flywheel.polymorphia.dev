<!-- errors
invalid or out-of-range integer string
invalid or out-of-range integer string "*"
invalid or out-of-range real string
invalid or out-of-range real string "*"
invalid or out-of-range unsigned integer string
invalid integer '*'
invalid decimal '*'
-->
# Text that is not a number

```text
invalid or out-of-range integer string
```

`int(text)` and `double(text)` accept a number and nothing else: no unit, no thousands separators, and no empty text. Input from people and files often is not one, so catch the error.

This causes it:

```flywheel
print int("12 apples")
```

This works:

```flywheel
string answer = "12 apples"
int n = 0
try
    n = int(answer.split()[0])
catch NumericError e
    print "please type a number"
end
print n
```

## Messages explained here

- `invalid or out-of-range real string`
- `invalid or out-of-range unsigned integer string`
- `invalid integer '…'`
- `invalid decimal '…'`
