<!-- errors
* expects seconds or a time quantity, not *
-->
# A duration is needed

```text
… expects seconds or a time quantity, not …
```

Give a number of seconds, or a quantity of time such as `500ms`, which needs `import time`.

This causes it:

```flywheel
import time
time.sleep("1")
```

This works:

```flywheel
import time
time.sleep(0.01)
time.sleep(10ms)
print "awake"
```
