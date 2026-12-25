import mv.thaana.Thaana;
class Check {
    public static void main(String[] args) {
        assert Thaana.stripFili("📌ދިވެހި").equals("📌ދވހ");
        assert Thaana.normalizeDigits("١۲3").equals("123");
        assert Thaana.hasThaana("ޱ") && !Thaana.hasThaana("ަ");
    }
}
