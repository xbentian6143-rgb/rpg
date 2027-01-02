import Capacitor
import Foundation
import StoreKit
import UIKit
import Photos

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
        return Bundle.main.bundleIdentifier == "games.giftale.app"
        #else
        return false
        #endif
    }

    // A compiled test flag alone must never permit real App Store purchases.
    private func requireSandbox() async throws {
        guard enabled, #available(iOS 16.0, *),
              case .verified(let app) = try await AppTransaction.shared,
              app.environment == .sandbox,
              app.bundleID == "games.giftale.app" else {
            throw NSError(domain: "GiftaleStoreKit", code: 2, userInfo: [NSLocalizedDescriptionKey: "Sandbox only"])
        }
    }

    private func transaction(_ result: VerificationResult<StoreKit.Transaction>) throws -> [String: Any] {
        guard #available(iOS 16.0, *), case .verified(let t) = result, t.environment == .sandbox else {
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

    private func allowed(_ productID: String) -> Bool {
        #if GIFTALE_LAUNCH_QA
        return productID.hasPrefix("games.giftale.app.item.")
        #else
        return true
        #endif
    }

    @objc func products(_ call: CAPPluginCall) {
        guard enabled else { call.reject("StoreKit disabled"); return }
        guard let ids = call.getArray("productIds", String.self), !ids.isEmpty else { call.reject("Missing products"); return }
        Task {
            do {
                try await requireSandbox()
                let products = try await Product.products(for: ids.filter { self.allowed($0) })
                call.resolve(["products": products.map { ["productId": $0.id, "displayPrice": $0.displayPrice, "displayName": $0.displayName] }])
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard enabled else { call.reject("StoreKit disabled"); return }
        guard let id = call.getString("productId"), allowed(id),
              let token = call.getString("appAccountToken"), let uuid = UUID(uuidString: token),
              let quantity = call.getInt("quantity"), (1...10).contains(quantity) else { call.reject("Invalid purchase"); return }
        Task { @MainActor in
            do {
                try await requireSandbox()
                guard let product = try await Product.products(for: [id]).first, product.id == id,
                      [Product.ProductType.consumable, .nonConsumable, .autoRenewable].contains(product.type),
                      product.type == .consumable || quantity == 1 else { call.reject("Invalid product"); return }
                #if GIFTALE_LAUNCH_QA
                guard product.type == .consumable || product.type == .nonConsumable else { call.reject("Subscription deferred"); return }
                #endif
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
            do { try await requireSandbox() } catch { call.reject(error.localizedDescription); return }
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
                try await requireSandbox()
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
            do { try await requireSandbox() } catch { call.reject(error.localizedDescription); return }
            for await result in StoreKit.Transaction.unfinished {
                guard #available(iOS 16.0, *), case .verified(let t) = result, t.environment == .sandbox, String(t.id) == id, self.allowed(t.productID), t.appAccountToken == uuid else { continue }
                await t.finish()
                call.resolve(["finished": true]); return
            }
            call.resolve(["finished": false])
        }
    }
}

// Add-only photo access: the app never reads the user's library, and the
// request occurs solely when the user chooses “写真に保存”.
@objc(GiftaleDeviceUIPlugin)
public class GiftaleDeviceUIPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GiftaleDeviceUIPlugin"
    public let jsName = "GiftaleDeviceUI"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "savePhoto", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setStatusBar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "copyAccountId", returnType: CAPPluginReturnPromise)
    ]

    @objc func savePhoto(_ call: CAPPluginCall) {
        guard let base64 = call.getString("base64"), base64.count <= 12_000_000,
              let data = Data(base64Encoded: base64), data.count <= 8_000_000,
              data.starts(with: [137, 80, 78, 71, 13, 10, 26, 10]),
              UIImage(data: data) != nil else {
            call.reject("画像の形式が正しくありません"); return
        }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                call.reject("写真への追加が許可されていません"); return
            }
            PHPhotoLibrary.shared().performChanges({
                let request = PHAssetCreationRequest.forAsset()
                let options = PHAssetResourceCreationOptions()
                options.originalFilename = "giftale-card.png"
                options.uniformTypeIdentifier = "public.png"
                request.addResource(with: .photo, data: data, options: options)
            }, completionHandler: { success, error in
                if success { call.resolve() }
                else { call.reject(error?.localizedDescription ?? "写真に保存できませんでした") }
            })
        }
    }

    // Write only the displayed test account UUID, on an explicit user tap.
    @objc func copyAccountId(_ call: CAPPluginCall) {
        guard let value = call.getString("accountId"), UUID(uuidString: value) != nil else {
            call.reject("検証アカウントIDが正しくありません"); return
        }
        DispatchQueue.main.async {
            UIPasteboard.general.string = value
            call.resolve()
        }
    }

    @objc func setStatusBar(_ call: CAPPluginCall) {
        let lightText = call.getBool("lightText") ?? true
        DispatchQueue.main.async {
            if let controller = self.bridge?.viewController as? GiftaleBridgeViewController {
                controller.statusBarLightText = lightText
                controller.setNeedsStatusBarAppearanceUpdate()
            }
            call.resolve()
        }
    }
}

class GiftaleBridgeViewController: CAPBridgeViewController {
    var statusBarLightText = true
    override var preferredStatusBarStyle: UIStatusBarStyle { statusBarLightText ? .lightContent : .darkContent }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GiftaleStoreKitPlugin())
        bridge?.registerPluginInstance(GiftaleDeviceUIPlugin())
        bridge?.registerPluginInstance(GiftaleAccountPlugin())
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView?.scrollView.bounces = false
        webView?.scrollView.showsVerticalScrollIndicator = false
    }
}
