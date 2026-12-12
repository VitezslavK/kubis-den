// swift-tools-version: 6.0
// Kubis Productive pro iPhone: aplikace (webová aplikace v okně) a widget
// s každodenními aktivitami. Sestavuje a instaluje se přes xtool (bez Xcode projektu).

import PackageDescription

let package = Package(
    name: "KubisProductive",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "KubisProductive", targets: ["KubisProductive"]),
        .library(name: "KubisProductiveWidget", targets: ["KubisProductiveWidget"]),
    ],
    targets: [
        .target(name: "KubisProductive"),
        .target(name: "KubisProductiveWidget"),
    ],
    swiftLanguageModes: [.v5]
)
