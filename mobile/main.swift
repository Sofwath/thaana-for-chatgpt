precondition(Thaana.stripFili("📌ދިވެހި") == "📌ދވހ")
precondition(Thaana.normalizeDigits("١۲3") == "123")
precondition(Thaana.hasThaana("ޱ") && !Thaana.hasThaana("ަ"))
