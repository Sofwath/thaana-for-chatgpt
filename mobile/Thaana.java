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
}
