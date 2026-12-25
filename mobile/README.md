# Native text helpers

Add Thaana.swift to your iOS target or copy Thaana.java into app/src/main/java/mv/thaana on Android. The static methods share names across Swift, Java and Kotlin. Pass a string to Thaana.stripFili to remove marks, Thaana.normalizeDigits to obtain ASCII digits or Thaana.hasThaana to check for a base letter. Preserve the original for display.

```swift
let key = Thaana.normalizeDigits(Thaana.stripFili("ދިވެހި ٢"))
```

```java
import mv.thaana.Thaana;
// Inside your search function
String key = Thaana.normalizeDigits(Thaana.stripFili("ދިވެހި ٢"));
```

Both yield ދވހ 2. No network, language models, keyboard service or UI dependencies. The two test mains run in CI on a desktop JVM and Swift toolchain. Validate font shaping and RTL interactions on your target devices.

## Keyboard and mixed script output

```swift
let word = Thaana.keyboardText("divehi")
let alternate = Thaana.keyboardText("a", layout: .hassanHameed)
let keyForIndex = Thaana.searchKey(word)
let displayName = Thaana.isolate("Sam")
```

```java
String word = Thaana.keyboardText("divehi");
String alternate = Thaana.keyboardText("p", Thaana.Layout.TYPEWRITER);
String keyForIndex = Thaana.searchKey(word);
String displayName = Thaana.isolate("Sam");
```

Layout values are phonetic, hassanHameed and typewriter in Swift and PHONETIC, HASSAN_HAMEED and TYPEWRITER in Java. Convert only explicit keyboard input. For IME, password fields, pasted text and editing actions let the OS handle input. searchKey strips fili, normalizes digits, removes bidi formatting, lowercases and collapses spaces. isolate removes existing formatting and adds first-strong and pop-directional isolates for display. Keep the original for storage. Include the JTK notice alongside distributed source.

## Package integration

For Swift Package Manager add the mobile directory as a local package, link ThaanaKit to the app target, then add `import ThaanaKit`. Run `swift build --package-path mobile` from the repository root. Android users can build a Java 8 compatible library from the repository root with a current JDK.

```sh
mkdir -p build/classes
javac --release 8 -encoding UTF-8 -d build/classes mobile/Thaana.java
jar cf build/thaana-mobile.jar -C build/classes mv
```

Copy the JAR into app/libs and use `implementation(files("libs/thaana-mobile.jar"))` in the app dependencies. Keep the MIT and JTK notices with your distribution. Platform-specific keyboard services and full speech models are separate integrations.
