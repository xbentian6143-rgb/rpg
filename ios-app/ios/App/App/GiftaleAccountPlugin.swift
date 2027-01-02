import AuthenticationServices
import Capacitor
import CryptoKit
import GameKit
import Security
import UIKit

// Opt-in internal TestFlight only. Neither Apple ID nor Game Center is a
// Giftale user ID until the authentication server verifies the credential.
@objc(GiftaleAccountPlugin)
public final class GiftaleAccountPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "GiftaleAccountPlugin"
    public let jsName = "GiftaleAccount"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "appleCredential", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "googleAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "gameCenterProof", returnType: CAPPluginReturnPromise)
    ]

    private var enabled: Bool {
        #if GIFTALE_ENABLE_NATIVE_ACCOUNTS
        return Bundle.main.bundleIdentifier == "games.giftale.app"
        #else
        return false
        #endif
    }
    private var appleCall: CAPPluginCall?
    private var appleNonce: String?
    private var appleController: ASAuthorizationController?
    private var googleSession: ASWebAuthenticationSession?
    private var gcCall: CAPPluginCall?
    private var gcInteractive = false
    private var gcFetching = false
    private var gcRetried = false
    private var gcDeadline: DispatchWorkItem?
    private var gcGeneration: UUID?

    @objc func appleCredential(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.enabled, self.appleCall == nil, self.googleSession == nil, self.gcCall == nil else {
                call.reject("native_auth_unavailable"); return
            }
            var bytes = [UInt8](repeating: 0, count: 32)
            guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else {
                call.reject("nonce_failed"); return
            }
            let nonce = bytes.map { String(format: "%02x", $0) }.joined()
            let hashed = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.email]
            request.nonce = hashed
            let controller = ASAuthorizationController(authorizationRequests: [request])
            self.appleCall = call; self.appleNonce = nonce; self.appleController = controller
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        defer { appleCall = nil; appleNonce = nil; appleController = nil }
        guard let call = appleCall, let nonce = appleNonce,
              let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let data = credential.identityToken, let token = String(data: data, encoding: .utf8), !token.isEmpty else {
            appleCall?.reject("apple_credential_missing"); return
        }
        call.resolve(["status": "credential", "token": token, "nonce": nonce])
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        defer { appleCall = nil; appleNonce = nil; appleController = nil }
        if (error as? ASAuthorizationError)?.code == .canceled {
            appleCall?.resolve(["status": "cancelled"])
        } else { appleCall?.reject("apple_auth_failed") }
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    // PKCE is generated and consumed by Supabase. Only this exact development
    // authorization endpoint may open; the callback never contains access tokens.
    @objc func googleAuthorization(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.enabled, self.appleCall == nil, self.googleSession == nil, self.gcCall == nil,
                  let raw = call.getString("url"), let url = URL(string: raw),
                  let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
                  parts.scheme == "https", parts.user == nil, parts.password == nil,
                  parts.port == nil, parts.fragment == nil,
                  ((parts.host == "nzwlwmeqlpbqkkadvuua.supabase.co" && parts.path == "/auth/v1/authorize") ||
                   (parts.host == "accounts.google.com" && ["/o/oauth2/auth", "/o/oauth2/v2/auth"].contains(parts.path))) else {
                call.reject("google_auth_unavailable"); return
            }
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "games.giftale.app") { [weak self] result, error in
                DispatchQueue.main.async {
                    self?.googleSession = nil
                    if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin {
                        call.resolve(["status": "cancelled"]); return
                    }
                    guard error == nil, let result = result,
                          let callback = URLComponents(url: result, resolvingAgainstBaseURL: false),
                          callback.scheme == "games.giftale.app", callback.host == "oauth", callback.path == "/finish",
                          callback.user == nil, callback.password == nil, callback.port == nil, callback.fragment == nil,
                          let items = callback.queryItems, !items.contains(where: { $0.name == "error" || $0.name == "access_token" || $0.name == "refresh_token" }),
                          items.filter({ $0.name == "code" }).count == 1,
                          let code = items.first(where: { $0.name == "code" })?.value, !code.isEmpty, code.count < 2048 else {
                        call.reject("invalid_oauth_callback"); return
                    }
                    call.resolve(["status": "credential", "code": code])
                }
            }
            self.googleSession = session
            session.presentationContextProvider = self
            if !session.start() { self.googleSession = nil; call.reject("google_auth_failed") }
        }
    }

    @objc func gameCenterProof(_ call: CAPPluginCall) {
        #if GIFTALE_LAUNCH_QA
        call.reject("game_center_deferred"); return
        #endif
        DispatchQueue.main.async {
            guard self.enabled, self.appleCall == nil, self.googleSession == nil, self.gcCall == nil else {
                call.reject("native_auth_unavailable"); return
            }
            self.gcCall = call
            let generation = UUID(); self.gcGeneration = generation
            self.gcInteractive = call.getBool("interactive") ?? false
            self.gcFetching = false
            self.gcRetried = false
            let deadline = DispatchWorkItem { [weak self] in
                guard let self = self, self.gcGeneration == generation else { return }; self.finishGameCenterFailure("timeout")
            }
            self.gcDeadline = deadline
            DispatchQueue.main.asyncAfter(deadline: .now() + (self.gcInteractive ? 120 : 8), execute: deadline)
            let player = GKLocalPlayer.local
            if player.isAuthenticated { self.fetchProof(); return }
            // GameKit supplies any sign-in UI. Never present it on silent startup.
            player.authenticateHandler = { [weak self] controller, error in
                DispatchQueue.main.async {
                    guard let self = self, self.gcCall != nil, self.gcGeneration == generation else { return }
                    if let controller = controller {
                        guard self.gcInteractive, let presenter = self.bridge?.viewController else {
                            self.finishGameCenterFailure("not_authenticated", status: "needsSignIn"); return
                        }
                        if presenter.presentedViewController == nil { presenter.present(controller, animated: true) }
                        else { self.finishGameCenterFailure("presentation_busy") }
                        return
                    }
                    // Authentication callbacks can arrive while GameKit is finishing
                    // system sign-in. An authenticated local player may still fetch proof.
                    guard GKLocalPlayer.local.isAuthenticated else {
                        self.finishGameCenterFailure(error == nil ? "not_authenticated" : "auth_error", error: error); return
                    }
                    self.fetchProof()
                }
            }
        }
    }

    private func finishGameCenter(_ result: [String: Any]) {
        gcDeadline?.cancel(); gcDeadline = nil
        let call = gcCall; gcCall = nil; gcFetching = false; gcGeneration = nil
        call?.resolve(result)
    }

    // Return only a controlled reason and numeric GameKit code; never the
    // underlying error description, player ID, credentials, or signature.
    private func finishGameCenterFailure(_ reason: String, error: Error? = nil, status: String = "unavailable") {
        var result: [String: Any] = ["status": status, "reason": reason,
                                    "authenticated": GKLocalPlayer.local.isAuthenticated]
        if let error = error as NSError?, error.domain == "GKErrorDomain" {
            result["gameKitCode"] = error.code
        }
        finishGameCenter(result)
    }

    private func fetchProof() {
        guard gcCall != nil, !gcFetching, let generation = gcGeneration else { return }
        gcFetching = true
        let player = GKLocalPlayer.local, teamID = player.teamPlayerID
        player.fetchItems(forIdentityVerificationSignature: { [weak self] url, signature, salt, timestamp, error in
            DispatchQueue.main.async {
                guard let self = self, self.gcCall != nil, self.gcGeneration == generation else { return }
                guard GKLocalPlayer.local.isAuthenticated, GKLocalPlayer.local.teamPlayerID == teamID else {
                    self.finishGameCenterFailure("account_changed"); return
                }
                if error != nil {
                    // Try once after a short delay for a just-completed system sign-in.
                    if self.gcInteractive, !self.gcRetried {
                        self.gcRetried = true
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { [weak self] in
                            guard let self = self, self.gcGeneration == generation, self.gcCall != nil else { return }
                            guard GKLocalPlayer.local.isAuthenticated, GKLocalPlayer.local.teamPlayerID == teamID else {
                                self.finishGameCenterFailure("account_changed"); return
                            }
                            self.gcFetching = false
                            self.fetchProof()
                        }
                        return
                    }
                    self.finishGameCenterFailure("proof_error", error: error); return
                }
                guard !teamID.isEmpty, let url = url, let signature = signature, !signature.isEmpty,
                      let salt = salt, !salt.isEmpty, timestamp > 0 else {
                    self.finishGameCenterFailure("empty_proof"); return
                }
                self.finishGameCenter(["status": "proof", "teamPlayerID": teamID,
                    "bundleID": Bundle.main.bundleIdentifier ?? "", "publicKeyURL": url.absoluteString,
                    "timestamp": String(timestamp), "signature": signature.base64EncodedString(),
                    "salt": salt.base64EncodedString()])
            }
        })
    }
}
