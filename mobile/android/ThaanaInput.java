package mv.thaana;

import android.text.InputFilter;
import android.text.InputType;
import android.text.Spanned;
import android.text.method.PasswordTransformationMethod;
import android.view.inputmethod.BaseInputConnection;
import android.widget.EditText;
import java.util.ArrayList;
import java.util.Arrays;

/** Install on a plain, non-sensitive EditText on the main thread. */
public final class ThaanaInput implements InputFilter, AutoCloseable {
    private final EditText field;
    private Thaana.Layout layout;
    private boolean closed;

    public ThaanaInput(EditText field, Thaana.Layout layout) {
        this.field = field;
        this.layout = layout;
        if (!plain()) throw new IllegalArgumentException("Use a plain text field");
        ArrayList<InputFilter> filters = new ArrayList<>(Arrays.asList(field.getFilters()));
        for (InputFilter old : filters) {
            if (old instanceof ThaanaInput) throw new IllegalStateException("Already installed");
        }
        filters.add(this);
        field.setFilters(filters.toArray(new InputFilter[0]));
    }
    private boolean plain() {
        int type = field.getInputType();
        return (type & InputType.TYPE_MASK_CLASS) == InputType.TYPE_CLASS_TEXT &&
            (type & InputType.TYPE_MASK_VARIATION) == InputType.TYPE_TEXT_VARIATION_NORMAL &&
            !(field.getTransformationMethod() instanceof PasswordTransformationMethod);
    }
    public void setLayout(Thaana.Layout next) { layout = next; }
    @Override public CharSequence filter(CharSequence src,int start,int end,
                                         Spanned dst,int from,int to) {
        if (closed || layout == null || !plain() || end-start != 1 ||
            BaseInputConnection.getComposingSpanStart(field.getText()) >= 0) return null;
        if (src instanceof Spanned) {
            Spanned input = (Spanned)src;
            for (Object span : input.getSpans(start,end,Object.class))
                if ((input.getSpanFlags(span) & Spanned.SPAN_COMPOSING) != 0) return null;
        }
        String raw = src.subSequence(start,end).toString();
        String mapped = Thaana.keyboardText(raw,layout);
        return raw.equals(mapped) ? null : mapped;
    }
    @Override public void close() {
        if (closed) return;
        closed = true;
        ArrayList<InputFilter> filters = new ArrayList<>(Arrays.asList(field.getFilters()));
        filters.remove(this);
        field.setFilters(filters.toArray(new InputFilter[0]));
    }
}
