import SwiftUI
import WebKit

/// WKWebView-Wrapper für die fertigen Server-Seiten (/api/v1/render/…) und Markdown+TeX-Fragmente.
/// Höhe wird per postMessage({__lernH,h}) oder scrollHeight gemeldet; WebView scrollt selbst nicht.
struct WebDocView: UIViewRepresentable {
    var url: URL? = nil                 // fertige Server-Seite direkt laden
    var htmlString: String? = nil       // selbst gebautes Dokument (loadHTMLString mit baseURL)
    var base: URL
    @Binding var height: CGFloat
    var interactive: Bool = true        // Visuals/Folien-Interaktion erlauben
    var invert: Bool = false            // helle Visual-Inhalte fürs Dark Mode invertieren

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        let prefs = WKWebpagePreferences()
        prefs.allowsContentJavaScript = true
        cfg.defaultWebpagePreferences = prefs
        if invert {
            cfg.userContentController.addUserScript(WKUserScript(
                source: "var s=document.createElement('style');s.textContent='#vhost,#vtex,#c .vformula{filter:invert(.93) hue-rotate(180deg)}';(document.head||document.documentElement).appendChild(s);",
                injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        let wv = WKWebView(frame: .zero, configuration: cfg)
        wv.backgroundColor = .clear
        wv.isOpaque = false
        wv.scrollView.backgroundColor = .clear
        wv.scrollView.isScrollEnabled = false
        wv.scrollView.bounces = false
        wv.scrollView.pinchGestureRecognizer?.isEnabled = false
        wv.navigationDelegate = context.coordinator
        wv.uiDelegate = context.coordinator
        // __lernH-postMessage des Renderers auffangen
        let hook = WKUserScript(source: """
            (function(){
              var orig = window.postMessage.bind(window);
              window.postMessage = function(m, t){
                try { if (m && typeof m === 'object' && ('__lernH' in m)) { window.webkit.messageHandlers.lernH.postMessage(m); } } catch(e) {}
                return orig(m, t);
              };
            })();
            """, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        wv.configuration.userContentController.add(context.coordinator, name: "lernH")
        wv.configuration.userContentController.addUserScript(hook)
        return wv
    }

    func updateUIView(_ wv: WKWebView, context: Context) {
        context.coordinator.parent = self
        if let url, wv.url != url {
            wv.load(URLRequest(url: url))
        } else if let html = htmlString, context.coordinator.loadedHTML != html {
            context.coordinator.loadedHTML = html
            wv.loadHTMLString(html, baseURL: base)
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        var parent: WebDocView
        var loadedHTML: String? = nil
        init(_ p: WebDocView) { parent = p }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            if message.name == "lernH", let m = message.body as? [String: Any], let h = (m["h"] as? NSNumber)?.doubleValue {
                setHeight(h)
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            measure(webView)
            // KaTeX rendert asynchron – nochmal messen
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { self.measure(webView) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.6) { self.measure(webView) }
        }

        func measure(_ webView: WKWebView) {
            webView.evaluateJavaScript("Math.ceil(Math.max(document.body ? document.body.scrollHeight : 0, document.documentElement ? document.documentElement.scrollHeight : 0))") { [weak self] v, _ in
                if let n = v as? NSNumber { self?.setHeight(n.doubleValue) }
            }
        }

        private func setHeight(_ h: Double) {
            DispatchQueue.main.async {
                let clamped = CGFloat(min(1200, max(40, h)))
                if abs(self.parent.height - clamped) > 1 { self.parent.height = clamped }
            }
        }

        // Neue Fenster (Links) im selben WebView öffnen
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url { webView.load(URLRequest(url: url)) }
            return nil
        }
    }
}

/// Markdown + LaTeX als fertiges HTML-Fragment rendern (über /render.js des Servers: LernHtml.fragmentDoc).
struct MdDocView: View {
    let md: String
    var theme: String = "reading"
    var fontSize: Int = 17
    var base: URL
    var transparent: Bool = true
    @State private var height: CGFloat = 60

    var body: some View {
        WebDocView(htmlString: html, base: base, height: $height)
            .frame(height: height)
    }

    private var html: String {
        let mdJson = Self.jsonStr(md)
        let baseJson = Self.jsonStr(base.absoluteString)
        let themeJson = Self.jsonStr(theme)
        let bg = transparent ? "transparent" : "#0b0d0c"
        let js = """
        try {
          var d = LernHtml.fragmentDoc({html: LernHtml.mdToHtml(MDJSON), theme: THEMEJSON, fontSize: FONTSIZE, id: 'frag'});
          document.open(); document.write(d); document.close();
        } catch(e) { document.body.innerHTML = '<pre style="color:#ff8a7c">'+String(e)+'</pre>'; }
        """
            .replacingOccurrences(of: "MDJSON", with: mdJson)
            .replacingOccurrences(of: "THEMEJSON", with: themeJson)
            .replacingOccurrences(of: "FONTSIZE", with: String(fontSize))
        return "<!doctype html><html><head><meta charset=\"utf-8\">"
            + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
            + "<style>html,body{margin:0;background:" + bg + ";color:#e8e5da}</style>"
            + "<script>window.__LERN_API__=" + baseJson + ";</script>"
            + "<script src=\"" + base.absoluteString + "/render.js\"></script>"
            + "</head><body><script>" + js + "</script></body></html>"
    }

    /// String als JSON-Stringliteral (sicher escapen).
    static func jsonStr(_ s: String) -> String {
        String(data: (try? JSONSerialization.data(withJSONObject: s, options: [.fragmentsAllowed])) ?? Data([0x22, 0x22]), encoding: .utf8) ?? ""
    }
}

/// Fertige Server-Seite (Reader / Visual / Konzeptkarte) in der WKWebView.
struct ServerDocView: View {
    var path: String            // z. B. "/api/v1/render/unit/makro-u01?theme=reading&fontSize=17"
    /// Visuals zeichnen helle "Papier"-SVGs – im Dark Mode invertieren (weiß→dunkel, Text hell).
    var invert: Bool = false
    var fontSize: Int? = nil
    var base: URL
    @State private var height: CGFloat = 200

    var body: some View {
        let sep = path.contains("?") ? "&" : "?"
        let u = URL(string: base.absoluteString + path + (fontSize.map { sep + "fontSize=\($0)" } ?? "")) ?? base
        WebDocView(url: u, base: base, height: $height, invert: invert)
            .frame(height: height)
    }
}