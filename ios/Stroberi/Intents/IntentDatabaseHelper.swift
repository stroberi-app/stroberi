import Foundation
import SQLite3

struct MatchedCategory: Equatable {
    let id: String
    let name: String
    let icon: String
}

struct ActiveTrip: Equatable {
    let id: String
    let name: String
    let icon: String
    let currencyCode: String?
}

struct IntentDatabaseHelper {

    private static let SQLITE_TRANSIENT = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

    // Matches database/actions/trips.ts so trips created right before a transaction count as active.
    private static let activeTripGracePeriodMs: Double = 60_000

    // Must stay in sync with data/currencies.ts — Intl.NumberFormat in the
    // JS layer rejects codes outside this set, which would crash the app
    // when rendering the offending transaction.
    private static let supportedCurrencyCodes: Set<String> = [
        "USD", "EUR", "GBP", "JPY", "CNY", "RUB", "INR", "BRL", "MXN", "AUD",
        "CAD", "CHF", "ZAR", "SEK", "NOK", "KRW", "TRY", "NZD", "SGD", "HKD",
        "PLN", "DKK", "HUF", "CZK", "ILS", "CLP", "PHP", "AED", "COP", "SAR",
        "MYR", "RON", "IDR", "THB", "RSD", "BAM"
    ]

    // Unambiguous symbol → ISO-4217 code. Excludes "$" and "kr" because they're
    // shared across multiple currencies (USD/CAD/AUD/NZD/SGD/HKD/..., SEK/NOK/DKK).
    // For those we fall back to the user's base currency.
    private static let unambiguousSymbols: [(symbol: String, code: String)] = [
        ("R$", "BRL"),    // must be matched before plain "$"
        ("£", "GBP"),
        ("€", "EUR"),
        ("₹", "INR"),
        ("₺", "TRY"),
        ("₩", "KRW"),
        ("₪", "ILS"),
        ("₱", "PHP"),
        ("₽", "RUB"),
        ("zł", "PLN"),
        ("Ft", "HUF"),
        ("Kč", "CZK"),
        ("Rp", "IDR"),
        ("฿", "THB"),
        ("¥", "JPY"),     // ambiguous with CNY but JPY is the overwhelming default
    ]

    // MARK: - Currency Validation

    /// Returns an uppercased, trimmed ISO-4217 code if supported, otherwise nil.
    static func normalizedCurrencyCode(_ input: String?) -> String? {
        guard let raw = input else { return nil }
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        guard !trimmed.isEmpty, supportedCurrencyCodes.contains(trimmed) else { return nil }
        return trimmed
    }

    /// WatermelonDB's localStorage wraps values with `JSON.stringify`, so a string
    /// "RSD" lands on disk as the 5-char sequence `"RSD"`. Peel off the JSON wrapper
    /// if present; fall back to the raw value otherwise.
    static func unwrapJSONString(_ raw: String) -> String {
        guard let data = raw.data(using: .utf8) else { return raw }
        if let decoded = try? JSONSerialization.jsonObject(
            with: data, options: [.fragmentsAllowed]
        ) as? String {
            return decoded
        }
        return raw
    }

    // MARK: - Merchant Normalization

    /// Normalizes merchant names from Apple Pay triggers (e.g. "STARBUCKS #4821",
    /// "LIDL 0142", "UBER *EATS") so repeat visits match the user's existing history
    /// without merging distinct brands like "Uber Eats" and "Uber Trip".
    static func normalizeMerchantName(_ merchant: String) -> String {
        var value = merchant
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()

        guard !value.isEmpty else { return "" }

        // Remove explicit store-number markers such as "#4821" or "# 12".
        value = value.replacingOccurrences(
            of: #"#\s*\d+\b"#,
            with: " ",
            options: .regularExpression
        )

        // Turn separator punctuation (*, -, _, /) into spaces.
        value = value.replacingOccurrences(
            of: #"[\*\-_\/]+"#,
            with: " ",
            options: .regularExpression
        )

        // Collapse consecutive whitespace.
        value = value.replacingOccurrences(
            of: #"\s+"#,
            with: " ",
            options: .regularExpression
        ).trimmingCharacters(in: .whitespacesAndNewlines)

        // Strip trailing numeric store/terminal IDs (e.g. "lidl 0142" -> "lidl")
        // only when preceded by at least one non-digit word.
        let strippedTrailingDigits = value.replacingOccurrences(
            of: #"(?<=\D)\s+\d+$"#,
            with: "",
            options: .regularExpression
        ).trimmingCharacters(in: .whitespacesAndNewlines)

        return strippedTrailingDigits.isEmpty ? value : strippedTrailingDigits
    }

