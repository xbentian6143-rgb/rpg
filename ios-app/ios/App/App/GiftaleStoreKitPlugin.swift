import Capacitor
import Foundation
import StoreKit
import UIKit

// Disabled in all checked-in builds. Enable only for a separately signed sandbox
// build after product IDs and the server verifier have been configured.
@objc(GiftaleStoreKitPlugin)
public class GiftaleStoreKitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GiftaleStoreKitPlugin"
    public let jsName = "GiftaleStoreKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unfinished", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise)
    ]

    private var enabled: Bool {
        #if GIFTALE_ENABLE_STOREKIT_SANDBOX
        return Bundle.main.bundleIdentifier == "games.giftale.ios.releasepreview"
        #else
        return false
        #endif
    }

    private func transaction(_ result: VerificationResult<StoreKit.Transaction>) throws -> [String: Any] {
        guard case .verified(let t) = result else {
            throw NSError(domain: "GiftaleStoreKit", code: 1, userInfo: [NSLocalizedDescriptionKey: "Unverified Apple transaction"])
        }
        return [
            "transactionId": String(t.id),
            "originalTransactionId": String(t.originalID),
            "productId": t.productID,
            "appAccountToken": t.appAccountToken?.uuidString.lowercased() ?? "",
            "quantity": t.purchasedQuantity,
            "signedTransaction": result.jwsRepresentation
        ]
    }

    @objc func products(_ call: CAPPluginCall) {
        guard enabled else { call.reject("StoreKit disabled"); return }
        guard let ids = call.getArray("productIds", String.self), !ids.isEmpty else { call.reject("Missing products"); return }
        Task {
            do {
                let products = try await Product.products(for: ids)
                call.resolve(["products": products.map { ["productId": $0.id, "displayPrice": $0.displayPrice, "displayName": $0.displayName] }])
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard enabled else { call.reject("StoreKit disabled"); return }
        guard let id = call.getString("productId"),
              let token = call.getString("appAccountToken"), let uuid = UUID(uuidString: token),
              let quantity = call.getInt("quantity"), (1...10).contains(quantity) else { call.reject("Invalid purchase"); return }
        Task { @MainActor in
            do {
                guard let product = try await Product.products(for: [id]).first, product.id == id,
                      [Product.ProductType.consumable, .nonConsumable, .autoRenewable].contains(product.type),
                      product.type == .consumable || quantity == 1 else { call.reject("Invalid product"); return }
                let result = try await product.purchase(options: [.appAccountToken(uuid), .quantity(quantity)])
                switch result {
                case .success(let verified):
                    call.resolve(["status": "verified", "transaction": try transaction(verified)])
                case .pending: call.resolve(["status": "pending"])
                case .userCancelled: call.resolve(["status": "cancelled"])
                @unknown default: call.reject("Unsupported StoreKit result")
                }
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func unfinished(_ call: CAPPluginCall) {
        guard enabled else { call.reject("StoreKit disabled"); return }
        Task {
            var items: [[String: Any]] = []
            for await result in StoreKit.Transaction.unfinished {
                if let item = try? transaction(result) { items.append(item) }
            }
            call.resolve(["transactions": items])
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        guard enabled else { call.reject("StoreKit disabled"); return }
        // Only invoke in response to an explicit Restore Purchases tap.
        Task { @MainActor in
            do {
                try await AppStore.sync()
                var items: [[String: Any]] = []
                for await result in StoreKit.Transaction.currentEntitlements {
                    if let item = try? transaction(result) { items.append(item) }
                }
                for await result in StoreKit.Transaction.unfinished {
                    if let item = try? transaction(result) { items.append(item) }
                }
                call.resolve(["transactions": items])
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func finish(_ call: CAPPluginCall) {
        guard enabled else { call.reject("StoreKit disabled"); return }
        // The JS coordinator calls this ONLY after a matching durable server
        // acknowledgement. Server verification, not this bridge, grants items.
        guard let id = call.getString("transactionId"),
              let token = call.getString("appAccountToken"), let uuid = UUID(uuidString: token) else {
            call.reject("Missing transaction identity"); return
        }
        Task {
            for await result in StoreKit.Transaction.unfinished {
                guard case .verified(let t) = result, String(t.id) == id, t.appAccountToken == uuid else { continue }
                await t.finish()
                call.resolve(["finished": true]); return
            }
            call.resolve(["finished": false])
        }
    }
}

class GiftaleBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GiftaleStoreKitPlugin())
    }
}
