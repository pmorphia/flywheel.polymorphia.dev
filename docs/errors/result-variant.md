<!-- errors
unwrap of Result.error(*)
unwrap on an error result
error() of an ok Result
error() on an ok result
*called unwrap*
attempted to unwrap the wrong Result variant
-->
# The Result holds the other variant

```text
unwrap of Result.error(…)
```

`unwrap()` reads the value of a successful result, and `error()` that of a failed one. Check `is_ok` first, or use `match`, which covers both.

This causes it:

```flywheel
Result<int, string> r = Result.error("no luck")
print r.unwrap()
```

This works:

```flywheel
Result<int, string> r = Result.error("no luck")
match r
    case ok value do
        print value
    case error e do
        print "failed:", e
end
```

## Messages explained here

- `unwrap on an error result`
- `error() of an ok Result`
- `error() on an ok result`
- `…called unwrap`
- `attempted to unwrap the wrong Result variant`
