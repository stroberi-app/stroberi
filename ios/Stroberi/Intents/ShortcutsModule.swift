import Foundation

@objc(ShortcutsModule)
class ShortcutsModule: NSObject {

    @objc
    func testLogTransaction(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        let baseCurrency = IntentDatabaseHelper.readBaseCurrency()
        let now = Date().timeIntervalSince1970 * 1000
        let transactionId = UUID().uuidString.lowercased()
        let merchant = "Test Transaction"
        let matchedCategory = IntentDatabaseHelper.findCategoryForMerchant(merchant)
        let activeTrip = IntentDatabaseHelper.findMostRecentActiveTrip(at: now)

        let success = IntentDatabaseHelper.insertTransaction(
            id: transactionId,
            merchant: merchant,
            amount: -1.00,
            date: now,
            currencyCode: baseCurrency,
            baseCurrencyCode: baseCurrency,
            amountInBaseCurrency: -1.00,
            exchangeRate: 1.0,
            conversionStatus: "ok",
            categoryId: matchedCategory?.id,
            tripId: activeTrip?.id
        )

        if success {
            let summary = IntentDatabaseHelper.formatLogSummary(
                currencyCode: baseCurrency,
                amount: 1.00,
                merchant: merchant,
                category: matchedCategory,
                trip: activeTrip
            )
            resolve(summary)
        } else {
            reject("E_DB_WRITE", "Failed to write test transaction", nil)
        }
    }

    @objc
    static func requiresMainQueueSetup() -> Bool {
        return false
    }
}
