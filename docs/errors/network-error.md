<!-- errors
type:NetworkError
-->
# NetworkError

A connection could not be made or was lost. Networks fail for reasons outside of your program, so catch this error, tell the user, and try again later.

For example:

```flywheel
import net
try
    net.connect("127.0.0.1", 1)
catch NetworkError e
    print "offline"
end
```
