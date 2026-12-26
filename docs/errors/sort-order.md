<!-- errors
sort() without a comparator requires numbers, chars, bools, or strings*
cannot sort NaN values
array changed size while sorting
-->
# Values without an order

```text
sort() without a comparator requires numbers, chars, bools, or strings
```

`sort()` knows the order of numbers and text. For other items, pass a function that says whether `a` goes before `b`. `nan` has no place in any order: remove it first.

This causes it:

```flywheel
class User
    string name
end
var users = [User("Bo"), User("Ann")]
users.sort()
```

This works:

```flywheel
class User
    string name
end
var users = [User("Bo"), User("Ann")]
users.sort(function(User a, User b) => a.name < b.name)
print users[0].name
```

## Messages explained here

- `cannot sort NaN values`
- `array changed size while sorting`
