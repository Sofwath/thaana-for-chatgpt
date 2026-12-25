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

## Platform controls

The Swift package exports a SwiftUI editor on iOS 15 and later. Import SwiftUI and ThaanaKit, then use `ThaanaEditor(text: $draft, layout: .phonetic)` with a String binding. Pass nil for native input. The Android JAR includes an EditText filter. Instantiate `new ThaanaInput(editText, Thaana.Layout.PHONETIC)` on the UI thread. Call setLayout(null) to suspend and close() to detach. The adapter source lives in android/ThaanaInput.java. Compile it with android.jar on the classpath when rebuilding the JAR yourself.

Use dedicated non-sensitive plain text fields with an explicit language switch. Single-character pastes may also map. Test system IMEs, autocorrect, accessibility, selection and undo on your actual devices. Native controls handle live typing and allow the app to keep its own text binding. They do not install system-wide keyboards.
