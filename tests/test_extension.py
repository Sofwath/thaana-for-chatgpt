#!/usr/bin/env python3
"""Integration tests using a real unpacked extension and an isolated fixture.

Requires Python 3.10+, playwright, and Chromium. No ChatGPT account is used.
Run: python3 tests/test_extension.py
Set CHROMIUM_PATH if your executable is not /usr/bin/chromium.
"""

from __future__ import annotations

import json
import sys
import os
from pathlib import Path
import re
import shutil
import tempfile
import unittest

from playwright.sync_api import sync_playwright, expect


ROOT = Path(__file__).resolve().parents[1]
FIXTURE = (Path(__file__).parent / "chatgpt-fixture.html").read_text(encoding="utf-8")
THAANA = re.compile(r"[\u0780-\u07bf]")
DEFAULTS = {
    "enabled": True,
    "keyboardEnabled": True,
    "suggestionsEnabled": True,
    "addReplyInstruction": False,
    "translateUI": True,
    "styleMessages": True,
    "showToolbar": True,
    "showEnglishHints": True,
    "fontScale": 1.08,
    "dictionaryOverrides": {},
}


class ExtensionIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        required = ["manifest.json", "background.js", "keyboard.js", "reply-language.js", "content.js", "content.css", "settings.js", "data.js", "popup.html", "options.html"]
        missing = [name for name in required if not (ROOT / name).is_file()]
        if missing:
            raise RuntimeError("Extension is not ready. Missing: " + ", ".join(missing))
        cls.profile = tempfile.TemporaryDirectory(prefix="thaana-extension-test-")
        cls.pw = sync_playwright().start()
        managed_browser = Path(cls.pw.chromium.executable_path)
        executable = os.environ.get("CHROMIUM_PATH") or (str(managed_browser) if managed_browser.is_file() else shutil.which("chromium") or "/usr/bin/chromium")
        cls.context = cls.pw.chromium.launch_persistent_context(
            cls.profile.name,
            executable_path=executable,
            headless=True,
            ignore_default_args=["--disable-extensions"],
            args=["--no-sandbox", f"--disable-extensions-except={ROOT}", f"--load-extension={ROOT}"],
            viewport={"width": 1365, "height": 1000},
            accept_downloads=True,
        )
        workers = cls.context.service_workers
        cls.worker = workers[0] if workers else cls.context.wait_for_event("serviceworker", timeout=15000)
        cls.extension_id = cls.worker.url.split("/")[2]
        cls.network = []

        def route_handler(route):
            url = route.request.url
            if url.startswith("https://chatgpt.com/") and route.request.resource_type == "document":
                route.fulfill(status=200, content_type="text/html", body=FIXTURE)
            elif url.startswith("chrome-extension://"):
                route.continue_()
            else:
                if url.startswith(("https://", "http://")):
                    cls.network.append(url)
                route.abort()

        cls.context.route("**/*", route_handler)

    @classmethod
    def tearDownClass(cls):
        if hasattr(cls, "context"):
            cls.context.close()
        if hasattr(cls, "pw"):
            cls.pw.stop()
        if hasattr(cls, "profile"):
            cls.profile.cleanup()

    def setUp(self):
        for page in self.context.pages:
            page.close()
        self.network.clear()
        self.worker.evaluate("async settings => { await chrome.storage.local.clear(); await chrome.storage.local.set({thaanaSettings: settings}); }", DEFAULTS)
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.goto("https://chatgpt.com/", wait_until="domcontentloaded")
        expect(self.page.locator("#settings-button span")).to_have_text(THAANA, timeout=10000)

    def update_settings(self, **updates):
        self.worker.evaluate("async updates => { const current = (await chrome.storage.local.get('thaanaSettings')).thaanaSettings || {}; await chrome.storage.local.set({thaanaSettings: {...current, ...updates}}); }", updates)

    def message(self, payload):
        return self.worker.evaluate("async message => { const tabs = await chrome.tabs.query({url: 'https://chatgpt.com/*'}); if (!tabs.length) throw new Error('Fixture tab missing'); return await chrome.tabs.sendMessage(tabs[0].id, message); }", payload)

    def saved_settings(self):
        return self.worker.evaluate("async () => (await chrome.storage.local.get('thaanaSettings')).thaanaSettings")

    def open_extension_page(self, filename, *, background=False):
        url = f"chrome-extension://{self.extension_id}/{filename}"
        if background:
            self.page.bring_to_front()
            with self.context.expect_page() as event:
                self.worker.evaluate("url => chrome.tabs.create({url, active: false})", url)
            page = event.value
            page.wait_for_load_state("domcontentloaded")
        else:
            page = self.context.new_page()
            page.goto(url)
        return page

    def open_options(self):
        page = self.open_extension_page("options.html")
        expect(page.locator("#glossary-count")).to_contain_text(re.compile("ލަފްޒުތައް|interface labels"))
        return page

    def test_01_translation_preserves_messages_code_and_chat_titles(self):
        expect(self.page.locator("#new-chat")).to_have_text(THAANA)
        expect(self.page.locator("#settings-button svg")).to_have_count(1)
        self.assertEqual(self.page.locator("#user-message").inner_text(), "Settings\n\nExplain the labels New chat, Copy and Share.")
        self.assertEqual(self.page.locator("#english-answer").inner_text(), "Settings")
        self.assertEqual(self.page.locator("#history-title").inner_text(), "Settings")
        self.assertEqual(self.page.locator("#other-history-title").inner_text(), "New chat")
        self.assertIn('const label = "New chat";', self.page.locator("#code-block").inner_text())
        self.assertEqual(self.page.locator("#inline-code").inner_text(), 'const value = "Settings";')
        self.assertEqual(self.page.locator("#answer-link").inner_text(), "https://example.com/")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)
        self.assertEqual(self.errors, [])

    def test_02_dynamic_ui_and_streaming_content(self):
        self.page.evaluate("""() => {
            const dialog = document.createElement('div');
            dialog.setAttribute('role', 'dialog');
            dialog.innerHTML = '<h2>Settings</h2><button id="dynamic-save">Save</button><button id="dynamic-cancel">Cancel</button>';
            document.querySelector('#test-fixture-dialog-container').append(dialog);
            for (let i = 0; i < 30; i++) document.querySelector('#streaming-answer').textContent = 'Settings, New chat, Copy — streamed token ' + i;
        }""")
        expect(self.page.locator("#dynamic-save")).to_have_text(THAANA)
        expect(self.page.locator("#dynamic-cancel")).to_have_text(THAANA)
        self.assertEqual(self.page.locator("#streaming-answer").inner_text(), "Settings, New chat, Copy — streamed token 29")
        for _ in range(3):
            self.page.locator("#settings-button span").evaluate("node => node.textContent = 'Settings'")
            expect(self.page.locator("#settings-button span")).to_have_text(THAANA)
        self.page.wait_for_timeout(250)
        previous = self.page.evaluate("fixture.mutations")
        self.page.wait_for_timeout(250)
        self.assertEqual(self.page.evaluate("fixture.mutations"), previous, "Observer continues mutating an idle page")

    def test_03_disabling_restores_originals_and_respects_host_updates(self):
        self.page.locator("#copy-button").evaluate("node => node.textContent = 'Host changed this label'")
        self.update_settings(enabled=False)
        expect(self.page.locator("#settings-button span")).to_have_text("Settings")
        expect(self.page.locator("#settings-button")).to_have_attribute("aria-label", "Settings")
        expect(self.page.locator("#new-chat")).to_have_text("New chat")
        self.assertEqual(self.page.locator("#copy-button").inner_text(), "Host changed this label")
        self.assertEqual(self.page.locator("#history-title").inner_text(), "Settings")
        self.update_settings(enabled=True)
        expect(self.page.locator("#settings-button span")).to_have_text(THAANA)
        status = self.message({"type": "THAANA_GET_STATUS"})
        self.assertTrue(status.get("ok"))
        self.assertTrue(status.get("enabled"))

    def test_04_explicit_insertion_preserves_draft_and_never_submits(self):
        draft = "My existing draft.\nKeep this exact sentence."
        composer = self.page.locator("#prompt-textarea")
        composer.fill(draft)
        # Chromium renders adjacent paragraphs with two line breaks.
        original = composer.inner_text()
        self.assertEqual(original.splitlines()[0], draft.splitlines()[0])
        self.assertEqual(original.splitlines()[-1], draft.splitlines()[-1])
        result = self.message({"type": "THAANA_INSERT_TEXT", "text": "ދިވެހިން ޖަވާބު ދޭށެވެ."})
        self.assertTrue(result.get("ok"), result)
        value = self.page.locator("#prompt-textarea").inner_text()
        self.assertTrue(value.startswith(original), value)
        self.assertEqual(value[len(original):].strip(), "ދިވެހިން ޖަވާބު ދޭށެވެ.")
        self.assertIn("ދިވެހިން", value)
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)
        self.assertGreater(self.page.evaluate("fixture.inputs"), 0)

    def test_05_legacy_textarea_insertion(self):
        self.page.evaluate("""() => {
            const old = document.querySelector('#prompt-textarea');
            const replacement = document.createElement('textarea');
            replacement.id = 'prompt-textarea'; replacement.value = 'Existing textarea draft';
            old.replaceWith(replacement);
        }""")
        result = self.message({"type": "THAANA_INSERT_TEXT", "text": "Append this instruction."})
        self.assertTrue(result.get("ok"), result)
        value = self.page.locator("#prompt-textarea").input_value()
        self.assertTrue(value.startswith("Existing textarea draft"), value)
        self.assertIn("Append this instruction.", value)
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_06_direction_is_scoped_and_code_stays_ltr(self):
        self.page.wait_for_function("getComputedStyle(document.querySelector('#dhivehi-answer')).direction === 'rtl'", timeout=5000)
        self.assertEqual(self.page.locator("html").evaluate("node => getComputedStyle(node).direction"), "ltr")
        self.assertEqual(self.page.locator("#english-answer").evaluate("node => getComputedStyle(node).direction"), "ltr")
        self.assertEqual(self.page.locator("#code-block").evaluate("node => getComputedStyle(node).direction"), "ltr")
        self.assertEqual(self.page.locator("#inline-code").evaluate("node => getComputedStyle(node).direction"), "ltr")
        self.update_settings(enabled=False)
        self.page.wait_for_function("getComputedStyle(document.querySelector('#dhivehi-answer')).direction === 'ltr'", timeout=5000)

    def test_07_local_wording_override_and_literal_text_safety(self):
        custom = "ތަޖުރިބާ"
        self.update_settings(dictionaryOverrides={"Settings": custom})
        expect(self.page.locator("#settings-button span")).to_have_text(custom)
        self.assertEqual(self.page.locator("#english-answer").inner_text(), "Settings")
        self.update_settings(dictionaryOverrides={"Settings": '<img src=x onerror="window.injected=true">ތަޖުރިބާ'})
        expect(self.page.locator("#settings-button span")).to_have_text(
            '<img src=x onerror="window.injected=true">ތަޖުރިބާ'
        )
        self.assertEqual(self.page.locator("#settings-button img").count(), 0)
        self.assertFalse(self.page.evaluate("Boolean(window.injected)"))
        self.update_settings(dictionaryOverrides={})
        expect(self.page.locator("#settings-button span")).to_have_text(THAANA)
        self.assertNotEqual(self.page.locator("#settings-button span").inner_text(), custom)

    def test_08_graceful_missing_composer(self):
        self.page.locator("#composer").evaluate("node => node.remove()")
        result = self.message({"type": "THAANA_INSERT_TEXT", "text": "Keep this as a draft."})
        self.assertFalse(result.get("ok"), result)
        status = self.message({"type": "THAANA_GET_STATUS"})
        self.assertFalse(status.get("composerFound"), status)
        self.assertEqual(self.page.locator("#english-answer").inner_text(), "Settings")

    def test_09_popup_and_options_render_without_runtime_errors(self):
        for filename in ("popup.html", "options.html"):
            page = self.context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(f"chrome-extension://{self.extension_id}/{filename}")
            expect(page.locator(".brand-name")).to_have_text("ތާނަ")
            expect(page.locator("html")).to_have_attribute("dir", "rtl")
            self.assertGreater(page.locator("button, input, textarea, select").count(), 0, filename)
            self.assertEqual(errors, [], filename)
            page.close()

    def test_10_minimal_permissions_and_no_external_requests(self):
        manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["manifest_version"], 3)
        self.assertLessEqual(set(manifest.get("permissions", [])), {"storage", "scripting", "activeTab", "sidePanel", "contextMenus"})
        expected_hosts = {"https://chatgpt.com/*", "https://chat.openai.com/*"}
        self.assertLessEqual(set(manifest.get("host_permissions", [])), expected_hosts)
        for registration in manifest["content_scripts"]:
            self.assertLessEqual(set(registration["matches"]), expected_hosts)
            self.assertNotEqual(registration.get("world"), "MAIN")
        self.assertFalse(self.network, self.network)

    def test_11_preferences_persist_after_options_reload(self):
        options = self.open_options()
        options.locator("#translateUI").uncheck()
        expect(self.page.locator("#settings-button span")).to_have_text("Settings")
        options.locator("#showEnglishHints").uncheck()
        options.locator("#fontScale").evaluate("node => { node.value = '1.25'; node.dispatchEvent(new Event('input', {bubbles: true})); node.dispatchEvent(new Event('change', {bubbles: true})); }")
        options.wait_for_function("async () => (await chrome.storage.local.get('thaanaSettings')).thaanaSettings.fontScale === 1.25")
        options.reload()
        expect(options.locator("#translateUI")).not_to_be_checked()
        expect(options.locator("#showEnglishHints")).not_to_be_checked()
        expect(options.locator("#fontScale-value")).to_have_text("125%")
        fresh_chat = self.context.new_page()
        fresh_chat.goto("https://chatgpt.com/c/new-fixture", wait_until="domcontentloaded")
        expect(fresh_chat.locator("#thaana-tools-root")).to_be_attached()
        expect(fresh_chat.locator("#settings-button span")).to_have_text("Settings")
        options.locator("#translateUI").check()
        expect(self.page.locator("#settings-button span")).to_have_text(THAANA)
        expect(fresh_chat.locator("#settings-button span")).to_have_text(THAANA)

    def test_12_glossary_edits_save_restore_and_preserve_unrelated_edits(self):
        options = self.open_options()
        options.locator("#glossary-search").fill("Settings")
        field = options.get_by_role("textbox", name="Dhivehi translation for Settings", exact=True)
        field.fill("ތަޖުރިބާ")
        options.locator("#glossary-search").focus()
        expect(self.page.locator("#settings-button span")).to_have_text("ތަޖުރިބާ")
        options.reload()
        field = options.get_by_role("textbox", name="Dhivehi translation for Settings", exact=True)
        expect(field).to_have_value("ތަޖުރިބާ")
        copy = options.get_by_role("textbox", name="Dhivehi translation for Copy", exact=True)
        copy.fill("ކޮޕީ ތަޖުރިބާ")
        options.locator("#glossary-search").focus()
        options.wait_for_function("async () => Boolean((await chrome.storage.local.get('thaanaSettings')).thaanaSettings.dictionaryOverrides.Copy)")
        field.fill("")
        options.locator("#glossary-search").focus()
        options.wait_for_function("async () => !Object.hasOwn((await chrome.storage.local.get('thaanaSettings')).thaanaSettings.dictionaryOverrides, 'Settings')")
        self.assertEqual(self.saved_settings()["dictionaryOverrides"]["Copy"], "ކޮޕީ ތަޖުރިބާ")
        options.locator("#reset-glossary").click()
        options.wait_for_function("async () => Object.keys((await chrome.storage.local.get('thaanaSettings')).thaanaSettings.dictionaryOverrides).length === 0")

    def test_13_rapid_glossary_edits_do_not_overwrite_each_other(self):
        options = self.open_options()
        options.evaluate("""() => {
            const first = document.querySelector('input[aria-label="Dhivehi translation for Settings"]');
            const second = document.querySelector('input[aria-label="Dhivehi translation for Copy"]');
            first.value = 'ތަޖުރިބާ'; second.value = 'ކޮޕީ ތަޖުރިބާ';
            first.dispatchEvent(new Event('change', {bubbles: true}));
            second.dispatchEvent(new Event('change', {bubbles: true}));
        }""")
        options.wait_for_function("async () => { const saved = (await chrome.storage.local.get('thaanaSettings')).thaanaSettings.dictionaryOverrides; return saved.Settings === 'ތަޖުރިބާ' && saved.Copy === 'ކޮޕީ ތަޖުރިބާ'; }", timeout=5000)

    def test_14_preferences_export_and_import_round_trip(self):
        self.update_settings(fontScale=1.2, showEnglishHints=False, dictionaryOverrides={"Settings": "ތަޖުރިބާ"})
        options = self.open_options()
        with options.expect_download() as event:
            options.locator("#export-settings").click()
        download = event.value
        self.assertEqual(download.suggested_filename, "Thaana_Preferences.json")
        contents = Path(download.path()).read_bytes()
        exported = json.loads(contents)
        self.assertEqual(exported["format"], "thaana-for-chatgpt")
        self.assertEqual(exported["version"], 1)
        self.assertEqual(exported["settings"]["dictionaryOverrides"]["Settings"], "ތަޖުރިބާ")
        self.assertNotIn("Explain the labels", contents.decode())
        self.update_settings(fontScale=1.08, showEnglishHints=True, dictionaryOverrides={})
        options.locator("#import-file").set_input_files({"name": "Thaana_Preferences.json", "mimeType": "application/json", "buffer": contents})
        expect(options.locator("#feedback")).to_have_text("Imported your preferences.")
        expect(options.locator("#fontScale-value")).to_have_text("120%")
        expect(options.locator("#showEnglishHints")).not_to_be_checked()
        expect(self.page.locator("#settings-button span")).to_have_text("ތަޖުރިބާ")
        self.assertEqual(self.saved_settings(), exported["settings"])

    def test_15_invalid_imports_leave_existing_preferences_intact(self):
        self.update_settings(fontScale=1.2, dictionaryOverrides={"Settings": "ތަޖުރިބާ"})
        options = self.open_options()
        original = self.saved_settings()
        for contents in [b'{bad json', b'null', b'{"format":"unknown","version":1,"settings":{}}', b'x' * 250001]:
            options.locator("#feedback").evaluate("node => { node.textContent = ''; node.hidden = true; }")
            options.locator("#import-file").set_input_files({"name": "invalid.json", "mimeType": "application/json", "buffer": contents})
            expect(options.locator("#feedback")).to_be_visible()
            expect(options.locator("#feedback")).to_have_attribute("data-error", "true")
            self.assertEqual(self.saved_settings(), original)

    def test_16_import_normalizes_bounds_and_drops_unrecognized_data(self):
        options = self.open_options()
        payload = {"format": "thaana-for-chatgpt", "version": 1, "settings": {"enabled": False, "fontScale": 99, "conversation": "must not be stored", "dictionaryOverrides": {"Settings": "ތަޖުރިބާ", "Copy": 5}}}
        options.locator("#import-file").set_input_files({"name": "bounds.json", "mimeType": "application/json", "buffer": json.dumps(payload).encode()})
        expect(options.locator("#feedback")).to_have_text("Imported your preferences.")
        expect(options.locator("#enabled")).not_to_be_checked()
        expect(options.locator("#fontScale-value")).to_have_text("130%")
        expect(self.page.locator("#settings-button span")).to_have_text("Settings")
        saved = self.saved_settings()
        self.assertNotIn("conversation", saved)
        self.assertNotIn("Copy", saved["dictionaryOverrides"])

    def test_17_popup_language_controls_append_drafts_without_sending(self):
        self.page.locator("#prompt-textarea").fill("Original draft stays.")
        popup = self.open_extension_page("popup.html", background=True)
        expect(popup.locator("#connection-status")).to_have_attribute("data-connected","true")
        popup.locator("#add-instruction").click()
        expect(popup.locator("#feedback")).to_contain_text("Added to your ChatGPT draft")
        first = self.page.locator("#prompt-textarea").inner_text()
        self.assertTrue(first.startswith("Original draft stays."))
        self.assertIn("ދިވެހިން", first)
        popup.locator("#translate-reply").click()
        expect(self.page.locator("#prompt-textarea")).to_contain_text("Translate your last reply")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_18_open_tools_preserves_english_mode(self):
        self.update_settings(enabled=False, showToolbar=False)
        expect(self.page.locator("#settings-button span")).to_have_text("Settings")
        popup = self.open_extension_page("popup.html", background=True)
        expect(popup.locator("#status-text")).to_contain_text("English")
        popup.locator("#open-tools").click()
        expect(self.page.locator("#thaana-tools-root .panel")).to_be_visible()
        self.assertFalse(self.saved_settings()["enabled"])
        self.assertTrue(self.saved_settings()["showToolbar"])
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_19_panel_prompts_keyboard_navigation_and_bundled_font(self):
        loaded = self.page.evaluate("async () => (await document.fonts.load('18px \"Thaana Local\"', 'ދިވެހި')).map(font => ({family: font.family, status: font.status}))")
        self.assertTrue(loaded, "No bundled Thaana font face was resolved")
        self.assertTrue(all(font["status"] == "loaded" for font in loaded), loaded)
        result = self.message({"type": "THAANA_TOGGLE_PANEL"})
        self.assertTrue(result.get("ok"), result)
        panel = self.page.locator("#thaana-tools-root .panel")
        expect(panel).to_be_visible()
        tabs = panel.get_by_role("tab")
        tabs.nth(0).focus()
        tabs.nth(0).press("ArrowRight")
        expect(tabs.nth(1)).to_have_attribute("aria-selected", "true")
        tabs.nth(1).press("End")
        expect(tabs.nth(2)).to_have_attribute("aria-selected", "true")
        tabs.nth(2).press("Home")
        expect(tabs.nth(0)).to_have_attribute("aria-selected", "true")
        draft = "Unchanged draft before prompt."
        self.page.locator("#prompt-textarea").fill(draft)
        panel.locator(".prompt").first.click()
        expect(panel.locator(".notice")).to_contain_text("ސުވާލަށް އިތުރުކޮށްފި")
        contents = self.page.locator("#prompt-textarea").inner_text()
        self.assertTrue(contents.startswith(draft), contents)
        self.assertRegex(contents, THAANA)
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)
        panel.locator(".close").focus()
        panel.locator(".close").press("Escape")
        expect(panel).to_be_hidden()
        expect(self.page.locator("#thaana-tools-root .launcher")).to_be_focused()

    def test_20_phonetic_typing_in_native_composer_does_not_send(self):
        composer = self.page.locator("#prompt-textarea")
        for typed, expected in [("divehi", "ދިވެހި"), ("waharenq", "އަހަރެން")]:
            composer.fill("")
            composer.press_sequentially(typed)
            expect(composer).to_have_text(expected)
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)
        self.assertEqual(self.errors, [])

    def test_21_keyboard_replaces_selection_and_preserves_surrounding_markup(self):
        composer = self.page.locator("#prompt-textarea")
        composer.evaluate("""node => {
            node.innerHTML = '<p><strong>before </strong>middle<em> after</em></p>';
            node.focus();
            const text = node.querySelector('p').childNodes[1];
            const range = document.createRange();
            range.setStart(text, 0); range.setEnd(text, text.length);
            const selection = window.getSelection();
            selection.removeAllRanges(); selection.addRange(range);
        }""")
        self.page.keyboard.type("di")
        expect(composer).to_have_text("before ދި after")
        expect(composer.locator("strong")).to_have_text("before ")
        expect(composer.locator("em")).to_have_text(" after")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_22_keyboard_toggle_and_english_mode_restore_english_input(self):
        self.message({"type": "THAANA_TOGGLE_PANEL"})
        panel = self.page.locator("#thaana-tools-root .panel")
        panel.get_by_role("tab").nth(1).click()
        toggle = panel.locator(".keyboard-toggle")
        expect(toggle).to_be_visible()
        expect(toggle).to_have_attribute("aria-pressed", "true")
        toggle.click()
        expect(toggle).to_have_attribute("aria-pressed", "false")
        composer = self.page.locator("#prompt-textarea")
        composer.fill("")
        composer.press_sequentially("divehi")
        expect(composer).to_have_text("divehi")
        self.assertFalse(self.saved_settings()["keyboardEnabled"])
        self.update_settings(keyboardEnabled=True)
        expect(toggle).to_have_attribute("aria-pressed", "true")
        composer.fill("")
        composer.press_sequentially("divehi")
        expect(composer).to_have_text("ދިވެހި")
        self.update_settings(enabled=False)
        expect(self.page.locator("#settings-button span")).to_have_text("Settings")
        composer.fill("")
        composer.press_sequentially("divehi")
        expect(composer).to_have_text("divehi")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_23_keyboard_scope_write_box_and_preferences_remain_in_sync(self):
        self.page.evaluate("""() => {
            const search = document.createElement('input');
            search.id = 'unrelated-search'; search.type = 'search';
            document.body.append(search);
        }""")
        search = self.page.locator("#unrelated-search")
        search.press_sequentially("divehi")
        expect(search).to_have_value("divehi")
        self.message({"type": "THAANA_TOGGLE_PANEL"})
        panel = self.page.locator("#thaana-tools-root .panel")
        panel.get_by_role("tab").nth(1).click()
        scratch = panel.locator(".scratch")
        scratch.press_sequentially("waharenq")
        expect(scratch).to_have_value("އަހަރެން")
        options = self.open_options()
        expect(options.locator("#keyboardEnabled")).to_be_checked()
        options.locator("#keyboardEnabled").uncheck()
        options.wait_for_function("async () => (await chrome.storage.local.get('thaanaSettings')).thaanaSettings.keyboardEnabled === false")
        popup = self.open_extension_page("popup.html", background=True)
        expect(popup.locator("#keyboardEnabled")).not_to_be_checked()
        popup.locator("#keyboardEnabled").check()
        expect(options.locator("#keyboardEnabled")).to_be_checked()
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_24_native_thaana_and_repeated_keys_are_not_double_converted(self):
        composer = self.page.locator("#prompt-textarea")
        composer.fill("")
        composer.focus()
        # Native Unicode insertion deliberately has no Latin keydown sequence.
        self.page.keyboard.insert_text("ދިވެހި ")
        self.page.keyboard.down("h")
        self.page.keyboard.down("h")
        self.page.keyboard.up("h")
        expect(composer).to_have_text("ދިވެހި ހހ")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)
        self.assertEqual(self.errors, [])


    def test_25_studio_preview_and_docx(self):
        page = self.open_extension_page("studio.html")
        page.set_viewport_size({"width": 340, "height": 800})
        page.locator("#convert").click()
        page.locator("#source").fill("dhivehi raajje")
        expect(page.locator("#output")).to_have_value("ދިވެހި ރާއްޖެ")
        self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        with page.expect_download() as event:
            page.locator("#docx").click()
        import zipfile
        with zipfile.ZipFile(event.value.path()) as archive:
            self.assertIsNone(archive.testzip())
            self.assertIn("ދިވެހި", archive.read("word/document.xml").decode())

    def test_26_mixed_input_preview_does_not_change_source(self):
        self.message({"type": "THAANA_TOGGLE_PANEL"})
        panel = self.page.locator("#thaana-tools-root .panel")
        panel.get_by_role("tab").nth(1).click()
        panel.locator(".mixed-toggle").click()
        source = "mi report khulaasaa koh dhey"
        panel.locator(".scratch").press_sequentially(source)
        expect(panel.locator(".mixed-preview")).to_have_text("މި report ޚުލާސާ ކޮށް ދޭ")
        expect(panel.locator(".scratch")).to_have_value(source)
        panel.locator(".scratch").fill("dhoni akee kobaa?")
        expect(panel.locator(".mixed-preview")).to_have_text("ދޯނިއަކީ ކޮބާ؟")
        expect(panel.locator(".scratch")).to_have_value("dhoni akee kobaa?")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_27_review_and_undo_vowel_fix(self):
        page = self.open_extension_page("studio.html")
        page.locator("#source").fill("ދިވހި")
        page.locator("#findings button").last.click()
        expect(page.locator("#source")).to_have_value("ދިވެހި")
        page.locator("#undo").click()
        expect(page.locator("#source")).to_have_value("ދިވހި")

    def test_28_personal_vocabulary_persists_and_can_be_removed(self):
        page = self.open_extension_page("studio.html")
        page.locator("#convert").click()
        page.locator("#vocab").click()
        page.locator("#latin").fill("island")
        page.locator("#spelling").fill("ރަށް")
        page.locator("#saveWord").click()
        expect(page.locator("#matches div:not(:has(small)) button")).to_have_count(1)
        page.reload()
        page.locator("#convert").click()
        page.locator("#source").fill("island")
        expect(page.locator("#output")).to_have_value("ރަށް")
        if not page.locator("#search").is_visible():
            page.locator("#vocab").click()
        page.locator("#matches div:not(:has(small)) button").click()
        expect(page.locator("#output")).to_have_value("island")

    def test_29_latin_click_and_next_word(self):
        self.update_settings(keyboardEnabled=False)
        box = self.page.locator("#prompt-textarea")
        row = self.page.locator("#thaana-inline")
        box.press_sequentially("dhi")
        row.get_by_role("button", name="ދިވެހި", exact=True).click(timeout=4000)
        expect(box).to_have_text("ދިވެހި")
        box.press("Space")
        expect(row.get_by_role("button", name="ރާއްޖެ", exact=True)).to_be_visible()
        box.press("Alt+1")
        expect(box).to_have_text("ދިވެހި ރާއްޖެ")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_30_spelling_fix_is_opt_in(self):
        box = self.page.locator("#prompt-textarea")
        box.focus()
        self.page.keyboard.insert_text("ދިވހި")
        fix = self.page.locator("#thaana-inline").get_by_role("button", name="ދިވެހި", exact=True)
        expect(fix).to_be_visible()
        expect(box).to_have_text("ދިވހި")
        fix.click()
        expect(box).to_have_text("ދިވެހި")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_31_phonetic_escape_and_disable(self):
        box = self.page.locator("#prompt-textarea")
        row = self.page.locator("#thaana-inline")
        box.press_sequentially("di")
        expect(row).to_be_visible()
        box.press("Escape")
        expect(row).to_have_count(0)
        expect(box).to_have_text("ދި")
        box.press("v")
        expect(row).to_be_visible()
        self.update_settings(suggestionsEnabled=False)
        expect(row).to_have_count(0)
        box.press_sequentially("ehi")
        expect(box).to_have_text("ދިވެހި")

    def test_32_textarea_caret_preserves_suffix(self):
        box = self.page.locator("#prompt-textarea")
        box.evaluate("""node => {
            const field = document.createElement('textarea');
            field.id = node.id;
            node.replaceWith(field);
            field.value = "before dhi after";
            field.focus();
            field.setSelectionRange(10,10);
        }""")
        expect(self.page.locator("#thaana-inline")).to_be_visible()
        box.press("Alt+1")
        expect(box).to_have_value("before ދިވެހި after")

    def test_33_suppress_selection_composition_and_links(self):
        box = self.page.locator("#prompt-textarea")
        row = self.page.locator("#thaana-inline")
        box.fill("dhi")
        expect(row).to_be_visible()
        box.dispatch_event("compositionstart")
        expect(row).to_have_count(0)
        box.dispatch_event("compositionend")
        expect(row).to_be_visible()
        box.press("Shift+ArrowLeft")
        expect(row).to_have_count(0)
        box.fill("https://example.org/dhi")
        self.page.wait_for_timeout(150)
        expect(row).to_have_count(0)
        expect(box).to_have_text("https://example.org/dhi")

    def test_34_reply_preference_survives_acceptance(self):
        self.update_settings(keyboardEnabled=False, addReplyInstruction=True)
        self.page.reload()
        expect(self.page.locator("#settings-button span")).to_have_text(THAANA)
        box = self.page.locator("#prompt-textarea")
        box.press_sequentially("dhi")
        expect(self.page.locator("#thaana-inline")).to_be_visible()
        box.press("Alt+1")
        expect(box).to_have_text("ދިވެހިން ތާނައަކުރުން ޖަވާބުދޭ. ދިވެހި")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_35_personal_word_and_keep_latin_update_in_place(self):
        box = self.page.locator("#prompt-textarea")
        row = self.page.locator("#thaana-inline")
        box.fill("dhi")
        expect(row).to_be_visible()
        self.worker.evaluate("() => chrome.storage.local.set({thaanaPersonalWords:{dhi:'ދީ'}})")
        expect(row.locator("button").first).to_have_text("ދީ")
        self.worker.evaluate("() => chrome.storage.local.set({thaanaPersonalWords:{dhi:''}})")
        expect(row).to_have_count(0)
        expect(box).to_have_text("dhi")

    def test_36_sentence_prediction(self):
        box = self.page.locator("#prompt-textarea")
        box.focus()
        self.page.keyboard.insert_text("ދިވެހި ރާއްޖޭގެ")
        box.press("Space")
        row = self.page.locator("#thaana-inline")
        expect(row.locator("button").first).to_have_text("ގައުމީ")
        row.locator("button").first.click()
        expect(box).to_have_text("ދިވެހި ރާއްޖޭގެ ގައުމީ")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_37_formal_undo_and_semantic_prompt(self):
        page = self.open_extension_page("studio.html")
        box = page.locator("#source")
        box.fill("އަހަރެން")
        page.locator("#formalCheck").check()
        page.locator("#findings button").last.click()
        expect(box).to_have_value("އަޅުގަނޑު")
        page.locator("#undo").click()
        expect(box).to_have_value("އަހަރެން")
        box.fill("އިއްޔެ ދާނަން")
        expect(page.locator("#findings button")).to_have_count(1)
        page.locator("#assist").click()
        page.locator("#task").select_option("meaning")
        expect(page.locator("#output")).to_have_value(re.compile("މާނަ.*އިއްޔެ ދާނަން", re.S))
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_38_review_corpus_spelling(self):
        page = self.open_extension_page("studio.html")
        page.locator("#convert").click()
        page.locator("#vocab").click()
        page.locator("#search").fill("ފަރުފަޅުތަކުގެ")
        page.locator("#matches div button").first.click()
        expect(page.locator("#spelling")).to_have_value(re.compile("ފަރުފަޅުތަކުގެ"))
        expect(page.locator("#latin")).to_have_value(re.compile("[a-z]+"))
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_39_inline_tense_warning_preserves_text(self):
        box = self.page.locator("#prompt-textarea")
        box.focus()
        self.page.keyboard.insert_text("އިއްޔެ ދާނަން")
        note = self.page.locator("#thaana-inline [role=status]")
        expect(note).to_have_text("ޒަމާން ބަލާ")
        box.press("Escape")
        expect(note).to_have_count(0)
        expect(box).to_have_text("އިއްޔެ ދާނަން")
        self.assertEqual(self.page.evaluate("fixture.submits"), 0)

    def test_40_stable_prediction_bounds_during_typing(self):
        self.page.set_viewport_size({"width": 1255, "height": 788})
        self.page.add_style_tag(content="""
          #composer {position:fixed;inset:300px auto auto 280px;width:660px;margin:0}
          #prompt-textarea {height:70px}
        """)
        box = self.page.locator("#prompt-textarea")
        bar = self.page.locator("#thaana-inline")
        form = self.page.locator('#composer').bounding_box()
        for key in "diveh":
            box.press(key)
            self.page.wait_for_timeout(110)
            expect(bar).to_be_visible()
            rect = bar.bounding_box()
            self.assertAlmostEqual(rect["width"],form["width"],delta=1)
            self.assertLess(rect["height"],80)
            self.assertAlmostEqual(rect["y"]+rect["height"],form["y"]-8,delta=1)
            self.assertAlmostEqual(rect["x"]+rect["width"],940,delta=1)
        expect(box).to_have_text("ދިވެހ")

    def test_41_bar_follows_layout_without_typing(self):
        self.page.set_viewport_size({"width": 1255, "height": 788})
        self.page.add_style_tag(content="""
          #composer{position:fixed;bottom:20px;left:240px;width:680px;margin:0}
        """)
        box = self.page.locator("#prompt-textarea")
        box.press_sequentially("di")
        bar = self.page.locator("#thaana-inline")
        expect(bar).to_be_visible()
        self.page.wait_for_function("""() => Math.abs(document.querySelector('#thaana-inline').getBoundingClientRect().bottom
          - document.querySelector('#composer').getBoundingClientRect().top + 8)<2""", timeout=3000)
        self.page.locator('#composer').evaluate("el=>el.style.bottom='390px'")
        self.page.wait_for_function("""() => Math.abs(document.querySelector('#thaana-inline').getBoundingClientRect().bottom
          - document.querySelector('#composer').getBoundingClientRect().top + 8)<2""", timeout=3000)
        bar.locator("button").first.click()
        expect(box).to_have_text("ދިވެހި")

    def test_42_narrow_viewport_respects_composer(self):
        self.page.set_viewport_size({"width":390,"height":690})
        self.page.add_style_tag(content="""
          #composer{position:fixed;bottom:12px;left:16px;width:350px;margin:0;z-index:5}
        """)
        box = self.page.locator("#prompt-textarea")
        box.focus()
        self.page.keyboard.insert_text("ދިވެހި ރާއްޖޭގެ ")
        bar = self.page.locator("#thaana-inline")
        expect(bar).to_be_visible()
        rect = bar.bounding_box()
        self.assertGreaterEqual(rect["x"],15)
        self.assertLessEqual(rect["x"]+rect["width"],367)
        self.assertLess(rect["y"]+rect["height"],box.bounding_box()["y"])
        box.press("Alt+1")
        expect(box).to_have_text("ދިވެހި ރާއްޖޭގެ ގައުމީ")

    def test_43_demo_mode_from_page_and_popup(self):
        self.page.evaluate("""() => {
          const el=document.createElement('button');
          el.dataset.testid='profile-example';
          el.textContent='Demo initials';
          document.body.append(el);
        }""")
        profile = self.page.locator('[data-testid="profile-example"]')
        self.page.locator('#thaana-tools-root .launcher').click()
        switch = self.page.locator('#thaana-tools-root .demo-switch')
        expect(switch).to_have_text("Demo OFF")
        switch.click()
        expect(profile).to_be_hidden()
        expect(switch).to_have_text("Demo ON")
        self.assertTrue(self.message({"type":"THAANA_GET_STATUS"})["demo"])
        self.message({"type":"THAANA_DEMO","enabled":False})
        expect(switch).to_have_text("Demo OFF")
        expect(profile).to_be_visible()

    def test_44_plain_form_hint_and_english_restore(self):
        self.page.locator("#composer").evaluate("""f=>{
          f.removeAttribute('data-type');
          const hint=document.createElement('span');
          hint.id='overlay-sample';
          hint.textContent='Ask ChatGPT';
          f.append(hint);
        }""")
        hint=self.page.locator("#overlay-sample")
        expect(hint).to_have_text("ސުވާލެއް އަހާ")
        self.update_settings(enabled=False)
        expect(hint).to_have_text("Ask ChatGPT")

    def test_45_plain_draft_after_upgrade(self):
        self.worker.evaluate("() => chrome.storage.local.set({thaanaSettings:{enabled:true,replyLanguageEnabled:true}})")
        self.page.reload()
        expect(self.page.locator("#settings-button span")).to_have_text(THAANA)
        box = self.page.locator('#prompt-textarea')
        box.focus()
        for char in "masqhuniwakI kobA?":
            box.press("Shift+Slash" if char=="?" else "Space" if char==" " else "Shift+"+char.lower() if char.isupper() else char)
        expect(box).to_have_text("މަސްހުނިއަކީ ކޮބާ؟")
        self.assertEqual(self.page.evaluate("fixture.submits"),0)

    def test_46_recording_suppresses_opt_in_and_masks_profile(self):
        self.update_settings(addReplyInstruction=True)
        self.page.locator('#thaana-tools-root .launcher').click()
        expect(self.page.locator('.version')).to_have_text("v1.0.0")
        self.page.locator('.demo-switch').click()
        self.page.locator('.close').click()
        self.page.evaluate("""() => {
          for(const key of ['profile-button','suggestion-card','user-menu']){
            const b=document.createElement('button');
            b.dataset.testid=key;
            b.textContent='Private sample';
            document.querySelector('main').append(b);
          }
        }""")
        for key in ['profile-button','suggestion-card','user-menu']:
            expect(self.page.locator(f'[data-testid="{key}"]')).to_have_css('opacity','0')
        box=self.page.locator('#prompt-textarea')
        box.focus()
        for char in "dOniwakI kobA?":
            box.press("Shift+Slash" if char=="?" else "Space" if char==" " else "Shift+"+char.lower() if char.isupper() else char)
        expect(box).to_have_text("ދޯނިއަކީ ކޮބާ؟")
        self.assertFalse(self.message({"type":"THAANA_GET_STATUS"})["instructionActive"])
        self.assertTrue(self.saved_settings()['addReplyInstruction'])

    def test_47_geometry_under_page_css_and_typing(self):
        self.page.set_viewport_size({"width":1255,"height":788})
        self.page.add_style_tag(content="""
            body{transform:translateY(45px)}
            #composer{position:fixed;left:227px;top:480px;width:775px;margin:0}
            #thaana-inline{right:20px!important;bottom:100px!important;width:100%!important}
        """)
        box=self.page.locator('#prompt-textarea')
        row=self.page.locator('#thaana-inline')
        for partial in ['ދ','ދި','ދިވ','ދިވެހި ރާއްޖޭގެ ','އިއްޔެ ދާނަން','ދިވހި']:
            box.fill('')
            self.page.keyboard.insert_text(partial)
            self.page.wait_for_timeout(125)
            expect(row).to_be_visible()
            r=row.bounding_box()
            anchor=self.page.locator('#composer').bounding_box()
            self.assertAlmostEqual(r['x'],anchor['x'],delta=1)
            self.assertAlmostEqual(r['width'],anchor['width'],delta=1)
            self.assertAlmostEqual(r['y']+r['height']+8,anchor['y'],delta=1)
            self.assertEqual(r['height'],50)
        row.locator('button').first.click()
        expect(box).to_have_text('ދިވެހި')

    def test_48_demo_hides_live_personal_predictions(self):
        box = self.page.locator("#prompt-textarea")
        first = self.page.locator("#thaana-inline button").first
        self.worker.evaluate("() => chrome.storage.local.set({thaanaPersonalWords:{dhi:'ދީ'}})")
        box.fill("dhi")
        expect(first).to_have_text("ދީ")
        self.message({"type":"THAANA_DEMO","enabled":True})
        expect(first).to_have_text("ދިވެހި")
        self.worker.evaluate("() => chrome.storage.local.set({thaanaPersonalWords:{dhi:'މި'}})")
        self.page.wait_for_timeout(160)
        expect(first).to_have_text("ދިވެހި")
        self.message({"type":"THAANA_DEMO","enabled":False})
        expect(first).to_have_text("މި")
        expect(box).to_have_text("dhi")

    def test_49_demo_refreshes_existing_mixed_preview(self):
        self.worker.evaluate("() => chrome.storage.local.set({thaanaPersonalWords:{mi:'ދީ'}})")
        self.message({"type":"THAANA_TOGGLE_PANEL"})
        panel = self.page.locator("#thaana-tools-root .panel")
        panel.get_by_role("tab").nth(1).click()
        panel.locator(".mixed-toggle").click()
        panel.locator(".scratch").fill("mi report")
        preview = panel.locator(".mixed-preview")
        expect(preview).to_have_text("ދީ report")
        panel.locator(".demo-switch").click()
        expect(preview).to_have_text("މި report")
        panel.locator(".demo-switch").click()
        expect(preview).to_have_text("ދީ report")
        expect(panel.locator(".scratch")).to_have_value("mi report")

    def test_50_escape_during_pending_prediction(self):
        box = self.page.locator("#prompt-textarea")
        row = self.page.locator("#thaana-inline")
        box.fill("ދި")
        expect(row).to_be_visible()
        box.evaluate("""el => {
            document.execCommand('insertText', false, 'ވ');
            el.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
        }""")
        self.page.wait_for_timeout(160)
        expect(row).to_have_count(0)
        expect(box).to_have_text("ދިވ")
        self.page.keyboard.insert_text("ެ")
        expect(row).to_be_visible()

    def media_page(self):
        page=self.open_extension_page('studio.html')
        page.set_viewport_size({"width":340,"height":820})
        page.locator('#lang').click()
        page.locator('#mediaTitle').click()
        return page

    def test_51_srt_to_vtt_and_transcript(self):
        page=self.media_page()
        page.locator('#mediaFile').set_input_files({"name":"demo.srt","mimeType":"text/plain",
            "buffer":"1\n00:00:01,020 --> 00:00:03,000\nA: ދިވެހި".encode()})
        page.locator('#mediaRun').click()
        expect(page.locator('#captions')).to_have_value(re.compile('ދިވެހި'))
        with page.expect_download() as event:
            page.locator('#vtt').click()
        self.assertEqual(event.value.path().read_text(),"WEBVTT\n\n00:00:01.020 --> 00:00:03.000\nA: ދިވެހި\n")
        page.locator('#transcript').click()
        expect(page.locator('#source')).to_have_value("A: ދިވެހި")
        self.assertFalse(self.network)

    def test_52_invalid_cues_and_draft_consent(self):
        page=self.media_page()
        page.locator('#source').fill('Original')
        page.locator('#captions').fill('00:04.000 --> 00:01.000\nBad')
        page.locator('#srt').click()
        expect(page.locator('#mediaStatus')).to_contain_text('Check cue')
        page.locator('#captions').fill('00:01.000 --> 00:04.000\nHello')
        page.once('dialog',lambda dialog:dialog.dismiss())
        page.locator('#transcript').click()
        expect(page.locator('#source')).to_have_value('Original')
        self.assertFalse(self.network)

    def test_53_companion_off_by_default(self):
        page=self.media_page()
        for option in ['ocr','speakers','transcribe','video','slides','voice','captions']:
            page.locator('#mediaTask').select_option(option)
            self.assertTrue(page.evaluate('document.documentElement.scrollWidth <= innerWidth'),option)
        page.locator('#mediaTask').select_option('ocr')
        page.locator('#mediaFile').set_input_files({"name":"a.png","mimeType":"image/png","buffer":b"file"})
        page.locator('#mediaRun').click()
        expect(page.locator('#mediaStatus')).to_contain_text('session key')
        self.assertFalse(self.network)

    def test_54_companion_adapter_explicit_run_and_no_persistence(self):
        page=self.media_page()
        page.evaluate("""() => {
          window.calls=[];
          chrome.permissions.request=async args=>args.origins[0]==='http://127.0.0.1/*';
          window.fetch=async (url,options)=>{
            window.calls.push([url,options.method,options.body.name,options.redirect]);
            return Response.json({segments:[{start:123,end:2000,text:'A: ދިވެހި'}]});
          };
        }""")
        page.locator('#mediaTask').select_option('speakers')
        page.locator('#sessionKey').fill('test-session')
        page.locator('#mediaFile').set_input_files({"name":"clip.wav","mimeType":"audio/wav","buffer":b"fixture"})
        self.assertEqual(page.evaluate('calls'),[])
        page.locator('#mediaRun').click()
        expect(page.locator('#captions')).to_have_value(re.compile('A: ދިވެހި'))
        self.assertEqual(page.evaluate('calls'),[['http://127.0.0.1:48721/v1/speakers','POST','clip.wav','error']])
        self.assertNotIn('test-session',page.evaluate('async()=>JSON.stringify(await chrome.storage.local.get(null))'))
        self.assertEqual(self.page.evaluate("fixture.submits"),0)

    def test_55_thaana_poster_offline(self):
        from PIL import Image
        import io
        page=self.media_page()
        page.locator('#mediaTask').select_option('poster')
        page.locator('#source').fill('ދިވެހި ރާއްޖެ\nBeach cleanup • Friday')
        b=io.BytesIO()
        Image.new('RGB',(320,200),(28,93,101)).save(b,format='PNG')
        page.locator('#mediaFile').set_input_files({"name":"cover.png","mimeType":"image/png","buffer":b.getvalue()})
        page.locator('#mediaRun').click()
        expect(page.locator('#posterPreview')).to_be_visible()
        with page.expect_download() as event:
            page.locator('#png').click()
        with Image.open(event.value.path()) as im:
            self.assertEqual(im.size,(1080,1350))
            self.assertEqual(im.format,'PNG')
            self.assertGreater(im.crop((50,1000,1030,1300)).convert('L').getextrema()[1],245)
        self.assertFalse(self.network)

    def test_56_scan_missing_model_preserves_draft(self):
        page=self.media_page()
        page.evaluate("""()=>{
          chrome.permissions.request=async()=>true;
          window.fetch=async()=>new Response('',{status:424});
        }""")
        page.locator('#source').fill('My draft')
        page.locator('#mediaTask').select_option('pdf')
        page.locator('#mediaFile').set_input_files({"name":"scan.pdf","mimeType":"application/pdf","buffer":b'%PDF'})
        page.locator('#sessionKey').fill('temporary')
        page.locator('#mediaRun').click()
        expect(page.locator('#mediaStatus')).to_contain_text('vision model')
        expect(page.locator('#source')).to_have_value('My draft')
        self.assertEqual(self.page.evaluate('fixture.submits'),0)

    def test_57_long_document_download_does_not_truncate(self):
        page=self.media_page()
        page.evaluate("""()=>{
          chrome.permissions.request=async()=>true;
          window.fetch=async()=>Response.json({text:'ދިވެހި'.repeat(3000)});
        }""")
        page.locator('#source').fill('Original')
        page.locator('#mediaTask').select_option('pdf')
        page.locator('#mediaFile').set_input_files({"name":"scan.pdf","mimeType":"application/pdf","buffer":b'%PDF'})
        page.locator('#sessionKey').fill('temporary')
        with page.expect_download() as event:
            page.locator('#mediaRun').click()
        self.assertEqual(event.value.path().read_text(),'ދިވެހި'*3000)
        expect(page.locator('#source')).to_have_value('Original')

    def test_58_only_local_dhivehi_voices_are_listed(self):
        page=self.media_page()
        page.evaluate("""()=>{window.speechSynthesis.getVoices=()=>[
            {lang:'en-US',name:'English',localService:true,voiceURI:'1'},
            {lang:'dv-MV',name:'Online',localService:false,voiceURI:'2'},
            {lang:'dv',name:'Dhivehi',localService:true,voiceURI:'3'}
        ];}""")
        page.locator('#mediaTask').select_option('voice')
        expect(page.locator('#voiceChoice option')).to_have_count(1)
        expect(page.locator('#voiceChoice option')).to_have_text('Dhivehi')
        self.assertFalse(self.network)

    def test_59_chrome_print_and_companion_roundtrip(self):
        # Print the actual Studio page, pass its bytes to the real companion
        # endpoint, then check the draft using an isolated transport fixture.
        sys.path.insert(0,str(ROOT))
        from companion import server
        from companion.test_pdf import SAMPLES
        from fastapi.testclient import TestClient
        import secrets
        from unittest.mock import patch
        page=self.media_page()
        page.locator('#mediaTask').select_option('pdf')
        page.locator('#sessionKey').fill('fixture')
        page.evaluate("""()=>{
            chrome.permissions.request=async()=>true;
            window.fetch=async()=>Response.json(window.fixtureResponse);
        }""")
        key=secrets.token_urlsafe(32)
        with patch.object(server,'members',{'test':{'key':key,'allow':['pdf']}}):
            client=TestClient(server.app)
            for text in (*SAMPLES,'ދިވެހި Test 42','ހެލޯ 123\nދިވެހި'):
                with self.subTest(text=text):
                    page.emulate_media(media='print')
                    page.evaluate("""async t=>{
                      document.querySelector('#paper').textContent=t;
                      await document.fonts.load('13pt Thaana',t);
                    }""",text)
                    data=page.pdf()
                    page.emulate_media(media='screen')
                    response=client.post('/v1/pdf',content=data,headers={'Authorization':'Bearer '+key})
                    self.assertEqual(response.status_code,200,response.text)
                    self.assertEqual(response.json()['text'].replace('\r\n','\n'),text)
                    page.evaluate('r=>{window.fixtureResponse=r}',response.json())
                    page.locator('#source').fill('')
                    page.locator('#mediaFile').set_input_files({'name':'studio.pdf','mimeType':'application/pdf','buffer':data})
                    page.locator('#mediaRun').click()
                    expect(page.locator('#source')).to_have_value(text)
        self.assertFalse(self.network)

    def test_60_damaged_text_from_older_companion_cannot_replace_draft(self):
        page=self.media_page()
        page.evaluate("""()=>{
          chrome.permissions.request=async()=>true;
          window.fetch=async()=>Response.json({text:'ހިވ\\nެ\\nދި'});
          window.confirm=()=>true;
        }""")
        page.locator('#source').fill('Keep this')
        page.locator('#mediaTask').select_option('pdf')
        page.locator('#mediaFile').set_input_files({'name':'old.pdf','mimeType':'application/pdf','buffer':b'%PDF'})
        page.locator('#sessionKey').fill('fixture')
        page.locator('#mediaRun').click()
        expect(page.locator('#mediaStatus')).to_contain_text('Unreliable text')
        expect(page.locator('#source')).to_have_value('Keep this')

    def test_61_tool_status_distinguishes_setup_from_success(self):
        page=self.media_page()
        page.evaluate("""()=>{
          chrome.permissions.request=async()=>true;
          window.fetch=async()=>Response.json({tools:{pdf:true,slides:true,video:true,ocr:false},
            states:{pdf:'succeeded',slides:'available',video:'configured',ocr:'off'},
            completed:{pdf:1,slides:0,video:0,ocr:0}});
        }""")
        page.locator('#mediaTask').select_option('pdf')
        page.locator('#sessionKey').fill('fixture')
        page.locator('#probe').click()
        for label in ['Ran successfully','Available · untested','Configured · check setup','Not configured']:
            expect(page.locator('#mediaStatus')).to_contain_text(label)

    def test_62_real_device_voice_probe(self):
        page=self.media_page()
        page.locator('#mediaTask').select_option('voice')
        page.wait_for_timeout(1500)
        available=page.locator('#voiceChoice').input_value()
        print('NATIVE_DHIVEHI_VOICE',bool(available),flush=True)
        page.locator('#testVoice').click()
        if available:
            expect(page.locator('#mediaStatus')).to_contain_text('Playback finished',timeout=30000)
        else:
            expect(page.locator('#mediaStatus')).to_contain_text('No audio played')
        self.assertFalse(self.network)

    def test_63_test_voice_and_draft_playback(self):
        page=self.media_page()
        page.evaluate("""()=>{
          const api=window.speechSynthesis;
          window.spoken=[];
          window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
          api.getVoices=()=>[{lang:'dv-MV',localService:true,voiceURI:'test',name:'Local'}];
          api.speak=u=>{spoken.push(u);u.onstart();};
          api.cancel=()=>spoken.at(-1)?.onerror();
        }""")
        page.locator('#source').fill('ދިވެހި')
        page.locator('#mediaTask').select_option('voice')
        page.locator('#testVoice').click()
        self.assertEqual(page.evaluate('spoken[0].text'),'ވެދުން ސަލާމް. ދޯނިއަކީ ކޮބާ؟')
        expect(page.locator('#mediaStatus')).to_contain_text('Playing')
        page.locator('#mediaRun').click()
        self.assertEqual(page.evaluate('spoken[1].text'),'ދިވެހި')
        page.evaluate('spoken[0].onend()')
        expect(page.locator('#mediaStatus')).to_contain_text('Playing')
        page.locator('#mediaCancel').click()
        expect(page.locator('#mediaStatus')).to_have_text('Stopped.')
        page.locator('#mediaRun').click()
        page.evaluate('spoken.at(-1).onerror()')
        expect(page.locator('#mediaStatus')).to_contain_text('failed')
        expect(page.locator('#source')).to_have_value('ދިވެހި')
        self.assertFalse(self.network)

    def test_64_companion_voice(self):
        page=self.media_page()
        page.evaluate("""()=>{
          chrome.permissions.request=async()=>true;
          window.calls=[];
          window.fetch=async(url,options)=>{calls.push([url,options.body]);return new Response('',{status:503});};
        }""")
        page.locator('#source').fill('ދިވެހި')
        page.locator('#mediaTask').select_option('tts')
        page.locator('#testVoice').click()
        expect(page.locator('#mediaStatus')).to_contain_text('session key')
        self.assertEqual(page.evaluate('calls.length'),0)
        page.locator('#sessionKey').fill('fixture')
        page.locator('#testVoice').click()
        expect(page.locator('#mediaStatus')).to_contain_text('--voice')
        page.locator('#mediaRun').click()
        expect(page.locator('#mediaStatus')).to_contain_text('--voice')
        self.assertEqual(page.evaluate('calls'),[['http://127.0.0.1:48721/v1/tts',t] for t in
            ['ވެދުން ސަލާމް. ދޯނިއަކީ ކޮބާ؟','ދިވެހި']])
        expect(page.locator('#source')).to_have_value('ދިވެހި')

    def test_65_voice_buttons_and_language_switch(self):
        b=self.page.locator('button.thaana-voice-read')
        expect(b).to_have_count(1)
        self.page.evaluate("""()=>{
          const section=document.createElement('div');
          section.setAttribute('data-message-author-role','assistant');
          section.textContent='ދިވެހި';
          document.querySelector('main').append(section);
        }""")
        expect(b).to_have_count(2)
        self.update_settings(enabled=False)
        expect(b).to_have_count(0)
        self.update_settings(enabled=True)
        expect(b).to_have_count(2)
        self.assertFalse(self.network)

    def test_69_speaker_alternate_turn(self):
        self.page.evaluate("""()=>{
          const turn=document.createElement('section');
          turn.dataset.turn='assistant';
          turn.innerHTML='<div class="markdown">ދިވެހި</div>';
          document.querySelector('main').append(turn);
        }""")
        b=self.page.locator('section[data-turn=assistant] + .thaana-voice-read')
        expect(b).to_be_visible()
        expect(self.page.locator('#thaana-tools-root .voice-latest')).to_be_visible()
        b.evaluate('b=>b.remove()')
        expect(b).to_be_visible()
        self.update_settings(enabled=False)
        expect(b).to_have_count(0)
        expect(self.page.locator('#thaana-tools-root .voice-latest')).to_be_hidden()

    def test_66_offline_reader_controls(self):
        page=self.context.new_page()
        # Exercise real browser WAV decoding with silent buffers in place of model output.
        page.goto(f'chrome-extension://{self.extension_id}/studio.html')
        page.locator('#lang').click()
        page.locator('#reader summary').click()
        expect(page.locator('#voiceStatus')).not_to_be_empty()
        page.evaluate("""()=>{
          const play=HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play=function(){window.player=this;return play.call(this);};
          Worker.prototype.postMessage=function(m){
            const data=m.action==='install'?{ready:true}:m.action==='remove'?{removed:true}:{pcm:new Int16Array(32000)};
            setTimeout(()=>this.dispatchEvent(new MessageEvent('message',{data})),10);
          };
        }""")
        page.locator('#voiceInstall').click()
        expect(page.locator('#voiceRead')).to_be_visible()
        sample='ދިވެހި. 24/12/2026'
        page.locator('#source').fill(sample)
        page.locator('#voiceRead').click()
        expect(page.locator('#voiceSave')).to_be_enabled()
        page.locator('#voiceSpeed').select_option(label='2×')
        self.assertEqual(page.evaluate('player.playbackRate'),2)
        page.locator('#voicePause').click()
        expect(page.locator('#voicePause')).to_have_text('Resume')
        page.locator('#voicePause').click()
        expect(page.locator('#voicePause')).to_have_text('Pause')
        expect(page.locator('#voiceStatus')).to_contain_text('Finished',timeout=12000)
        with page.expect_download() as result:
            page.locator('#voiceSave').click()
        self.assertEqual(result.value.suggested_filename,'Thaana.wav')
        self.assertEqual(result.value.path().stat().st_size,128044)
        page.locator('#voicePause').click()
        page.locator('#voiceStop').click()
        expect(page.locator('#voiceSave')).to_be_disabled()
        expect(page.locator('#source')).to_have_value(sample)
        page.locator('#voiceRemove').click()
        expect(page.locator('#voiceInstall')).to_be_visible()
        self.assertFalse(self.network)

    def test_67_voice_handoff_preserves_draft(self):
        page=self.open_extension_page('studio.html',background=True)
        page.locator('#source').fill('ދިވެހި')
        self.page.bring_to_front()
        self.worker.evaluate("""()=>{
          globalThis.originalOpen=chrome.sidePanel.open;
          chrome.sidePanel.open=async()=>{};
        }""")
        try:
            self.page.locator('button.thaana-voice-read').click()
            expect(page.locator('#reader')).to_have_attribute('open','')
            expect(page.locator('#source')).to_have_value('ދިވެހި')
            expect(page.locator('#voiceInstall')).to_be_visible()
            self.assertFalse(self.network)
        finally:
            self.worker.evaluate('()=>{chrome.sidePanel.open=originalOpen;}')

    def test_68_native_read_aloud_companion(self):
        page=self.media_page()
        page.evaluate("""()=>{
          chrome.permissions.request=async()=>true;
          window.requests=[];
          window.fetch=async(url,opts)=>{
            requests.push([url,opts.body,opts.headers.Authorization]);
            return new Response(ThaanaSpeech.wav([new Int16Array(8000)]));
          };
        }""")
        page.locator('#mediaTask').select_option('tts')
        page.locator('#sessionKey').fill('fixture-session')
        page.locator('#testVoice').click()
        expect(page.locator('#mediaStatus')).to_contain_text('Companion connected')
        page.close()
        page=self.open_extension_page('studio.html',background=True)
        page.evaluate("""()=>{
          window.requests=[];
          window.fetch=async(url,opts)=>{
            requests.push([url,opts.body,opts.headers.Authorization]);
            return new Response(ThaanaSpeech.wav([new Int16Array(8000)]));
          };
        }""")
        self.worker.evaluate("""()=>{
          globalThis.originalOpen=chrome.sidePanel.open;
          chrome.sidePanel.open=async()=>{};
        }""")
        try:
            self.page.bring_to_front()
            self.page.evaluate("""()=>{
              window.nativeCalls=0;
              for(const [id,text] of [['old','ދިވެހި'],['new','ދޯނި'],['english','Hello']]){
                const turn=document.createElement('article');
                turn.id=id;
                turn.innerHTML='<div data-message-author-role="assistant"><p class="markdown">'+text+'</p></div><button class="play" aria-label="Read aloud">Read aloud</button><button class="more" aria-haspopup="menu">More options</button>';
                turn.querySelector('.play').onclick=()=>nativeCalls++;
                document.querySelector('main').append(turn);
              }
              const menu=document.createElement('div');
              menu.setAttribute('role','menu');
              menu.style.cssText='position:fixed;left:48%;top:40px;z-index:99999';
              menu.innerHTML='<button id="read-item" role="menuitem">އަޑުން ކިޔާދޭ</button>';
              menu.firstChild.onclick=()=>nativeCalls++;
              document.body.append(menu);
            }""")
            self.page.locator('#old .play').click()
            expect(page.locator('#voicePreview')).to_have_text('ދިވެހި')
            expect(page.locator('#voiceSave')).to_be_enabled()
            self.page.locator('#new .more').click()
            self.page.locator('#read-item').click()
            expect(page.locator('#voicePreview')).to_have_text('ދޯނި')
            expect(page.locator('#voiceSave')).to_be_enabled()
            self.assertEqual(page.evaluate('requests'),[['http://127.0.0.1:48721/v1/tts',text,'Bearer fixture-session'] for text in ['ދިވެހި','ދޯނި']])
            self.assertEqual(self.page.evaluate('nativeCalls'),0)
            self.page.locator('#english .play').click()
            self.assertEqual(self.page.evaluate('nativeCalls'),1)
            self.assertNotIn('fixture-session',self.page.content())
            self.assertNotIn('fixture-session',str(self.worker.evaluate('chrome.storage.local.get(null)')))
            page.locator('#voiceForget').click()
            expect(page.locator('#voiceLinked')).to_be_hidden()
            self.page.bring_to_front()
            self.page.wait_for_timeout(250)
            self.page.locator('#old .play').click()
            self.assertEqual(self.page.evaluate('nativeCalls'),2)
        finally:
            self.worker.evaluate('()=>{chrome.sidePanel.open=originalOpen;return chrome.storage.session.clear();}')

    def test_70_dictation_cancel_pending_permission(self):
        p = self.open_extension_page('studio.html')
        p.click('#dictation summary')
        p.fill('#source','ދިވެހި')
        p.evaluate("""() => {
          window.released=false;
          navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>{
            window.grant=()=>resolve({getTracks:()=>[{stop(){window.released=true}}]});
          });
        }""")
        p.click('#dictRecord')
        p.click('#dictCancel')
        p.evaluate('grant()')
        self.assertTrue(p.evaluate('window.released'))
        expect(p.locator('#source')).to_have_value('ދިވެހި')
        p.close()

    def test_71_dictation_cancel_live_and_invalid_audio(self):
        p = self.open_extension_page('studio.html')
        p.click('#dictation summary')
        p.evaluate("""() => {
          const context = new AudioContext();
          window.track=context.createMediaStreamDestination().stream.getAudioTracks()[0];
          navigator.mediaDevices.getUserMedia=async()=>new MediaStream([track]);
        }""")
        p.click('#dictRecord')
        expect(p.locator('#dictRecord')).to_have_attribute('aria-pressed','true')
        p.click('#dictation summary')
        expect(p.locator('#dictRecord')).to_have_attribute('aria-pressed','false')
        self.assertEqual(p.evaluate('track.readyState'),'ended')
        p.click('#dictation summary')
        p.set_input_files('#dictFile',{'name':'invalid.wav','mimeType':'audio/wav','buffer':b'bad'})
        expect(p.locator('#dictStatus')).to_contain_text('0.5')
        expect(p.locator('#dictRecord')).to_be_visible()
        p.close()

    def test_72_dictation_denied(self):
        p = self.open_extension_page('studio.html')
        p.click('#lang')
        p.click('#dictation summary')
        p.evaluate("()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new Error('denied')}}")
        p.click('#dictRecord')
        expect(p.locator('#dictStatus')).to_contain_text('Microphone unavailable')
        expect(p.locator('#dictPick')).to_be_visible()
        p.close()

    def test_73_typing_mode_default_and_sync(self):
        popup=self.open_extension_page('popup.html')
        expect(popup.locator('#typingMode')).to_have_value('standard')
        popup.select_option('#typingMode','smart')
        options=self.open_options()
        expect(options.locator('#typingMode')).to_have_value('smart')
        options.select_option('#typingMode','fast')
        expect(popup.locator('#typingMode')).to_have_value('fast')
        self.update_settings(suggestionsEnabled=False)
        expect(popup.locator('#typingMode')).to_be_disabled()

    def test_74_smart_fili_tab_and_undo(self):
        self.update_settings(typingMode='smart')
        box=self.page.locator('#prompt-textarea')
        box.press_sequentially('divhi')
        expect(box).to_have_text('ދިވހި')
        expect(self.page.locator('#thaana-inline [data-fili=smart]')).to_contain_text('ދިވެހި')
        # The offer is announced with its key before Tab can change the text.
        expect(self.page.locator('#thaana-inline [role=toolbar][lang=dv]')).to_be_visible()
        expect(self.page.locator('#thaana-inline [aria-live=polite]')).to_have_text('ދިވެހި · Tab')
        box.press('Tab')
        expect(box).to_have_text('ދިވެހި')
        box.press('ControlOrMeta+z')
        expect(box).to_have_text('ދިވހި')
        self.assertEqual(self.page.evaluate('fixture.submits'),0)

    def test_75_fast_context(self):
        self.update_settings(typingMode='fast')
        box=self.page.locator('#prompt-textarea')
        for right,word in [('އަހަރު','ވަނަ'),('ޖެހޭނީ','ވާން')]:
            box.fill('ވނ '+right)
            box.evaluate("el=>getSelection().collapse(document.createTreeWalker(el,NodeFilter.SHOW_TEXT).nextNode(),2)")
            b=self.page.locator('#thaana-inline [data-fili=fast]')
            expect(b).to_contain_text(word)
            b.click()
            expect(box).to_have_text(word+' '+right)

    def test_76_fili_opt_out_and_escape(self):
        box=self.page.locator('#prompt-textarea')
        first=self.page.locator('#thaana-inline [data-fili]')
        self.update_settings(typingMode='fast')
        box.fill('ރއޖ')
        expect(first).to_contain_text('ރާއްޖެ')
        box.press('Escape')
        self.page.wait_for_timeout(150)
        expect(first).to_have_count(0)
        expect(box).to_have_text('ރއޖ')
        self.update_settings(typingMode='smart')
        self.page.wait_for_timeout(180)
        expect(first).to_have_count(0)
        self.update_settings(typingMode='fast')
        expect(first).to_be_visible()
        self.update_settings(enabled=False)
        expect(first).to_have_count(0)
        expect(box).to_have_text('ރއޖ')

    def test_77_fili_preserve_and_reject_stale(self):
        self.update_settings(typingMode='smart')
        box=self.page.locator('#prompt-textarea')
        box.fill('ދިވހި')
        b=self.page.locator('#thaana-inline [data-fili]')
        expect(b).to_be_visible()
        b.evaluate("""el=>{
          const box=document.querySelector('#prompt-textarea');
          box.textContent='ދިވެހި';
          getSelection().collapse(box.firstChild,6);
          el.click();
        }""")
        expect(box).to_have_text('ދިވެހި')
        expect(b).to_have_count(0)
        self.assertEqual(self.errors,[])

    def test_78_fili_offline_textarea(self):
        self.update_settings(typingMode='fast')
        self.page.evaluate("""()=>{
          const el=document.createElement('textarea');
          el.id='prompt-textarea';
          document.querySelector('#prompt-textarea').replaceWith(el);
        }""")
        self.context.set_offline(True)
        try:
            box=self.page.locator('#prompt-textarea')
            box.fill('ދިވެހި ރއޖ')
            expect(self.page.locator('#thaana-inline [data-fili]')).to_contain_text('ރާއްޖެ')
            box.press('Alt+1')
            expect(box).to_have_value('ދިވެހި ރާއްޖެ')
            self.assertEqual(self.network,[])
        finally:
            self.context.set_offline(False)

    def latin(self,**prefs):
        self.update_settings(typingMode='latin',**prefs)
        self.page.wait_for_timeout(120)
        self.assertEqual(self.message({'type':'THAANA_GET_STATUS'})['typingMode'],'latin')
        return self.page.locator('#prompt-textarea'),self.page.locator('#thaana-inline [data-fili=latin]')

    def test_79_mixed_latin(self):
        box,b=self.latin()
        raw='maadhama 10 gai Zoom meeting eh onnaane'
        box.press_sequentially(raw)
        expect(box).to_have_text(raw)
        expect(b).to_contain_text('މާދަމާ 10 ގައި Zoom meeting އެއް އޮންނާނެ')
        box.press('Tab')
        expect(box).to_have_text('މާދަމާ 10 ގައި Zoom meeting އެއް އޮންނާނެ')
        box.press('ControlOrMeta+z')
        expect(box).to_have_text(raw)
        self.assertEqual(self.page.evaluate('fixture.submits'),0)

    def test_80_latin_space_backspace(self):
        box,b=self.latin(autoSpace=True)
        box.press_sequentially('miadhu')
        box.press('Space')
        expect(box).to_have_text('މިއަދު')
        box.press('Backspace')
        expect(box).to_have_text('miadhu')
        box.press('Escape')
        box.press('Space')
        expect(box).to_have_text('miadhu')

    def test_81_latin_privacy(self):
        box,b=self.latin(rememberChoices=True)
        box.fill('dhivehi')
        expect(b).to_be_visible()
        box.press('Alt+2')
        expect(box).to_have_text('ދިވެހިރާއްޖެ')
        self.page.wait_for_timeout(250)
        box.fill('dhivehi')
        expect(b).to_contain_text('ދިވެހިރާއްޖެ')
        self.message({'type':'THAANA_DEMO','enabled':True})
        expect(b).not_to_contain_text('ދިވެހިރާއްޖެ')
        box.fill('miadhu')
        expect(b).to_be_visible()
        b.click()
        p=self.open_options()
        p.locator('#latinOptions summary').click()
        expect(p.locator('#learnedList')).to_contain_text('dhivehi')
        expect(p.locator('#learnedList')).not_to_contain_text('miadhu')
        p.click('#forgetAll')
        expect(p.locator('#learnedList')).to_have_text('No saved choices')

    def test_82_latin_protected(self):
        box,b=self.latin(autoSpace=True)
        for raw in ['https://example.org/dhivehi','@dhivehi','#miadhu','test@dhivehi','the male at noon','`miadhu','Zoom meeting','ID_00021']:
            box.fill(raw)
            self.page.wait_for_timeout(100)
            expect(b).to_have_count(0)
            box.press('Space')
            expect(box).to_have_text(raw)

    def test_83_latin_numbers(self):
        box,b=self.latin()
        box.fill('MVR 500.25')
        expect(b).to_contain_text('ފަސްސަތޭކަ ރުފިޔާ އަދި ފަންސަވީސް ލާރި')
        b.click()
        expect(box).to_have_text('ފަސްސަތޭކަ ރުފިޔާ އަދި ފަންސަވީސް ލާރި')
        box.fill('10%')
        expect(b).to_contain_text('ދިހަ އިންސައްތަ')

    def test_84_latin_popup_and_return(self):
        p=self.open_extension_page('popup.html')
        p.select_option('#typingMode','latin')
        expect(p.locator('#autoSpace')).to_be_visible()
        p.check('#autoSpace')
        p.reload()
        expect(p.locator('#autoSpace')).to_be_checked()
        p.select_option('#typingMode','standard')
        expect(p.locator('#autoSpace')).to_be_hidden()
        p.close()
        self.page.locator('#prompt-textarea').press_sequentially('divehi')
        expect(self.page.locator('#prompt-textarea')).to_have_text('ދިވެހި')

    def test_85_latin_uses_fili(self):
        box,b=self.latin()
        for raw,w in [('ދިވެެހި','ދިވެހި'),('ރއޖ','ރާއްޖެ')]:
            box.fill(raw)
            expect(b).to_contain_text(w)
            box.press('Tab')
            expect(box).to_have_text(w)

    def test_86_latin_pairs(self):
        box,b=self.latin()
        box.fill('ދވހ ރއޖ')
        expect(b).to_contain_text('ދިވެހި ރާއްޖެ')
        box.press('Tab')
        expect(box).to_have_text('ދިވެހި ރާއްޖެ')
        box.press('ControlOrMeta+z')
        expect(box).to_have_text('ދވހ ރއޖ')

    def ghost(self,raw):
        self.update_settings(typingMode='ghost')
        self.page.wait_for_timeout(120)
        box=self.page.locator('#prompt-textarea')
        box.fill(raw)
        expect(self.page.locator('#thaana-inline [data-fili=ghost]')).to_be_visible()
        return box

    def test_87_ghost_overlay(self):
        box=self.ghost('ދވހ ރއޖ')
        expect(box).to_have_text('ދވހ ރއޖ')
        expect(self.page.locator('#thaana-ghost canvas')).to_have_count(6)
        box.press('Tab')
        expect(box).to_have_text('ދިވެހި ރާއްޖެ')
        expect(self.page.locator('#thaana-ghost')).to_have_count(0)
        box.press('ControlOrMeta+z')
        expect(box).to_have_text('ދވހ ރއޖ')

    def test_88_ghost_cancel(self):
        box=self.ghost('ރއޖ')
        box.press('Escape')
        expect(self.page.locator('#thaana-ghost')).to_have_count(0)
        expect(box).to_have_text('ރއޖ')

    def test_89_ghost_space_undo(self):
        box=self.ghost('ދވހ ރއޖ')
        box.press('Space')
        expect(box).to_have_text('ދވހ ރާއްޖެ')
        box.press('Backspace')
        expect(box).to_have_text('ދވހ ރއޖ')

    def test_90_lens_text(self):
        p=self.open_extension_page('lens.html')
        p.click('#example')
        expect(p.locator('#output')).to_have_value(re.compile('ސަރުކާރު'))
        p.fill('#source','ދިވެހި 2026')
        p.click('#latin')
        expect(p.locator('#output')).to_have_value('dhivehi 2026')
        p.click('#reset')
        expect(p.locator('#output')).to_have_value('ދިވެހި 2026')

    def lens_scan(self,lang,s):
        import base64
        p=self.open_extension_page('lens.html')
        encoded=p.evaluate("""async s=>{
          await document.fonts.load('48px Thaana');
          const c=document.createElement('canvas');c.width=900;c.height=180;
          const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,900,180);
          ctx.font='48px Thaana, sans-serif';ctx.fillStyle='#000';ctx.textAlign='center';
          ctx.direction='rtl';ctx.fillText(s,450,110);return c.toDataURL().split(',')[1]
        }""",s)
        p.set_input_files('#file',dict(name='notice.png',mimeType='image/png',buffer=base64.b64decode(encoded)))
        p.select_option('#lang',lang)
        p.check('#oneLine')
        p.click('#scan')
        expect(p.locator('#status')).to_contain_text('detected',timeout=30000)
        return p

    def test_91_lens_scan_export(self):
        p=self.lens_scan('eng','Important announcement')
        expect(p.locator('#source')).to_have_value('Important announcement')
        p.click('#dv')
        expect(p.locator('#output')).to_have_value('މުހިންމު އިޢުލާނެއް')
        self.assertTrue(p.evaluate("document.querySelector('#original').toDataURL()!==document.querySelector('#edited').toDataURL()"))
        with p.expect_download() as download:
            p.click('#save')
        self.assertEqual(download.value.suggested_filename,'Thaana-Lens.png')

    def test_92_lens_dhivehi(self):
        p=self.lens_scan('div','ދިވެހި ރާއްޖެ')
        expect(p.locator('#source')).to_have_value(re.compile('ދިވެހި'))

    def test_93_lens_draft(self):
        p=self.open_extension_page('lens.html')
        p.fill('#source','Welcome')
        p.click('summary')
        p.click('#draft')
        expect(self.page.locator('#prompt-textarea')).to_contain_text('Welcome')
        expect(p.locator('#status')).to_contain_text('Review and send')
        p.bring_to_front()
        p.click('#pull')
        expect(p.locator('#status')).to_contain_text('No matching')
        self.page.locator('#assistant-message').evaluate('(e)=>e.textContent=JSON.stringify(["މަރުޙަބާ"])')
        p.click('#pull')
        expect(p.locator('#output')).to_have_value('މަރުޙަބާ')

    def test_94_lens_preserves_existing_draft(self):
        box=self.page.locator('#prompt-textarea')
        box.fill('Keep this')
        p=self.open_extension_page('lens.html')
        p.fill('#source','Welcome')
        p.click('summary')
        p.click('#draft')
        expect(p.locator('#status')).to_contain_text('No draft was overwritten')
        expect(box).to_have_text('Keep this')

    def test_95_toolkit(self):
        p=self.open_extension_page('toolkit.html')
        p.fill('#source','ދވހ ރއޖ')
        p.click('#fili')
        expect(p.locator('#output')).to_have_value('ދިވެހި ރާއްޖެ')
        p.click('#apply')
        p.click('#roman')
        expect(p.locator('#output')).to_have_value('dhivehi raajje')
        p.click('#undo')
        expect(p.locator('#source')).to_have_value('ދވހ ރއޖ')

    def test_96_review(self):
        p=self.open_extension_page('toolkit.html')
        p.fill('#source','ދިވހި')
        p.click('[data-kind=missing]')
        expect(p.locator('#source')).to_have_value('ދިވެހި')
        p.fill('#source','މާދަމާ ދިޔައިން')
        p.click('[data-kind=tense]')
        expect(p.locator('#source')).to_have_value('މާދަމާ ދިޔައިން')

    def test_97_personal(self):
        p=self.open_extension_page('toolkit.html')
        p.fill('#key','testword')
        p.fill('#word','ވާދޫ')
        p.click('#add')
        expect(p.locator('#words')).to_contain_text('testword')
        p.fill('#source','testword')
        p.click('#latin')
        expect(p.locator('#output')).to_have_value('ވާދޫ')
        p.set_input_files('#import',dict(name='bad.json',mimeType='application/json',buffer=b'{"testword":"<b>"}'))
        expect(p.locator('#wordsStatus')).to_contain_text('Latin letters')
        p.click('#words button')
        expect(p.locator('#words')).to_be_empty()

    def test_98_cues(self):
        p=self.open_extension_page('toolkit.html')
        p.fill('#captions','1\n00:00:01,000 --> 00:00:04,000\nދިވެހި')
        with p.expect_download() as event:
            p.click('#vtt')
        self.assertIn('00:00:01.000 --> 00:00:04.000',event.value.path().read_text())
        p.click('#copyDraft')
        expect(p.locator('#source')).to_have_value('ދިވެހި')

    def test_99_region(self):
        import base64
        p=self.open_extension_page('lens.html')
        data=p.evaluate("""()=>{const c=document.createElement('canvas');c.width=900;c.height=340;
          const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,900,340);
          g.font='52px sans-serif';g.fillStyle='black';g.fillText('Outside',100,80);
          g.fillText('Welcome',240,250);return c.toDataURL().split(',')[1]}""")
        p.set_input_files('#file',dict(name='image.png',mimeType='image/png',buffer=base64.b64decode(data)))
        p.check('#oneLine')
        p.check('#contrast')
        p.click('#region')
        r=p.locator('#edited').bounding_box()
        p.mouse.move(r['x']+200,r['y']+175)
        p.mouse.down()
        p.mouse.move(r['x']+650,r['y']+300)
        p.mouse.up()
        expect(p.locator('#source')).to_have_value('Welcome',timeout=30000)
        p.click('#dv')
        self.assertTrue(p.evaluate("""()=>{const part=id=>document.querySelector(id).getContext('2d').getImageData(0,0,900,140).data;
          const a=part('#original'),b=part('#edited');return a.every((v,i)=>b[i]===v)}"""))
        p.click('#whole')
        expect(p.locator('#whole')).to_be_disabled()

    def test_100_cancel_share(self):
        p=self.open_extension_page('toolkit.html')
        p.evaluate("()=>{navigator.mediaDevices.getDisplayMedia=async()=>{throw Error('cancelled')}}")
        p.click('#share')
        expect(p.locator('#note')).to_contain_text('cancelled')
        expect(p.locator('#share')).to_be_enabled()

    def test_101_script(self):
        p=self.open_extension_page('toolkit.html')
        p.fill('#source','ތާނަ')
        p.click('#historic')
        self.assertEqual(ord(p.input_value('#output')[0]),0x1191b)
        p.click('#apply')
        p.click('#modern')
        expect(p.locator('#output')).to_have_value('ތާނަ')
        self.assertTrue(p.evaluate("async()=> (await document.fonts.load('24px Dives')).length>0"))

    def test_102_screen_privacy(self):
        p=self.open_extension_page('toolkit.html')
        p.evaluate("""()=>{
          const c=document.createElement('canvas');
          const stream=c.captureStream();
          const video=stream.getVideoTracks()[0];
          video.getSettings=()=>({displaySurface:'monitor'});
          const context=new AudioContext();
          stream.addTrack(context.createMediaStreamDestination().stream.getAudioTracks()[0]);
          window.demoStream=stream;
          navigator.mediaDevices.getDisplayMedia=async()=>stream;
        }""")
        p.click('#share')
        expect(p.locator('#note')).to_contain_text('Select a browser tab')
        self.assertTrue(p.evaluate("demoStream.getTracks().every(track=>track.readyState==='ended')"))

    def test_103_island_search(self):
        p=self.open_extension_page('toolkit.html')
        p.fill('#place','ވދ')
        p.locator('#matches button').filter(has_text='vaadhoo').click()
        expect(p.locator('#source')).to_have_value('ވާދޫ')
        p.click('#undo')
        expect(p.locator('#source')).to_have_value('')

    def test_104_lens_fili_review(self):
        p=self.open_extension_page('lens.html')
        p.fill('#source','ދިވާހި')
        p.fill('#output','ދިވާހި')
        p.click('#review')
        p.locator('#proposals button').first.click(timeout=12000)
        expect(p.locator('#output')).to_have_value('ދިވެހި')
        expect(p.locator('#source')).to_have_value('ދިވާހި')
        self.assertFalse(self.network)

    def test_105_lens_pdf_pages(self):
        import pymupdf
        p=self.open_extension_page('lens.html')
        with pymupdf.open() as doc:
            for word in ['MALDIVES','ISLANDS']:
                page=doc.new_page(width=420,height=150)
                if word=='ISLANDS':
                    page.insert_text((35,95),word,fontsize=42)
                    continue
                with pymupdf.open() as template:
                    original=template.new_page(width=420,height=150)
                    original.insert_text((35,95),word,fontsize=42)
                    page.insert_image(page.rect,stream=original.get_pixmap(dpi=160).tobytes('png'))
            data=doc.tobytes()
        p.set_input_files('#pdfFile',dict(name='two.pdf',mimeType='application/pdf',buffer=data))
        expect(p.locator('#status')).to_contain_text('PDF scanned',timeout=45000)
        self.assertRegex(p.input_value('#source').upper(),r'MALDIVES\s+ISLANDS')
        with p.expect_download() as saved:p.click('#structure')
        pages=json.loads(saved.value.path().read_text())
        self.assertEqual(len(pages),2)
        self.assertIn('MALDIVES',pages[0]['readingText'].upper())
        self.assertIn('widgets',pages[1])
        p.click('#clear')
        expect(p.locator('#structure')).to_be_disabled()
        self.assertFalse(self.network)

    def test_106_lens_tables_and_languages(self):
        p=self.lens_scan('eng','MALDIVES')
        p.check('#confidence')
        expect(p.locator('#confidenceMap')).to_be_visible()
        p.click('#weakest')
        expect(p.locator('#status')).to_contain_text('original OCR score')
        self.assertIn('MALDIVES',p.locator('#output').evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)').upper())
        p.uncheck('#confidence')
        expect(p.locator('#confidenceMap')).to_be_hidden()
        self.assertTrue({'div','dvhand','eng','ara','sin','tam'}<=set(p.locator('#lang option').evaluate_all('opts=>opts.map(x=>x.value)')))
        with p.expect_download() as result:p.click('#table')
        self.assertIn('MALDIVES',result.value.path().read_text().upper())
        self.assertFalse(self.network)

    def test_107_scaled_image(self):
        p=self.lens_scan('eng','Important announcement')
        p.select_option('#size','32')
        p.once('dialog',lambda d:d.accept())
        p.click('#scan')
        expect(p.locator('#scan')).to_be_enabled(timeout=30000)
        expect(p.locator('#status')).to_contain_text('detected')
        self.assertFalse(self.network)

if __name__ == "__main__":
    unittest.main(verbosity=2)
