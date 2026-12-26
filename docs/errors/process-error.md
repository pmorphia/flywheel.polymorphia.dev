<!-- errors
type:ProcessError
-->
# ProcessError

Another program could not be started or controlled. A program that ran and failed is not an error: read `status` of the result.

For example:

```flywheel
import os
try
    var r = os.run(["no-such-program"])
    print r.status
catch ProcessError e
    print "not installed"
end
```
