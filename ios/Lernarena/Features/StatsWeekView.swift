import SwiftUI

// MARK: - Statistik (Stats.jsx)

struct StatsView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                // KPIs
                let answered = app.sDict("seen").count
                let totalQ = app.subjects.reduce(0) { $0 + $1.units.reduce(0) { $0 + ($1.qs?.count ?? 0) } }
                let acc = totalQ > 0 ? Int(round(Double(answered) / Double(totalQ) * 100)) : 0
                let li = app.lvlInfo()
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 110), spacing: 10)], spacing: 10) {
                    kpi("L\(li.L)", "Level · \(Int(app.sNum("xp"))) XP")
                    kpi("\(Int(app.sNum("streak")))", "Streak-Tage")
                    kpi("\(answered)", "Fragen beantwortet")
                    kpi("\(acc)%", "Fragen-Quote")
                    kpi("\(Int(app.sNum("cardsKnown")))", "Karten gewusst")
                    kpi("\(Int(app.sNum("sessions")))", "Sessions")
                    kpi("\(Int(app.sNum("bossWins")))", "Boss-Siege")
                    kpi("\(app.sDict("read").count)", "Einheiten gelesen")
                    kpi("\(app.sDict("glossaryKnown").count)", "Begriffe gelernt")
                    kpi("\(Int(app.sNum("clozesDone")))", "Lückentexte")
                }

                SectionHeader(title: "Letzte 12 Wochen")
                HeatmapView(days: app.sDict("days"))

                SectionHeader(title: "Prüfungsreife pro Fach")
                ForEach(app.subjects.sorted { $0.exam_date < $1.exam_date }) { s in
                    let rd = app.readiness(s)
                    let sm = app.subjectMastery(s)
                    let d = daysTo(s.exam_date)
                    let srDue = app.srDue(s.id).count
                    let examAvg = app.examAverage(s.id)
                    HStack(spacing: 10) {
                        Circle().fill(Color(hex: s.color)).frame(width: 10, height: 10)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(s.short).font(.ui(14, .semibold))
                            Text("\(d > 0 ? "Klausur in \(d) T." : "heute") · \(srDue) SR fällig" + (examAvg != nil ? " · Ø \(examAvg!)%" : ""))
                                .font(.ui(11)).foregroundStyle(Theme.mute)
                        }
                        Spacer()
                        VStack(alignment: .trailing, spacing: 4) {
                            HStack(spacing: 6) {
                                Circle().fill(rd.lvl == "good" ? Theme.ok : rd.lvl == "mid" ? Theme.warn : Theme.bad).frame(width: 8, height: 8)
                                Text("\(rd.pct)%").font(.mono(14, .bold)).monospacedDigit()
                            }
                            Text("\(sm.stars)/\(sm.total * 3) ★").font(.mono(9.5)).foregroundStyle(Theme.dim)
                        }
                    }
                    .padding(.horizontal, 12).padding(.vertical, 9)
                    .panel()
                }

                SectionHeader(title: "Pensum & Prognose")
                let td = today()
                let doneToday = app.sDict("days")[td] as? [String: Any]
                let planned = app.plan?.days ?? []
                let remaining = planned.filter { $0.date >= td }
                let hoursLeft = remaining.reduce(0) { $0 + ($1.blocks ?? []).reduce(0) { $0 + ($1.h ?? 0) } }
                let daysLeft = remaining.count
                let need = daysLeft > 0 ? hoursLeft / Double(daysLeft) : 0
                let q0 = Int((doneToday?["q"] as? NSNumber)?.doubleValue ?? 0)
                let xp0 = Int((doneToday?["xp"] as? NSNumber)?.doubleValue ?? 0)
                let todayTxt = doneToday != nil ? "\(q0) Fragen · \(xp0) XP" : "noch nichts gemacht"
                VStack(alignment: .leading, spacing: 6) {
                    Text("Heute: \(todayTxt)")
                    Text("Verbleibend bis zur Klausur: \(String(format: "%.1f", hoursLeft).replacingOccurrences(of: ".", with: ",")) h in \(daysLeft) Tagen → Ø \(String(format: "%.1f", need).replacingOccurrences(of: ".", with: ",")) h/Tag nötig.")
                    Text("Empfehlung: pro Tag 1 Einheit lesen + 10–15 Fragen, fällige Wiederholungen zuerst.")
                }
                .font(.ui(12.5)).foregroundStyle(Theme.mute)
                .padding(12).panel()

                let exams = (app.state["exams"] as? [[String: Any]]) ?? []
                if !exams.isEmpty {
                    SectionHeader(title: "Simulationen (\(exams.count))")
                    ForEach(Array(exams.prefix(10).enumerated()), id: \.offset) { _, e in
                        HStack {
                            Text("\(fmtD(e["date"] as? String ?? ""))\(e["gen"] as? Bool == true ? " 🤖" : "") · \(app.byId[e["subject"] as? String ?? ""]?.short ?? "?")")
                                .font(.ui(12.5))
                            Spacer()
                            Text("\(e["pts"] ?? 0)/\(e["total"] ?? 0) P · \(e["pct"] ?? 0)% · Note \(e["note"] ?? "")")
                                .font(.mono(10.5)).foregroundStyle((e["passed"] as? Bool ?? false) ? Theme.ok : Theme.bad)
                        }
                        .padding(9).panel()
                    }
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Statistik")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { app.go(.stats, .week) } label: { Image(systemName: "calendar") }
            }
        }
        .navigationTitle("Statistik")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func kpi(_ v: String, _ label: String) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(v).font(.display(26)).foregroundStyle(Theme.ink)
            Text(label).font(.mono(8.5)).foregroundStyle(Theme.mute).textCase(.uppercase).tracking(0.8).lineLimit(1)
        }
        .padding(10)
        .panel()
    }
}

