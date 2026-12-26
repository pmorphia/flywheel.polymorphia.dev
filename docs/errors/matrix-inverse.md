<!-- errors
mat4.inverted: the matrix cannot be inverted
-->
# The matrix has no inverse

```text
mat4.inverted: the matrix cannot be inverted
```

The transformation loses information, for example by scaling an axis to 0, so it cannot be undone. Look for a scale of 0, or a projection with equal near and far planes.

This causes it:

```flywheel
import vecmath
print vecmath.mat4.scaling(<vector3 1 1 0>).inverted()
```

This works:

```flywheel
import vecmath
print vecmath.mat4.scaling(<vector3 1 1 2>).inverted()
```
