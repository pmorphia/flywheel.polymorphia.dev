<!-- errors
type:FileError
-->
# FileError

Reading, writing, or finding a file failed. The message has the path and the system's reason. Files can disappear at any time, so catch this error wherever a missing file is normal.

For example:

```flywheel
import fs
try
    print fs.read("settings.txt")
catch FileError e
    print "using the defaults"
end
```
