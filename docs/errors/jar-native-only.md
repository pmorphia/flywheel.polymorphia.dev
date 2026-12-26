<!-- errors
* needs native code in the jar; use --jar --native (flywheel -jn FILE)
-->
# Not possible in a portable jar

```text
… needs native code in the jar; use --jar --native (flywheel -jn FILE)
```

A portable jar holds only Java bytecode. Windows, C imports, and a few libraries need machine code, which `--native` adds, for the system it is built on.

What to do:

- Build with `flywheel --jar --native FILE`, or `flywheel -jn FILE`.
