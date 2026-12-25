#if canImport(UIKit) && canImport(SwiftUI)
import SwiftUI
import UIKit

/// Plain text editor. Set layout to nil for native input.
@available(iOS 15.0, *)
public struct ThaanaEditor: UIViewRepresentable {
    @Binding var text: String
    let layout: Thaana.Layout?
    public init(text: Binding<String>, layout: Thaana.Layout? = .phonetic) {
        self._text = text
        self.layout = layout
    }
    public func makeCoordinator() -> Coordinator { Coordinator(self) }
    public func makeUIView(context: Context) -> UITextView {
        let view = UITextView()
        view.font = .preferredFont(forTextStyle: .body)
        view.adjustsFontForContentSizeCategory = true
        view.delegate = context.coordinator
        view.autocapitalizationType = .none
        view.autocorrectionType = .no
        view.text = text
        return view
    }
    public func updateUIView(_ view: UITextView, context: Context) {
        context.coordinator.parent = self
        view.textAlignment = layout == nil ? .natural : .right
        if view.markedTextRange == nil && view.text != text { view.text = text }
    }
    public final class Coordinator: NSObject, UITextViewDelegate {
        var parent: ThaanaEditor
        init(_ parent: ThaanaEditor) { self.parent = parent }
        public func textViewDidChange(_ view: UITextView) {
            if view.markedTextRange == nil { parent.text = view.text }
        }
        public func textView(_ view: UITextView, shouldChangeTextIn range: NSRange,
                             replacementText text: String) -> Bool {
            guard let layout = parent.layout, view.markedTextRange == nil,
                  text.utf16.count == 1, range.location != NSNotFound,
                  let r = Range(range, in: view.text) else { return true }
            let replacement = Thaana.keyboardText(text, layout: layout)
            if replacement == text { return true }
            view.text = view.text.replacingCharacters(in: r, with: replacement)
            view.selectedRange = NSRange(location: range.location + replacement.utf16.count, length: 0)
            parent.text = view.text
            return false
        }
    }
}
#endif
