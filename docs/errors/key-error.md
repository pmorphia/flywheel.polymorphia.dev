<!-- errors
type:KeyError
-->
# KeyError

Something was looked up by a name or key that is not there. Test with `in` first, or catch the error.

For example:

```flywheel
map<string, int> ages = {"Ann": 30}
try
    print ages["Bo"]
catch KeyError e
    print "nobody of that name"
end
```
