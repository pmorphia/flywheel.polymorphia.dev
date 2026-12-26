<!-- errors
type:JsonError
-->
# JsonError

JSON text could not be read, or it holds something else than the program expects.

For example:

```flywheel
import json
try
    print json.parse("oops")
catch JsonError e
    print "that is not JSON"
end
```
