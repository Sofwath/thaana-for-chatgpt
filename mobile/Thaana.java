package mv.thaana;

public final class Thaana {
    private Thaana() {}
    public static String stripFili(String text) {
        return text.replaceAll("[ަ-ް]", "");
    }
    public static String normalizeDigits(String text) {
        StringBuilder result = new StringBuilder(text);
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if ((c >= '٠' && c <= '٩') || (c >= '۰' && c <= '۹'))
                result.setCharAt(i, (char)('0' + (c & 15)));
        }
        return result.toString();
    }
    public static boolean hasThaana(String text) {
        return java.util.regex.Pattern.compile("[ހ-ޥޱ]").matcher(text).find();
    }
    // JTK mapping tables. See core/JTK-LICENSE.md.
    public enum Layout { PHONETIC, HASSAN_HAMEED, TYPEWRITER }
    private static final String[] TABLE = {
        " !\"#$%&')(*+،-./0123456789:؛>=<؟@ާޞޝޑޭﷲޣޙީޛޚޅޟޏޯ÷ޤޜށޓޫޥޢޘޠޡ]\\[^_`ަބޗދެފގހިޖކލމނޮޕްރސތުވއ×ޔޒ}|{~",
        " !\"#$%&')(*+،-./0123456789:؛>=<؟@ޢޞޗޑޭޟޣޙީޛޚޅމޏޯޕﷲޜށޓޫޥާޘޠޡ]\\[^_`އބްދެފގހިޖކލމނޮޕޤރސތުވަޝޔޒ}|{~",
        " !؛#$%&ﷲ)(*+ށ-ޓޯ0123456789ޡފ\\=ޞ؟@<ޟޏ.“،\"ޥޣޢޘޚޝޛޠޙ×/>:ޜޗ’ޕޤޖލ][^_`ިޅސްާަެވމއނކބދތހޫީުޭރޔޮޑގޒ÷}{~"
    };
    private static final String BIDI = "[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]";
    public static String keyboardText(String text) { return keyboardText(text,Layout.PHONETIC); }
    public static String keyboardText(String text, Layout layout) {
        StringBuilder output = new StringBuilder(text);
        String table = TABLE[layout.ordinal()];
        for (int i=0; i<text.length(); i++) {
            char c = text.charAt(i);
            if (c>=32 && c<=126) output.setCharAt(i,table.charAt(c-32));
        }
        return output.toString();
    }
    public static String searchKey(String text) {
        String nfc = java.text.Normalizer.normalize(text,java.text.Normalizer.Form.NFC);
        return normalizeDigits(stripFili(nfc)).replaceAll(BIDI,"").replaceAll("[\\s\\p{Z}]+"," ").trim().toLowerCase(java.util.Locale.ROOT);
    }
    public static String isolate(String text) {
        return "\u2068" + text.replaceAll(BIDI,"") + "\u2069";
    }
}
