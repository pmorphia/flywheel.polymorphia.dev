<!-- errors
cannot cast null to a non-null type
cannot cast null to a non-null type (*)
cannot cast null to *
cannot use * of null
member '*' of a null value
indexing a null value
cannot convert null to *
cannot destructure null
push to null
weak reference is null
DOM operation requires a non-null element or fragment
-->
# A null value was used

```text
cannot cast null to a non-null type
```

The value is `null` at this point, so it has no members, items, or number. It came from something that may find nothing: a query, a search, or a variable that was never set. Check it before using it.

This causes it:

```flywheel
class User
    string name
end
User? user = null
print user.name
```

This works:

```flywheel
class User
    string name
end
User? user = null
if user != null do
    print user.name
else
    print "nobody"
end
```

## Messages explained here

- `cannot cast null to …`
- `cannot use … of null`
- `member '…' of a null value`
- `indexing a null value`
- `cannot convert null to …`
- `cannot destructure null`
- `push to null`
- `weak reference is null`
- `DOM operation requires a non-null element or fragment`
