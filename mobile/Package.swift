// swift-tools-version: 5.9
import PackageDescription
let package = Package(
    name: "ThaanaKit",
    products: [.library(name: "ThaanaKit", targets: ["ThaanaKit"])],
    targets: [.target(name: "ThaanaKit", path: ".", exclude: ["main.swift","README.md","Check.java","Thaana.java"], sources: ["Thaana.swift"])]
)
