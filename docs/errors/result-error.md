<!-- errors
type:ResultError
-->
# ResultError

A `Result` was read as the variant it is not. See [the Result holds the other variant](result-variant.md).

For example:

```flywheel
Result<int, string> r = Result.error("no luck")
if r.is_ok do
    print r.unwrap()
else
    print r.error()
end
```