/// 12-Wochen-Heatmap aus ST.days (Heat.jsx): Mo–So-Raster, heute markiert.
struct HeatmapView: View {
    let days: [String: Any]
    private var weeks: [[Date]] {
        let cal = Calendar.current
        let todayD = cal.startOfDay(for: Date())
        let monday = cal.date(byAdding: .day, value: -(((cal.component(.weekday, from: todayD) + 5) % 7)), to: todayD)!
        let start = cal.date(byAdding: .weekOfYear, value: -11, to: monday)!
        var out: [[Date]] = []
        var w = start
        for _ in 0..<12 {
            out.append((0..<7).map { cal.date(byAdding: .day, value: $0, to: w)! })
            w = cal.date(byAdding: .day, value: 7, to: w)!
        }
        return out
    }

    var body: some View {
        let td = today()
        VStack(spacing: 4) {
            ForEach(0..<7, id: \.self) { row in
                HStack(spacing: 4) {
                    Text(["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][row])
                        .font(.mono(8)).foregroundStyle(Theme.dim).frame(width: 18, alignment: .leading)
                    ForEach(Array(weeks.enumerated()), id: \.offset) { _, week in
                        let d = week[row]
                        let ds = isoLocal(d)
                        let v = days[ds]
                        let xp = (v as? [String: Any])?["xp"] as? NSNumber
                        let lvl = xp == nil ? 0 : (xp!.doubleValue < 20 ? 1 : xp!.doubleValue < 50 ? 2 : xp!.doubleValue < 100 ? 3 : 4)
                        RoundedRectangle(cornerRadius: 2)
                            .fill(cellColor(lvl))
                            .frame(height: 16)
                            .overlay(RoundedRectangle(cornerRadius: 2).stroke(ds == td ? Theme.go : .clear, lineWidth: 1.5))
                            .help("\(ds): \(Int(xp?.doubleValue ?? 0)) XP")
                    }
                }
            }
            HStack {
                Text("weniger").font(.mono(8)).foregroundStyle(Theme.dim)
                ForEach(0..<5, id: \.self) { i in RoundedRectangle(cornerRadius: 2).fill(cellColor(i)).frame(width: 12, height: 10) }
                Text("mehr").font(.mono(8)).foregroundStyle(Theme.dim)
                Spacer()
            }
        }
        .padding(10).panel()
    }

    private func cellColor(_ lvl: Int) -> Color {
        switch lvl {
        case 0: return Theme.track
        case 1: return Theme.go.opacity(0.25)
        case 2: return Theme.go.opacity(0.45)
        case 3: return Theme.go.opacity(0.7)
        default: return Theme.go
        }
    }
}

// MARK: - Wochenplan (Week.jsx)

struct WeekView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                let td = today()
                let all = app.plan?.days ?? []
                let from = all.firstIndex { $0.date >= td }.map { all[$0].date } ?? td
                let weekStart = parseD(from)
                let cal = Calendar.current
                let monday = cal.date(byAdding: .day, value: -((cal.component(.weekday, from: weekStart) + 5) % 7), to: weekStart)!
                ForEach(0..<7, id: \.self) { k in
                    let d = cal.date(byAdding: .day, value: k, to: monday)!
                    let ds = isoLocal(d)
                    let pday = all.first { $0.date == ds }
                    let isToday = ds == td
                    VStack(alignment: .leading, spacing: 6) {
                        HStack {
                            Text(["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][k] + " " + ds.dropFirst(5).replacingOccurrences(of: "-", with: "."))
                                .font(.mono(10, .bold)).textCase(.uppercase).tracking(1)
                                .foregroundStyle(isToday ? Theme.go : Theme.ink)
                            if isToday { Text("heute").pillStyle(Theme.go) }
                            Spacer()
                            Text(pday != nil ? "\(String(format: "%.1f", (pday?.blocks ?? []).reduce(0) { $0 + ($1.h ?? 0) }).replacingOccurrences(of: ".", with: ",")) h · Phase \(pday?.phase ?? "")" : "frei")
                                .font(.mono(9.5)).foregroundStyle(Theme.mute)
                        }
                        if let blocks = pday?.blocks, !blocks.isEmpty {
                            VStack(alignment: .leading, spacing: 0) {
                                ForEach(Array(blocks.enumerated()), id: \.offset) { i, b in
                                    PlanBlockRow(block: b, date: ds, index: i)
                                    if i < blocks.count - 1 { Divider().foregroundStyle(Theme.line) }
                                }
                            }
                            .padding(10).panel()
                        }
                    }
                    .padding(.vertical, 6)
                    .overlay(Divider().foregroundStyle(Theme.line), alignment: .bottom)
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Wochenplan")
        .navigationBarTitleDisplayMode(.inline)
    }
}