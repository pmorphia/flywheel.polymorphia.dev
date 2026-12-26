<!-- errors
time limit exceeded
-->
# Time limit exceeded

```text
time limit exceeded
```

The playground stops programs that run very long, so that the page stays usable. Usually a loop never ends: check that its condition changes. For long calculations, install Flywheel, which has no limit.

For example:

```flywheel
int n = 10
while n > 0 do
    n -= 1
end
print "done"
```
