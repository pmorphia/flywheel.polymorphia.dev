<!-- errors
type:ValueError
-->
# ValueError

A value has the right type and still makes no sense for the operation, such as a negative size. Check it before the call, or catch the error where the value comes from.

For example:

```flywheel
function set_volume(int percent)
    if percent < 0 or percent > 100 do
        throw ValueError with "volume is 0 to 100, got {percent}"
    end
    print "volume {percent}"
end
try
    set_volume(120)
catch ValueError e
    print e.message
end
```
