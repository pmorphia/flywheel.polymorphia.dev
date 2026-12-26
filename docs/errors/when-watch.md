<!-- errors
* must read a variable or a field, such as `alive` in `when alive do`; parameters and loop variables are not watched
-->
# when has nothing to watch

```text
… must read a variable or a field, such as `alive` in `when alive do`; parameters and loop variables are not watched
```

`when` runs its body when a condition becomes true, so the condition has to read something that can change: a variable or a field. A constant, a parameter, or a loop variable never does.

This causes it:

```flywheel
when 1 < 2 do
    print "always"
end
```

This works:

```flywheel
reactive int score = 0
when score > 10 do
    print "winning"
end
score = 12
```
