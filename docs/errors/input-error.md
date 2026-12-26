<!-- errors
type:InputError
-->
# InputError

Reading from the terminal failed or the input ended. See [end of input](end-of-input.md).

For example:

```flywheel
try
    print input()
catch InputError e
    print "nothing was typed"
end
```
