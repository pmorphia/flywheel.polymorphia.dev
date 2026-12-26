<!-- errors
unexpected keyword '*' in expression
*, not '*'
-->
# A keyword where a value belongs

```text
unexpected keyword '…' in expression
```

A keyword such as `end`, `do`, or `class` stands where a value was expected. Either the value before it is missing, or the keyword is being used as a name, which it cannot be.

This causes it:

```flywheel
var x = for
```

This works:

```flywheel
var loop_name = "for"
print loop_name
```
