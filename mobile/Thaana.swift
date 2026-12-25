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
    // JTK mapping tables. See core/JTK-LICENSE.md.
    public enum Layout: Int { case phonetic, hassanHameed, typewriter }
    private static let tables = [
        " !\"#$%&')(*+،-./0123456789:؛>=<؟@ާޞޝޑޭﷲޣޙީޛޚޅޟޏޯ÷ޤޜށޓޫޥޢޘޠޡ]\\[^_`ަބޗދެފގހިޖކލމނޮޕްރސތުވއ×ޔޒ}|{~",
        " !\"#$%&')(*+،-./0123456789:؛>=<؟@ޢޞޗޑޭޟޣޙީޛޚޅމޏޯޕﷲޜށޓޫޥާޘޠޡ]\\[^_`އބްދެފގހިޖކލމނޮޕޤރސތުވަޝޔޒ}|{~",
        " !؛#$%&ﷲ)(*+ށ-ޓޯ0123456789ޡފ\\=ޞ؟@<ޟޏ.“،\"ޥޣޢޘޚޝޛޠޙ×/>:ޜޗ’ޕޤޖލ][^_`ިޅސްާަެވމއނކބދތހޫީުޭރޔޮޑގޒ÷}{~"
    ].map { Array($0.unicodeScalars) }

    public static func keyboardText(_ text: String, layout: Layout = .phonetic) -> String {
        var result = ""
        for s in text.unicodeScalars {
            let n = Int(s.value)
            result.unicodeScalars.append((32...126).contains(n) ? tables[layout.rawValue][n-32] : s)
        }
        return result
    }
    public static func searchKey(_ text: String) -> String {
        let clean = normalizeDigits(stripFili(text.precomposedStringWithCanonicalMapping))
        return clean.unicodeScalars.filter { !isBidi($0.value) }.map(String.init).joined()
            .lowercased().split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
    }
    private static func isBidi(_ n: UInt32) -> Bool {
        n == 0x61c || n == 0x200e || n == 0x200f || (0x202a...0x202e).contains(n) || (0x2066...0x2069).contains(n)
    }
    public static func isolate(_ text: String) -> String {
        let clean = String(text.unicodeScalars.filter { !isBidi($0.value) })
        return "\u{2068}" + clean + "\u{2069}"
    }
}
