<!-- errors
'*' applies to class members
'*' does not apply to *s
'readonly' does not apply to *s
'static' does not apply to *s
a member has one access modifier
a member has one access modifier*
duplicate 'static'
duplicate 'static'*
interface members cannot have modifiers
interface members cannot have modifiers*
-->
# Modifiers that do not apply here

```text
'…' applies to class members
```

`public`, `private`, `protected`, `static`, and `readonly` modify a field or method of a class, once each. `readonly` is for fields, and members of interfaces have none.

This causes it:

```flywheel
class Dog
    private public string name = ""
end
```

This works:

```flywheel
class Dog
    private string name = "Rex"
    static int count = 0
    public function label() returns string
        return this.name
    end
end
print Dog().label()
```

## Messages explained here

- `'…' does not apply to …s`
- `'readonly' does not apply to …s`
- `'static' does not apply to …s`
- `a member has one access modifier`
- `duplicate 'static'`
- `interface members cannot have modifiers`