    // MARK: - Amount Text Parsing

    /// Parses the formatted Amount string that iOS Shortcuts' Transaction trigger
    /// exposes (e.g. "£12.40", "50,00 RSD", "$12.34"). Returns the numeric value
    /// and, when unambiguously detectable, the ISO-4217 currency code.
    static func parseAmountText(_ text: String) -> (amount: Double, currencyCode: String?)? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }

        // 1. Detect a 3-letter ISO code if present (case-insensitive, word-bounded).
        var detectedCode: String? = nil
        if let range = trimmed.range(
            of: #"(?i)\b[A-Za-z]{3}\b"#, options: .regularExpression
        ) {
            let candidate = String(trimmed[range]).uppercased()
            if supportedCurrencyCodes.contains(candidate) {
                detectedCode = candidate
            }
        }

        // 2. Otherwise look for an unambiguous currency symbol.
        if detectedCode == nil {
            for entry in unambiguousSymbols where trimmed.contains(entry.symbol) {
                detectedCode = entry.code
                break
            }
        }

        guard let amount = parseNumericPortion(trimmed) else { return nil }
        return (amount, detectedCode)
    }

    /// Extracts a Double from a string that may be surrounded by currency symbols /
    /// codes and that may use either "." or "," as the decimal separator.
    private static func parseNumericPortion(_ text: String) -> Double? {
        // Keep only digits and separators; drop everything else (symbols, letters, spaces).
        let kept = text.filter { ch in
            ch.isNumber || ch == "." || ch == "," || ch == "-"
        }
        guard !kept.isEmpty else { return nil }

        let dotCount = kept.filter { $0 == "." }.count
        let commaCount = kept.filter { $0 == "," }.count

        let normalized: String
        if dotCount > 0 && commaCount > 0 {
            // Both separators present — whichever is rightmost is the decimal.
            let lastDot = kept.lastIndex(of: ".")!
            let lastComma = kept.lastIndex(of: ",")!
            if lastDot > lastComma {
                // "1,234.56" — comma = thousands, dot = decimal.
                normalized = kept.replacingOccurrences(of: ",", with: "")
            } else {
                // "1.234,56" — dot = thousands, comma = decimal.
                normalized = kept
                    .replacingOccurrences(of: ".", with: "")
                    .replacingOccurrences(of: ",", with: ".")
            }
        } else if commaCount > 0 {
            normalized = normalizeSingleSeparator(kept, separator: ",")
        } else if dotCount > 0 {
            normalized = normalizeSingleSeparator(kept, separator: ".")
        } else {
            normalized = kept
        }

        return Double(normalized)
    }

    /// Decides whether a lone separator is decimal or thousands.
    /// Multiple occurrences → thousands ("1.234.567" → 1234567).
    /// Single occurrence with exactly 3 digits following → thousands ("1,234" → 1234).
    /// Otherwise → decimal ("12,34" → 12.34).
    private static func normalizeSingleSeparator(
        _ text: String, separator: Character
    ) -> String {
        let count = text.filter { $0 == separator }.count
        guard let lastIdx = text.lastIndex(of: separator) else { return text }
        let digitsAfter = text.distance(from: lastIdx, to: text.endIndex) - 1
        let isThousands = count > 1 || digitsAfter == 3

        if isThousands {
            return text.replacingOccurrences(of: String(separator), with: "")
        }
        if separator == "," {
            return text.replacingOccurrences(of: ",", with: ".")
        }
        return text
    }

    // MARK: - Formatting

    static func formatLogSummary(
        currencyCode: String,
        amount: Double,
        merchant: String,
        category: MatchedCategory?,
        trip: ActiveTrip?
    ) -> String {
        let formatted = String(format: "%.2f", abs(amount))
        let displayMerchant = merchant.trimmingCharacters(in: .whitespacesAndNewlines)
        var parts = ["Logged \(currencyCode) \(formatted) at \(displayMerchant.isEmpty ? "Merchant" : displayMerchant)"]

        if let category {
            let label = [category.icon, category.name]
                .filter { !$0.isEmpty }
                .joined(separator: " ")
            if !label.isEmpty {
                parts.append(label)
            }
        }

        if let trip {
            let label = [trip.icon, trip.name]
                .filter { !$0.isEmpty }
                .joined(separator: " ")
            if !label.isEmpty {
                parts.append(label)
            }
        }

        return parts.joined(separator: " · ")
    }

    // MARK: - Database Path

    static func getDatabasePath() -> String? {
        guard let documentsURL = FileManager.default.urls(
            for: .documentDirectory,
            in: .userDomainMask
        ).first else {
            return nil
        }
        let dbPath = documentsURL.appendingPathComponent("watermelon.db").path
        guard FileManager.default.fileExists(atPath: dbPath) else {
            return nil
        }
        return dbPath
    }

    private static func readStringColumn(_ stmt: OpaquePointer?, index: Int32) -> String? {
        guard let cString = sqlite3_column_text(stmt, index) else { return nil }
        return String(cString: cString)
    }

    private static func readLocalStorageValue(db: OpaquePointer?, key: String) -> String? {
        var stmt: OpaquePointer?
        let query = "SELECT value FROM local_storage WHERE key = ?"
        guard sqlite3_prepare_v2(db, query, -1, &stmt, nil) == SQLITE_OK else {
            return nil
        }
        defer { sqlite3_finalize(stmt) }

        sqlite3_bind_text(stmt, 1, (key as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)

        if sqlite3_step(stmt) == SQLITE_ROW, let raw = readStringColumn(stmt, index: 0) {
            return unwrapJSONString(raw)
        }
        return nil
    }

    // MARK: - Read Base Currency

    static func readBaseCurrency(dbPath overridePath: String? = nil) -> String {
        guard let dbPath = overridePath ?? getDatabasePath() else { return "USD" }

        var db: OpaquePointer?
        guard sqlite3_open_v2(dbPath, &db, SQLITE_OPEN_READONLY, nil) == SQLITE_OK else {
            return "USD"
        }
        defer { sqlite3_close(db) }

        if let raw = readLocalStorageValue(db: db, key: "defaultCurrency") {
            return normalizedCurrencyCode(raw) ?? "USD"
        }

        return "USD"
    }

    // MARK: - Smart Merchant Auto-Categorization

    /// Looks up the most recently used valid category for a merchant.
    /// First tries an exact case-insensitive match, then falls back to normalized
    /// merchant matching so Apple Pay store numbers ("Starbucks #4821") match
    /// prior history ("Starbucks").
    static func findCategoryForMerchant(
        _ merchant: String,
        dbPath overridePath: String? = nil
    ) -> MatchedCategory? {
        let trimmed = merchant.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, let dbPath = overridePath ?? getDatabasePath() else {
            return nil
        }

        var db: OpaquePointer?
        guard sqlite3_open_v2(dbPath, &db, SQLITE_OPEN_READONLY, nil) == SQLITE_OK else {
            return nil
        }
        defer { sqlite3_close(db) }

        // 1. Exact case-insensitive merchant match (fastest path).
        let exactSql = """
            SELECT c.id, c.name, c.icon
            FROM transactions t
            INNER JOIN categories c ON c.id = t."categoryId"
            WHERE COALESCE(t._status, '') != 'deleted'
              AND COALESCE(c._status, '') != 'deleted'
              AND t."categoryId" IS NOT NULL
              AND trim(t."categoryId") != ''
              AND lower(trim(t.merchant)) = lower(trim(?))
            ORDER BY t.date DESC, t.created_at DESC
            LIMIT 1
            """

        var exactStmt: OpaquePointer?
        if sqlite3_prepare_v2(db, exactSql, -1, &exactStmt, nil) == SQLITE_OK {
            defer { sqlite3_finalize(exactStmt) }
            sqlite3_bind_text(exactStmt, 1, (trimmed as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)

            if sqlite3_step(exactStmt) == SQLITE_ROW,
               let id = readStringColumn(exactStmt, index: 0),
               let name = readStringColumn(exactStmt, index: 1) {
                let icon = readStringColumn(exactStmt, index: 2) ?? ""
                return MatchedCategory(id: id, name: name, icon: icon)
            }
        }

        // 2. Normalized merchant match over recent categorized history.
        let targetNormalized = normalizeMerchantName(trimmed)
        guard !targetNormalized.isEmpty else { return nil }

        let recentSql = """
            SELECT t.merchant, c.id, c.name, c.icon
            FROM transactions t
            INNER JOIN categories c ON c.id = t."categoryId"
            WHERE COALESCE(t._status, '') != 'deleted'
              AND COALESCE(c._status, '') != 'deleted'
              AND t."categoryId" IS NOT NULL
              AND trim(t."categoryId") != ''
              AND trim(t.merchant) != ''
            ORDER BY t.date DESC, t.created_at DESC
            LIMIT 300
            """

        var recentStmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, recentSql, -1, &recentStmt, nil) == SQLITE_OK else {
            return nil
        }
        defer { sqlite3_finalize(recentStmt) }

        while sqlite3_step(recentStmt) == SQLITE_ROW {
            guard let candidateMerchant = readStringColumn(recentStmt, index: 0),
                  let id = readStringColumn(recentStmt, index: 1),
                  let name = readStringColumn(recentStmt, index: 2) else {
                continue
            }

            if normalizeMerchantName(candidateMerchant) == targetNormalized {
                let icon = readStringColumn(recentStmt, index: 3) ?? ""
                return MatchedCategory(id: id, name: name, icon: icon)
            }
        }

        return nil
    }

    // MARK: - Active Trip Auto-Linking

    /// Returns the most recently started non-archived trip covering `referenceTimeMs`,
    /// unless the user explicitly turned off the `trips_enabled` setting.
    static func findMostRecentActiveTrip(
        at referenceTimeMs: Double = Date().timeIntervalSince1970 * 1000,
        dbPath overridePath: String? = nil
    ) -> ActiveTrip? {
        guard let dbPath = overridePath ?? getDatabasePath() else { return nil }

        var db: OpaquePointer?
        guard sqlite3_open_v2(dbPath, &db, SQLITE_OPEN_READONLY, nil) == SQLITE_OK else {
            return nil
        }
        defer { sqlite3_close(db) }

        if let storedTripsFlag = readLocalStorageValue(db: db, key: "trips_enabled"),
           storedTripsFlag.lowercased() == "false" {
            return nil
        }

        let sql = """
            SELECT id, name, icon, "currencyCode"
            FROM trips
            WHERE COALESCE(_status, '') != 'deleted'
              AND "isArchived" = 0
              AND "startDate" <= ?
              AND ("endDate" IS NULL OR "endDate" >= ?)
            ORDER BY "startDate" DESC
            LIMIT 1
            """

        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK else {
            return nil
        }
        defer { sqlite3_finalize(stmt) }

        sqlite3_bind_double(stmt, 1, referenceTimeMs + activeTripGracePeriodMs)
        sqlite3_bind_double(stmt, 2, referenceTimeMs)

        if sqlite3_step(stmt) == SQLITE_ROW,
           let id = readStringColumn(stmt, index: 0),
           let name = readStringColumn(stmt, index: 1) {
            let icon = readStringColumn(stmt, index: 2) ?? ""
            let currencyCode = normalizedCurrencyCode(readStringColumn(stmt, index: 3))
            return ActiveTrip(id: id, name: name, icon: icon, currencyCode: currencyCode)
        }

        return nil
    }

    // MARK: - Insert Transaction

    static func insertTransaction(
        id: String,
        merchant: String,
        amount: Double,
        date: Double,
        currencyCode: String,
        baseCurrencyCode: String,
        amountInBaseCurrency: Double,
        exchangeRate: Double,
        conversionStatus: String,
        categoryId: String? = nil,
        tripId: String? = nil,
        dbPath overridePath: String? = nil
    ) -> Bool {
        guard let dbPath = overridePath ?? getDatabasePath() else { return false }

        var db: OpaquePointer?
        guard sqlite3_open_v2(dbPath, &db, SQLITE_OPEN_READWRITE, nil) == SQLITE_OK else {
            return false
        }
        defer { sqlite3_close(db) }

        guard sqlite3_exec(db, "BEGIN IMMEDIATE", nil, nil, nil) == SQLITE_OK else {
            return false
        }

        let insertSql = """
            INSERT INTO transactions (
                id, merchant, note, amount, created_at, updated_at, date,
                "currencyCode", "categoryId", "baseCurrencyCode",
                "amountInBaseCurrency", "exchangeRate", "conversionStatus",
                "recurringTransactionId", "tripId", _status, _changed
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 'created', '')
            """

        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, insertSql, -1, &stmt, nil) == SQLITE_OK else {
            sqlite3_exec(db, "ROLLBACK", nil, nil, nil)
            return false
        }

        sqlite3_bind_text(stmt, 1, (id as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)
        sqlite3_bind_text(stmt, 2, (merchant as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)
        sqlite3_bind_text(stmt, 3, ("" as NSString).utf8String, -1, Self.SQLITE_TRANSIENT) // note
        sqlite3_bind_double(stmt, 4, amount)
        sqlite3_bind_double(stmt, 5, date) // created_at
        sqlite3_bind_double(stmt, 6, date) // updated_at
        sqlite3_bind_double(stmt, 7, date) // date
        sqlite3_bind_text(stmt, 8, (currencyCode as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)

        let trimmedCategoryId = categoryId?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let validCategoryId = trimmedCategoryId, !validCategoryId.isEmpty {
            sqlite3_bind_text(stmt, 9, (validCategoryId as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)
        } else {
            sqlite3_bind_null(stmt, 9)
        }

        sqlite3_bind_text(stmt, 10, (baseCurrencyCode as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)
        sqlite3_bind_double(stmt, 11, amountInBaseCurrency)
        sqlite3_bind_double(stmt, 12, exchangeRate)
        sqlite3_bind_text(stmt, 13, (conversionStatus as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)

        let trimmedTripId = tripId?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let validTripId = trimmedTripId, !validTripId.isEmpty {
            sqlite3_bind_text(stmt, 14, (validTripId as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)
        } else {
            sqlite3_bind_null(stmt, 14)
        }

        let inserted = sqlite3_step(stmt) == SQLITE_DONE
        sqlite3_finalize(stmt)

        guard inserted else {
            sqlite3_exec(db, "ROLLBACK", nil, nil, nil)
            return false
        }

        if let validCategoryId = trimmedCategoryId, !validCategoryId.isEmpty {
            let bumpSql = """
                UPDATE categories
                SET "usageCount" = COALESCE("usageCount", 0) + 1,
                    updated_at = ?
                WHERE id = ? AND COALESCE(_status, '') != 'deleted'
                """
            var bumpStmt: OpaquePointer?
            if sqlite3_prepare_v2(db, bumpSql, -1, &bumpStmt, nil) == SQLITE_OK {
                sqlite3_bind_double(bumpStmt, 1, date)
                sqlite3_bind_text(bumpStmt, 2, (validCategoryId as NSString).utf8String, -1, Self.SQLITE_TRANSIENT)
                _ = sqlite3_step(bumpStmt)
                sqlite3_finalize(bumpStmt)
            }
        }

        if sqlite3_exec(db, "COMMIT", nil, nil, nil) != SQLITE_OK {
            sqlite3_exec(db, "ROLLBACK", nil, nil, nil)
            return false
        }

        return true
    }

    // MARK: - Currency Conversion

    static func fetchExchangeRate(
        from targetCurrency: String,
        to baseCurrency: String
    ) -> Double? {
        let target = targetCurrency.lowercased()
        let base = baseCurrency.lowercased()

        let urls = [
            "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/\(target).json",
            "https://currency-api.pages.dev/v1/currencies/\(target).json"
        ]

        for urlString in urls {
            guard let url = URL(string: urlString) else { continue }

            let semaphore = DispatchSemaphore(value: 0)
            var resultRate: Double?

            var request = URLRequest(url: url)
            request.timeoutInterval = 5

            let task = URLSession.shared.dataTask(with: request) { data, response, error in
                defer { semaphore.signal() }
                guard error == nil,
                      let httpResponse = response as? HTTPURLResponse,
                      httpResponse.statusCode == 200,
                      let data = data,
                      let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                      let currencyData = json[target] as? [String: Any],
                      let rate = currencyData[base] as? Double,
                      rate > 0, rate.isFinite else {
                    return
                }
                resultRate = rate
            }
            task.resume()
            semaphore.wait()

            if let rate = resultRate {
                return rate
            }
        }

        return nil
    }
}
