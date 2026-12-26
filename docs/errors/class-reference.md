<!-- errors
'*' is a class reference, not an instance; call it with () to construct one
'*' is a class reference; call it with () to construct an instance
class reference '*' on its own does nothing
a class reference on its own does nothing; call *() to construct
'*' cannot be used as a constructor
'*' is a Java class; call it with () to construct an object
cannot use class as *
-->
# A class where an instance belongs

```text
'…' is a class reference, not an instance; call it with () to construct one
```

The bare name is the class itself. Parentheses make an instance of it.

This causes it:

```flywheel
class Dog
    string name = "Rex"
end
Dog d = Dog
```

This works:

```flywheel
class Dog
    string name = "Rex"
end
Dog d = Dog()
print d.name
```

## Messages explained here

- `'…' is a class reference; call it with () to construct an instance`
- `class reference '…' on its own does nothing`
- `a class reference on its own does nothing; call …() to construct`
- `'…' cannot be used as a constructor`
- `'…' is a Java class; call it with () to construct an object`
- `cannot use class as …`
