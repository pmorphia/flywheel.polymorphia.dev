<!-- errors
* needs native code in the jar; use --jar --native (flywheel -jn FILE)
import go does not work with --jar*
-->
# Not possible in a portable jar

```text
… needs native code in the jar; use --jar --native (flywheel -jn FILE)
```

A portable jar holds only Java bytecode. Windows, C imports, and a few libraries need machine code, which `--native` adds, for the system it is built on.

What to do:

- Build with `flywheel --jar --native FILE`, or `flywheel -jn FILE`.
- `import go` works in neither kind of jar, because Go's runtime cannot be loaded into the Java process: build an executable with `flywheel --build FILE`.
