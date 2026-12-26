<!-- errors
required parameters cannot follow default parameters
-->
# Required parameters come first

```text
required parameters cannot follow default parameters
```

Arguments fill parameters from the left, so a parameter without a default after one with a default could never be reached. Move the required ones to the front.

This causes it:

```flywheel
function greet(string mark = "!", string name)
    print name + mark
end
```

This works:

```flywheel
function greet(string name, string mark = "!")
    print name + mark
end
greet("Ann")
```
