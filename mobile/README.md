# Native text helpers

Add Thaana.swift to your iOS target or copy Thaana.java into app/src/main/java/mv/thaana on Android. The three static methods share names across Swift, Java and Kotlin. Pass a string to Thaana.stripFili to remove marks, Thaana.normalizeDigits to obtain ASCII digits or Thaana.hasThaana to check for a base letter. Preserve the original for display.

```swift
let key = Thaana.normalizeDigits(Thaana.stripFili("ދިވެހި ٢"))
```

```java
import mv.thaana.Thaana;
// Inside your search function
String key = Thaana.normalizeDigits(Thaana.stripFili("ދިވެހި ٢"));
```

Both yield ދވހ 2. No network, language models, keyboard service or UI dependencies. The two test mains run in CI on a desktop JVM and Swift toolchain. Validate font shaping and RTL interactions on your target devices.
