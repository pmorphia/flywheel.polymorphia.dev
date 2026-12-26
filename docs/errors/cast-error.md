<!-- errors
type:CastError
-->
# CastError

A value could not be converted to the type that was asked for, or it was `null`. Test with `is` or `!= null` before the cast.

For example:

```flywheel
int? n = null
print int(n otherwise 0)
```
