import Foundation
import CryptoKit

enum APIError: Error, LocalizedError {
    case http(Int, String)
    case conflict(updated: String?, etag: String?, state: [String: Any]?)
    case network(String)
    case decode(String)

    var errorDescription: String? {
        switch self {
        case .http(let code, let msg): return "HTTP \(code): \(msg)"
        case .conflict: return "412 Konflikt – Serverstand wird gemergt"
        case .network(let msg): return msg
        case .decode(let msg): return "Dekodierfehler: \(msg)"
        }
    }
}

/// API-v1-Client: Base-URL änderbar (Server-Screen), ETag-Cache für große GETs, State-Sync mit If-Match/412, KI-Tasks.
final class APIClient {
    static let shared = APIClient()

    private let session: URLSession
    private var etags: [String: String] = [:]
    private let cacheDir: URL

    init() {
        let cfg = URLSessionConfiguration.default
        cfg.timeoutIntervalForRequest = 30
        cfg.timeoutIntervalForResource = 120
        cfg.requestCachePolicy = .reloadIgnoringLocalCacheData
        session = URLSession(configuration: cfg)
        cacheDir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("lernarena-http-cache", isDirectory: true)
        try? FileManager.default.createDirectory(at: cacheDir, withIntermediateDirectories: true)
    }

    // MARK: Base-URL (änderbar, Default = Tailnet-Server)

    static let defaultBase = "http://100.69.66.54:8770"
    private static let baseKey = "lernarena.serverBase"

    var baseString: String {
        get {
            let v = UserDefaults.standard.string(forKey: APIClient.baseKey) ?? APIClient.defaultBase
            return v.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        }
        set { UserDefaults.standard.setValue(newValue, forKey: APIClient.baseKey) }
    }
    var base: URL { URL(string: baseString)! }

    func url(_ path: String) -> URL {
        var p = path
        if !p.hasPrefix("/") { p = "/" + p }
        return URL(string: p, relativeTo: base)!
    }

    // MARK: GET mit ETag-Cache (Datei-Cache für 304)

    private func cacheKey(_ path: String) -> String {
        Insecure.SHA1.hash(data: Data(path.utf8)).map { String(format: "%02x", $0) }.joined()
    }
    private func cacheFile(_ key: String) -> URL { cacheDir.appendingPathComponent(key + ".bin") }

    /// Liefert Rohdaten; nutzt ETag/If-None-Match + Dateicache bei 304.
    @discardableResult
    func getData(_ path: String, useEtag: Bool = true) async throws -> Data {
        let key = cacheKey(path)
        var req = URLRequest(url: url(path))
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        if useEtag, let e = etags[key] { req.setValue(e, forHTTPHeaderField: "If-None-Match") }
        let (data, resp): (Data, URLResponse)
        do { (data, resp) = try await session.data(for: req) }
        catch { throw APIError.network(error.localizedDescription) }
        guard let http = resp as? HTTPURLResponse else { throw APIError.network("keine HTTP-Antwort") }
        if http.statusCode == 304 {
            if let d = try? Data(contentsOf: cacheFile(key)) { return d }
            throw APIError.http(304, "304 ohne Cache")
        }
        if !(200..<300).contains(http.statusCode) {
            let msg = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            let m = ((msg?["error"] as? [String: Any])?["message"] as? String) ?? String(data: data, encoding: .utf8) ?? ""
            throw APIError.http(http.statusCode, m)
        }
        if let e = http.value(forHTTPHeaderField: "ETag") {
            etags[key] = e
            try? data.write(to: cacheFile(key))
        }
        return data
    }

    func getDecodable<T: Decodable>(_ path: String, as: T.Type, useEtag: Bool = true) async throws -> T {
        let data = try await getData(path, useEtag: useEtag)
        do { return try JSONDecoder().decode(T.self, from: data) }
        catch { throw APIError.decode("\(T.self): \(error.localizedDescription)") }
    }

