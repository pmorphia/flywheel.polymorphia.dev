<!-- errors
import java * needs --jar (flywheel --jar FILE)
import java needs --jar (flywheel --jar FILE)
'*' is not a Java class name
Java class '*' not found
Java class '*' not found in the JDK or on the classpath *
Java class '*' is abstract
Java class '*' has no public *
*' has no public method '*'
*' has no public static method '*'
this value is not a Java object
this program does not run in a JVM
more than one * fits (*); there is:*
no * fits (*); there is:*
-->
# Importing Java classes

```text
import java … needs --jar (flywheel --jar FILE)
```

Java classes exist only in a jar, so the program has to be built with `flywheel --jar`. The class is named in full, such as `java.util.ArrayList`, and its public methods and fields can be used.

This causes it:

```flywheel
import java java.util.ArrayList
print ArrayList().size()
```

This works:

```flywheel norun
import java java.util.ArrayList
var names = ArrayList()
names.add("Ada")
print names.size()
```

Build it with `flywheel --jar FILE`, and list other jars under `> classpath` in `jar.cw`. When several overloads fit, cast an argument to the wanted type.

## Messages explained here

- `import java needs --jar (flywheel --jar FILE)`
- `'…' is not a Java class name`
- `Java class '…' not found`
- `Java class '…' is abstract`
- `Java class '…' has no public …`
- `…' has no public method '…'`
- `…' has no public static method '…'`
- `this value is not a Java object`
- `this program does not run in a JVM`
- `more than one … fits (…); there is:…`
