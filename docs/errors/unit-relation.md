<!-- errors
no unitconv relates * * *; declare one, such as *
-->
# No relation between these units

```text
no unitconv relates … … …; declare one, such as …
```

Multiplying or dividing two kinds of quantities needs a rule for the result. `metric` and `imperial` have those for area, volume, and speed. Others are declared with `unitconv`.

This causes it:

```flywheel
import metric
import time
print 5kg * 3s
```

This works:

```flywheel
unitns money
unit money.eur = 1
unitns hours
unit hours.h = 1
unitns wage
unit wage.eur_per_h = 1
unitconv 1money.eur / 1hours.h = 1wage.eur_per_h
print 60eur / 4h
```
