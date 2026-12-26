<!-- errors
operator '*' cannot be overloaded
-->
# This operator cannot be defined

```text
operator '…' cannot be overloaded
```

Classes can define `+ - * / // % **`, unary `-`, `== < <= > >=`, `[]`, `[]=`, `:`, and `..`. The words `and`, `or`, `not`, `in`, and `is`, and `!=`, which follows from `==`, are fixed.

This causes it:

```flywheel
class A
    function operator !=(A other) returns bool
        return true
    end
end
```

This works:

```flywheel
class A
    int n = 0
    function operator ==(A other) returns bool
        return this.n == other.n
    end
end
print A(1) != A(2)
```
