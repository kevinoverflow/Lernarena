import SwiftUI
import UIKit

@main
struct LernarenaApp: App {
    @State private var app = AppState.shared
    @State private var bugCenter = BugCenter()

    init() {
        configureAppearance()
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(app)
                .environment(bugCenter)
                .task { await app.boot() }
        }
    }

    /// Dunkles Editorial-Theme: Serif-Large-Titles, Grotesk-Nav-Titel, dunkle Tab-Bar mit Hairline, dunkle Overlays.
    private func configureAppearance() {
        let nav = UINavigationBarAppearance()
        nav.configureWithDefaultBackground()
        nav.backgroundEffect = UIBlurEffect(style: .systemUltraThinMaterialDark)
        nav.backgroundColor = UIColor(Theme.panel).withAlphaComponent(0.85)
        nav.titleTextAttributes = [.font: UIFont(name: "SpaceGrotesk-SemiBold", size: 17) ?? .systemFont(ofSize: 17, weight: .semibold), .foregroundColor: UIColor(Theme.ink)]
        nav.largeTitleTextAttributes = [.font: UIFont(name: "InstrumentSerif-Regular", size: 38) ?? .systemFont(ofSize: 38), .foregroundColor: UIColor(Theme.ink)]
        nav.shadowColor = UIColor(Theme.line)
        UINavigationBar.appearance().standardAppearance = nav
        UINavigationBar.appearance().scrollEdgeAppearance = nav
        UINavigationBar.appearance().compactAppearance = nav
        UINavigationBar.appearance().tintColor = UIColor(Theme.go)

        let tab = UITabBarAppearance()
        tab.configureWithDefaultBackground()
        tab.backgroundColor = UIColor(Theme.panel)
        tab.shadowColor = UIColor(Theme.line)
        tab.stackedLayoutAppearance.selected.iconColor = UIColor(Theme.go)
        tab.stackedLayoutAppearance.selected.titleTextAttributes = [.foregroundColor: UIColor(Theme.go), .font: UIFont(name: "SpaceGrotesk-Medium", size: 10) ?? .systemFont(ofSize: 10)]
        tab.stackedLayoutAppearance.normal.iconColor = UIColor(Theme.mute)
        tab.stackedLayoutAppearance.normal.titleTextAttributes = [.foregroundColor: UIColor(Theme.mute), .font: UIFont(name: "SpaceGrotesk-Medium", size: 10) ?? .systemFont(ofSize: 10)]
        UITabBar.appearance().standardAppearance = tab
        UITabBar.appearance().scrollEdgeAppearance = tab
        UITabBar.appearance().tintColor = UIColor(Theme.go)

        UIScrollView.appearance().backgroundColor = UIColor(Theme.bg)
        UITextView.appearance().backgroundColor = UIColor(Theme.panel2)
        // App immer dunkel rendern (auch wenn das System hell ist)
        UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.forEach {
            $0.overrideUserInterfaceStyle = .dark
        }
    }
}