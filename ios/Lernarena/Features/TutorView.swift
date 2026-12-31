import SwiftUI

// MARK: - KI-Tutor (Tutor.jsx)

struct TutorView: View {
    @Environment(AppState.self) private var app
    @State private var input = ""
    @State private var busy = false
    @FocusState private var focused: Bool
    @State private var scrollId: String? = nil

    private let quick = ["Was ist der Unterschied zwischen BIP und BNE?",
                         "Erkläre die IS-LM-Kurve Schritt für Schritt.",
                         "Wie rechne ich Preiselastizität?",
                         "Was sind Opportunitätskosten?"]

    private var messages: [[String: Any]] {
        var t = (app.state["tutor"] as? [[String: Any]]) ?? []
        if t.isEmpty { t = [["role": "assistant", "content": "Hi! Ich bin dein KI-Tutor. Frag mich alles zu den Fächern – ich erkläre mit Formeln und Beispielen. Wähle oben ein Fach/Einheit als Kontext."]] }
        return t
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 10) {
                        ForEach(Array(messages.enumerated()), id: \.offset) { i, m in
                            let role = m["role"] as? String ?? "assistant"
                            let content = m["content"] as? String ?? ""
                            HStack {
                                if role == "user" { Spacer() }
                                VStack(alignment: role == "user" ? .trailing : .leading, spacing: 4) {
                                    if role == "user" {
                                        Text(content).font(.ui(14)).foregroundStyle(Color(hex: "14100d"))
                                            .padding(.horizontal, 12).padding(.vertical, 8)
                                            .background(Theme.go)
                                            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                    } else {
                                        MdDocView(md: content, theme: "dark", fontSize: 14, base: app.api.base)
                                            .padding(10)
                                            .background(Theme.panel)
                                            .overlay(RoundedRectangle(cornerRadius: 10).stroke(Theme.line))
                                    }
                                }
                                .frame(maxWidth: 320, alignment: role == "user" ? .trailing : .leading)
                                if role != "user" { Spacer() }
                            }
                            .id("m\(i)")
                        }
                        if busy { Text("Tutor denkt …").font(.ui(12)).foregroundStyle(Theme.mute).padding(.leading, 4).id("busy") }
                    }
                    .padding(.horizontal, 12).padding(.vertical, 10)
                }
                .onChange(of: messages.count) { _, _ in
                    if busy { proxy.scrollTo("busy", anchor: .bottom) }
                    else if let last = messages.indices.last { proxy.scrollTo("m\(last)", anchor: .bottom) }
                }
            }

            // Kontext + Quick-Chips
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    PickChip(title: "Alle Fächer", on: app.ui.tutorSub == nil, color: nil) { app.ui.tutorSub = nil; app.ui.tutorUnit = nil }
                    ForEach(app.subjects.sorted { $0.exam_date < $1.exam_date }) { s in
                        PickChip(title: s.short, on: app.ui.tutorSub == s.id, color: Color(hex: s.color)) {
                            app.ui.tutorSub = s.id; app.ui.tutorUnit = nil
                        }
                    }
                }.padding(.horizontal, 12).padding(.bottom, 6)
            }
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(quick, id: \.self) { q in
                        Button(q) { input = q; send() }.btn(small: true)
                    }
                }.padding(.horizontal, 12).padding(.bottom, 6)
            }

            HStack(spacing: 8) {
                TextField("Frage an den Tutor …", text: $input, axis: .vertical)
                    .font(.ui(14.5)).foregroundStyle(Theme.ink)
                    .lineLimit(1...4)
                    .padding(10)
                    .background(Theme.panel)
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(Theme.line))
                    .focused($focused)
                    .onSubmit { send() }
                Button { send() } label: { Image(systemName: "paperplane.fill") }
                    .btn(.primary, small: true)
                    .disabled(busy || input.trimmingCharacters(in: .whitespaces).isEmpty)
            }
            .padding(.horizontal, 12).padding(.bottom, 8)
        }
        .background(Theme.bg)
        .navigationTitle("KI-Tutor")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { app.state["tutor"] = nil; app.mutate(); app.toast("Verlauf gelöscht") } label: {
                    Image(systemName: "trash")
                }.accessibilityLabel("Verlauf löschen")
            }
        }
    }

    private func send() {
        let text = input.trimmingCharacters(in: .whitespaces)
        guard !text.isEmpty, !busy else { return }
        input = ""
        busy = true
        var hist = (app.state["tutor"] as? [[String: Any]]) ?? []
        hist.append(["role": "user", "content": text])
        app.state["tutor"] = Array(hist.suffix(20))
        app.mutate()
        app.bump("tutorAsked", 1)
        let msgs = hist.suffix(8).map { ["role": $0["role"] as? String ?? "user", "content": $0["content"] as? String ?? ""] }
        var body: [String: Any] = ["messages": msgs]
        if let sid = app.ui.tutorSub { body["subject_id"] = sid }
        if let uid = app.ui.tutorUnit { body["unit_id"] = uid }
        Task {
            do {
                let r = try await app.api.aiRaw("chat", body)
                if let err = r["error"] as? String { throw APIError.http(502, err) }
                var h = (app.state["tutor"] as? [[String: Any]]) ?? []
                h.append(["role": "assistant", "content": r["text"] as? String ?? ""])
                app.state["tutor"] = Array(h.suffix(20))
                app.mutate()
            } catch {
                app.toast("KI nicht erreichbar: \(error.localizedDescription)")
            }
            busy = false
        }
    }
}