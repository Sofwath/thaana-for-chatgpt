// swift-tools-version: 5.9
import PackageDescription
let package = Package(
    name: "ThaanaKit",
    platforms: [.iOS(.v15)],
    products: [.library(name: "ThaanaKit", targets: ["ThaanaKit"])],
    targets: [.target(name: "ThaanaKit", path: ".", exclude: ["main.swift","README.md","Check.java","Thaana.java","android"], sources: ["Thaana.swift","ThaanaEditor.swift"])]
)
