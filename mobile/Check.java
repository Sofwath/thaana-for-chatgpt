import mv.thaana.Thaana;
class Check {
    public static void main(String[] args) {
        assert Thaana.stripFili("📌ދިވެހި").equals("📌ދވހ");
        assert Thaana.normalizeDigits("١۲3").equals("123");
        assert Thaana.hasThaana("ޱ") && !Thaana.hasThaana("ަ");
        assert Thaana.keyboardText("divehi rAwqje").equals("ދިވެހި ރާއްޖެ");
        assert Thaana.keyboardText("a",Thaana.Layout.HASSAN_HAMEED).equals("އ");
        assert Thaana.keyboardText("p",Thaana.Layout.TYPEWRITER).equals("ހ");
        assert Thaana.searchKey(" ދިވެހި   ١۲ ").equals("ދވހ 12");
        assert Thaana.isolate("x\u202e").equals("\u2068x\u2069");
    }
}
