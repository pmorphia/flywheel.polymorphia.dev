<!-- errors
callback must return bool
filter functions must return bool
predicates must return bool
sort comparators must return bool
comparison operators must return bool
equality methods must return bool
*.* must return bool
*.equals must return bool
*.contains must return bool for `in`
contains must return bool for `in`
sort expects a function(*, *) returns bool
a function returning bool
* expects a function returning bool
-->
# This function must return bool

```text
callback must return bool
```

The function answers a yes-or-no question for `filter`, `any`, `all`, `sort`, or a comparison, so its result has to be `true` or `false`.

This causes it:

```flywheel
print [1, 2, 3].filter(function(int n) returns int
    return n % 2
end)
```

This works:

```flywheel
print [1, 2, 3].filter(function(int n) => n % 2 == 0)
var xs = [3, 1, 2]
xs.sort(function(int a, int b) => a > b)
print xs
```

## Messages explained here

- `filter functions must return bool`
- `predicates must return bool`
- `sort comparators must return bool`
- `comparison operators must return bool`
- `equality methods must return bool`
- `….… must return bool`
- `….equals must return bool`
- `….contains must return bool for 'in'`
- `contains must return bool for 'in'`
- `sort expects a function(…, …) returns bool`
- `a function returning bool`
- `… expects a function returning bool`