    func get(_ path: String, useEtag: Bool = true) async throws -> [String: Any] { try await getJSON(path, useEtag: useEtag) }
    func getJSON(_ path: String, useEtag: Bool = true) async throws -> [String: Any] {
        let data = try await getData(path, useEtag: useEtag)
        do {
            let obj = try JSONSerialization.jsonObject(with: data)
            if let dict = obj as? [String: Any] { return dict }
            throw APIError.decode("kein Objekt")
        } catch let e as APIError { throw e }
        catch { throw APIError.decode(error.localizedDescription) }
    }

    // MARK: State-Sync

    struct StateRead { var updated: String?; var state: [String: Any]?; var etag: String? }

    func getState() async throws -> StateRead {
        var req = URLRequest(url: url("/api/v1/state"))
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        let (data, resp) = try await session.data(for: req)
        guard let http = resp as? HTTPURLResponse else { throw APIError.network("keine HTTP-Antwort") }
        let etag = http.value(forHTTPHeaderField: "ETag")
        if !(200..<300).contains(http.statusCode) { throw APIError.http(http.statusCode, "state GET") }
        let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
        let state = obj["state"] as? [String: Any]
        return StateRead(updated: obj["updated"] as? String, state: state, etag: etag)
    }

    /// PUT mit If-Match; bei 412 wird der Serverstand als .conflict geworfen (Caller merged und retried).
    func putState(_ state: [String: Any], ifMatch: String?) async throws -> (updated: String?, etag: String?) {
        var req = URLRequest(url: url("/api/v1/state"))
        req.httpMethod = "PUT"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let ifMatch { req.setValue(ifMatch, forHTTPHeaderField: "If-Match") }
        var payload: [String: Any] = ["state": state]
        if let ifMatch { payload["base_updated"] = ifMatch.replacingOccurrences(of: "W/\"", with: "").replacingOccurrences(of: "\"", with: "") }
        req.httpBody = try JSONSerialization.data(withJSONObject: payload)
        let (data, resp) = try await session.data(for: req)
        guard let http = resp as? HTTPURLResponse else { throw APIError.network("keine HTTP-Antwort") }
        let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
        if http.statusCode == 412 {
            throw APIError.conflict(
                updated: obj["updated"] as? String,
                etag: obj["etag"] as? String ?? http.value(forHTTPHeaderField: "ETag"),
                state: obj["state"] as? [String: Any])
        }
        if !(200..<300).contains(http.statusCode) {
            let m = ((obj["error"] as? [String: Any])?["message"] as? String) ?? "PUT state fehlgeschlagen"
            throw APIError.http(http.statusCode, m)
        }
        return (obj["updated"] as? String, obj["etag"] as? String ?? http.value(forHTTPHeaderField: "ETag"))
    }

    // MARK: KI-Tasks

    /// Wirft bei ok:false / HTTP-Fehler (für hint/grade/explain/generate mit Toast im Caller).
    func ai(_ task: String, _ payload: [String: Any]) async throws -> [String: Any] {
        let r = try await aiRaw(task, payload)
        if (r["ok"] as? Bool) == false {
            let msg = ((r["error"] as? [String: Any])?["message"] as? String) ?? "KI-Fehler"
            throw APIError.http(502, msg)
        }
        if let err = r["error"] as? String { throw APIError.http(502, err) }
        return r
    }

    /// Rohes Ergebnis (auch Fehler-JSON) ohne Werfen – für chat/slide/feynman/mockgen.
    func aiRaw(_ task: String, _ payload: [String: Any]) async throws -> [String: Any] {
        var req = URLRequest(url: url("/api/v1/ai/\(task)"))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONSerialization.data(withJSONObject: payload)
        let (data, resp) = try await session.data(for: req)
        guard let http = resp as? HTTPURLResponse else { throw APIError.network("keine HTTP-Antwort") }
        let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
        if !(200..<300).contains(http.statusCode) {
            let msg = ((obj["error"] as? [String: Any])?["message"] as? String) ?? "HTTP \(http.statusCode)"
            if http.statusCode == 412 { throw APIError.conflict(updated: nil, etag: nil, state: nil) }
            throw APIError.http(http.statusCode, msg)
        }
        return obj
    }

    func aiStatus() async throws -> AIStatusPayload {
        try await getDecodable("/api/v1/ai/status", as: AIStatusPayload.self, useEtag: false)
    }
}