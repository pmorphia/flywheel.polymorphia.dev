<!-- errors
missing required constructor field '*'
missing field '*' of struct *
*(...) is missing required field '*'
* requires field '*'
too many fields for struct *
-->
# A required field is missing

```text
missing required constructor field '…'
```

Without a constructor of its own, a class takes its fields in order. This one has no default and got no value.

This causes it:

```flywheel
class User
    string name
    int age
end
print User("Ann").name
```

This works:

```flywheel
class User
    string name
    int age = 0
end
print User("Ann").name, User("Bo", 30).age
```

## Messages explained here

- `missing field '…' of struct …`
- `…(...) is missing required field '…'`
- `… requires field '…'`
- `too many fields for struct …`
