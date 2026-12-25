import Foundation
public enum Thaana {
    public static func stripFili(_ text: String) -> String {
        String(text.unicodeScalars.filter { !(0x7a6...0x7b0).contains($0.value) })
    }
    public static func normalizeDigits(_ text: String) -> String {
        var result = ""
        for scalar in text.unicodeScalars {
            let n = scalar.value
            if (0x660...0x669).contains(n) || (0x6f0...0x6f9).contains(n) {
                result += String(n & 15)
            } else { result.unicodeScalars.append(scalar) }
        }
        return result
    }
    public static func hasThaana(_ text: String) -> Bool {
        text.unicodeScalars.contains { (0x780...0x7a5).contains($0.value) || $0.value == 0x7b1 }
    }
}
