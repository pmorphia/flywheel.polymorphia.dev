<!-- errors
incompatible equality operands
cannot compare * and *
cannot compare * with *
enums support only == and != with the same enum type
operator '==' requires compatible numeric operands
operator '!=' requires compatible numeric operands
operator '<' requires compatible numeric operands
operator '<=' requires compatible numeric operands
operator '>' requires compatible numeric operands
operator '>=' requires compatible numeric operands
-->
# These values cannot be compared

```text
incompatible equality operands
```

`==` compares values of related types, and `<` needs an order. A string is never equal to a number, so the comparison would always be false: convert one side first.

This causes it:

```flywheel
print "5" == 5
```

This works:

```flywheel
print int("5") == 5
print "apple" < "pear"
```

## Messages explained here

- `cannot compare … and …`
- `cannot compare … with …`
- `enums support only == and != with the same enum type`
- `operator '==' requires compatible numeric operands`
- `operator '!=' requires compatible numeric operands`
- `operator '<' requires compatible numeric operands`
- `operator '<=' requires compatible numeric operands`
- `operator '>' requires compatible numeric operands`
- `operator '>=' requires compatible numeric operands`
