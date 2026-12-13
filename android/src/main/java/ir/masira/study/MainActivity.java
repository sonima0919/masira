package ir.masira.study;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.app.Dialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.text.InputType;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

public final class MainActivity extends Activity {
    private static final int PICK_FILE = 10;
    private static final int MICROPHONE = 11;
    private static final int SAVE_FILE = 12;
    private static final int DOWNLOAD_LIMIT = 16 * 1024 * 1024;
    private static final int BACKGROUND = Color.rgb(245, 247, 251);
    private static final int INK = Color.rgb(23, 40, 61);
    private static final int MUTED = Color.rgb(79, 101, 121);
    private static final int TEAL = Color.rgb(8, 124, 128);

    private SharedPreferences preferences;
    private FrameLayout root;
    private LinearLayout browser;
    private FrameLayout browserContent;
    private WebView web;
    private ProgressBar progress;
    private View connectionError;
    private boolean showingSetup;
    private boolean clearHistoryAfterLoad;
    private String origin;
    private String bridgeScript;
    private WebMessagePort bridge;
    private ValueCallback<Uri[]> filePicker;
    private PermissionRequest pendingMicrophone;
    private Transfer receiving;
    private Transfer saving;
    private Dialog reportDialog;

    @Override public void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        preferences = getSharedPreferences("masira", MODE_PRIVATE);
        origin = preferences.getString("server", null);
        root = new FrameLayout(this);
        root.setBackgroundColor(BACKGROUND);
        setContentView(root);
        enableInsets();
        bridgeScript = readBridgeScript();
        if (origin != null) {
            showBrowser();
            if (bundle == null || web.restoreState(bundle) == null) web.loadUrl(origin + "/#dashboard");
        } else {
            showSetup();
        }
    }

    private void enableInsets() {
        if (Build.VERSION.SDK_INT < 30) return;
        getWindow().setDecorFitsSystemWindows(false);
        var controller = getWindow().getInsetsController();
        if (controller != null) {
            int lightBars = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            controller.setSystemBarsAppearance(lightBars, lightBars);
        }
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets padding = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
            return insets;
        });
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private LinearLayout column() {
        LinearLayout view = new LinearLayout(this);
        view.setOrientation(LinearLayout.VERTICAL);
        view.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        return view;
    }

    private GradientDrawable surface(int color, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(radius));
        return shape;
    }

    private TextView text(String value, int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        view.setGravity(Gravity.START);
        view.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG_RTL);
        view.setLineSpacing(dp(2), 1.12f);
        if (bold) view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        return view;
    }

    private Button button(String value, boolean primary, Runnable action) {
        Button btn = new Button(this);
        btn.setText(value);
        btn.setAllCaps(false);
        btn.setTextSize(15);
        btn.setTextColor(primary ? Color.WHITE : TEAL);
        btn.setMinHeight(dp(48));
        btn.setBackground(surface(primary ? TEAL : Color.rgb(233, 244, 244), 12));
        btn.setOnClickListener(v -> action.run());
        return btn;
    }

    private void add(LinearLayout column, View view, int gap) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(gap);
        column.addView(view, params);
    }

    private void showSetup() {
        showingSetup = true;
        closeBridge();
        root.removeAllViews();
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout page = column();
        page.setGravity(Gravity.CENTER_VERTICAL);
        page.setPadding(dp(24), dp(28), dp(24), dp(28));

        LinearLayout intro = column();
        intro.setPadding(dp(20), dp(18), dp(20), dp(20));
        intro.setBackground(surface(Color.rgb(17, 58, 71), 21));
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.masira_icon);
        intro.addView(icon, new LinearLayout.LayoutParams(dp(54), dp(54)));
        add(intro, text("مسیرا", 30, Color.WHITE, true), 7);
        add(intro, text("برای باز کردن کتابخانه و آزمون‌ها، نشانی سرور مسیرا را وارد کن.", 15,
                Color.rgb(226, 242, 245), false), 3);
        add(page, intro, 0);

        TextView label = text("نشانی سرور", 15, INK, true);
        EditText address = new EditText(this);
        address.setId(View.generateViewId());
        label.setLabelFor(address.getId());
        address.setSingleLine(true);
        address.setTextDirection(View.TEXT_DIRECTION_LTR);
        address.setGravity(Gravity.LEFT | Gravity.CENTER_VERTICAL);
        address.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        address.setImeOptions(EditorInfo.IME_ACTION_GO);
        address.setTextColor(INK);
        address.setHintTextColor(MUTED);
        address.setHint("https://app.example.com");
        address.setPadding(dp(14), dp(10), dp(14), dp(10));
        address.setMinimumHeight(dp(52));
        GradientDrawable input = surface(Color.WHITE, 11);
        input.setStroke(dp(1), Color.rgb(207, 220, 229));
        address.setBackground(input);
        if (origin != null) address.setText(origin);
        add(page, label, 22);
        add(page, address, 6);

        Runnable connect = () -> {
            try {
                String server = ServerAddress.normalize(address.getText().toString());
                InputMethodManager keyboard = getSystemService(InputMethodManager.class);
                if (keyboard != null) keyboard.hideSoftInputFromWindow(address.getWindowToken(), 0);
                connect(server);
            } catch (IllegalArgumentException ex) {
                address.setError("نشانی کامل مسیرا را با HTTPS وارد کن.");
                address.requestFocus();
            }
        };
        address.setOnEditorActionListener((view, action, event) -> {
            if (action != EditorInfo.IME_ACTION_GO) return false;
            connect.run();
            return true;
        });
        add(page, button("اتصال به مسیرا", true, connect), 11);
        add(page, button("پیش‌نمایش با USB", false, () -> connect(ServerAddress.USB_PREVIEW)), 17);
        add(page, text("برای تست نسخهٔ محلی، گوشی را با کابل به کامپیوتر وصل کن و پیش‌نمایش USB را از کامپیوتر فعال کن.",
                13, MUTED, false), 7);
        if (web != null) add(page, button("بازگشت به مسیرا", false, () -> {
            showBrowser();
            if (ServerAddress.sameOrigin(origin, web.getUrl())) installBridge();
        }), 9);
        scroll.addView(page);
        root.addView(scroll);
    }

    private void connect(String server) {
        boolean changed = !server.equals(origin);
        origin = server;
        preferences.edit().putString("server", origin).apply();
        showBrowser();
        if (changed) clearHistoryAfterLoad = true;
        if (changed || connectionError != null || !ServerAddress.sameOrigin(origin, web.getUrl())) {
            loadStart();
        } else {
            installBridge();
        }
    }

    private void showBrowser() {
        showingSetup = false;
        if (browser == null) createBrowser();
        root.removeAllViews();
        root.addView(browser, new FrameLayout.LayoutParams(-1, -1));
    }

    private void createBrowser() {
        browser = column();
        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        toolbar.setPadding(dp(12), 0, dp(12), 0);
        toolbar.setBackgroundColor(Color.WHITE);
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.masira_icon);
        toolbar.addView(icon, new LinearLayout.LayoutParams(dp(34), dp(34)));
        TextView title = text("مسیرا", 19, INK, true);
        title.setPaddingRelative(dp(8), 0, 0, 0);
        toolbar.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
        Button options = button("⋯", false, () -> {});
        options.setTextSize(22);
        options.setContentDescription("منوی برنامه");
        options.setOnClickListener(this::showMenu);
        toolbar.addView(options, new LinearLayout.LayoutParams(dp(48), dp(42)));
        browser.addView(toolbar, new LinearLayout.LayoutParams(-1, dp(54)));

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setProgressTintList(ColorStateList.valueOf(TEAL));
        progress.setVisibility(View.INVISIBLE);
        browser.addView(progress, new LinearLayout.LayoutParams(-1, dp(3)));
        browserContent = new FrameLayout(this);
        browser.addView(browserContent, new LinearLayout.LayoutParams(-1, 0, 1));

        web = new WebView(this);
        web.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        web.setBackgroundColor(BACKGROUND);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setSupportMultipleWindows(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setGeolocationEnabled(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new WebClient());
        web.setWebChromeClient(new ChromeClient());
        web.setDownloadListener((url, agent, disposition, mime, size) -> download(url, agent, disposition, mime));
        browserContent.addView(web, new FrameLayout.LayoutParams(-1, -1));
    }

    private void showMenu(View anchor) {
        PopupMenu menu = new PopupMenu(this, anchor);
        menu.getMenu().add(0, 1, 0, "صفحهٔ اول");
        menu.getMenu().add(0, 2, 1, "بارگذاری دوباره");
        menu.getMenu().add(0, 3, 2, "تغییر نشانی سرور");
        menu.setOnMenuItemClickListener(item -> {
            switch (item.getItemId()) {
                case 1: loadStart(); break;
                case 2:
                    if (connectionError != null) loadStart();
                    else web.reload();
                    break;
                case 3: showSetup(); break;
                default: return false;
            }
            return true;
        });
        menu.show();
    }

    private void loadStart() {
        clearError();
        web.stopLoading();
        web.loadUrl(origin + "/#dashboard");
    }

    private void clearError() {
        if (connectionError == null) return;
        browserContent.removeView(connectionError);
        connectionError = null;
        web.setVisibility(View.VISIBLE);
    }

    private void errorView(String error) {
        if (showingSetup || connectionError != null) return;
        closeBridge();
        progress.setVisibility(View.INVISIBLE);
        LinearLayout view = column();
        view.setGravity(Gravity.CENTER);
        view.setPadding(dp(24), dp(20), dp(24), dp(20));
        view.setBackgroundColor(BACKGROUND);
        add(view, text("اتصال به مسیرا برقرار نشد", 23, INK, true), 0);
        add(view, text(error, 15, MUTED, false), 6);
        add(view, button("تلاش دوباره", true, this::loadStart), 20);
        add(view, button("تغییر نشانی سرور", false, this::showSetup), 9);
        connectionError = view;
        web.setVisibility(View.INVISIBLE);
        browserContent.addView(view, new FrameLayout.LayoutParams(-1, -1));
    }

    private void openExternal(Uri uri) {
        String scheme = uri.getScheme();
        if (!"https".equals(scheme) && !"http".equals(scheme)
                && !"mailto".equals(scheme) && !"tel".equals(scheme)) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            notifyUser("برنامه‌ای برای بازکردن این پیوند پیدا نشد.");
        }
    }

    private final class WebClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (ServerAddress.sameOrigin(origin, request.getUrl().toString())) return false;
            if (request.isForMainFrame()) {
                if (request.hasGesture()) openExternal(request.getUrl());
                else errorView("نشانی سرور باید مستقیماً به خود مسیرا برسد.");
            }
            return true;
        }

        @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
            closeBridge();
            if (!ServerAddress.sameOrigin(origin, url)) {
                view.stopLoading();
                errorView("نشانی سرور باید مستقیماً به خود مسیرا برسد.");
            }
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            errorView(ServerAddress.USB_PREVIEW.equals(origin)
                    ? "از باز بودن مسیرا روی کامپیوتر و فعال بودن اتصال USB مطمئن شو."
                    : "اتصال اینترنت و نشانی سرور را بررسی کن و دوباره تلاش کن.");
        }

        @Override public void onReceivedHttpError(WebView view, WebResourceRequest request,
                                                   android.webkit.WebResourceResponse response) {
            if (request.isForMainFrame()) errorView("سرور نتوانست صفحهٔ مسیرا را باز کند.");
        }

        @Override public void onReceivedSslError(WebView view, SslErrorHandler handler,
                                                  android.net.http.SslError error) {
            handler.cancel();
            if (error.getUrl().equals(view.getUrl())) errorView("گواهی HTTPS سرور قابل تأیید نیست.");
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (showingSetup || connectionError != null || !ServerAddress.sameOrigin(origin, url)) return;
            if (clearHistoryAfterLoad) {
                view.clearHistory();
                clearHistoryAfterLoad = false;
            }
            installBridge();
        }
    }

    private final class ChromeClient extends WebChromeClient {
        @Override public boolean onCreateWindow(WebView view, boolean dialog, boolean userGesture, Message message) {
            if (!userGesture || reportDialog != null || !ServerAddress.sameOrigin(origin, view.getUrl())) return false;
            showReportWindow(message);
            return true;
        }

        @Override public void onProgressChanged(WebView view, int value) {
            progress.setProgress(value);
            progress.setVisibility(value < 100 && connectionError == null ? View.VISIBLE : View.INVISIBLE);
        }

        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                    FileChooserParams params) {
            if (filePicker != null) filePicker.onReceiveValue(null);
            filePicker = callback;
            try {
                startActivityForResult(params.createIntent(), PICK_FILE);
            } catch (ActivityNotFoundException ex) {
                filePicker = null;
                callback.onReceiveValue(null);
                notifyUser("انتخاب‌گر فایل روی این گوشی در دسترس نیست.");
            }
            return true;
        }

        @Override public void onPermissionRequest(PermissionRequest request) {
            boolean audio = java.util.Arrays.asList(request.getResources())
                    .contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
            if (showingSetup || !ServerAddress.sameOrigin(origin, request.getOrigin().toString()) || !audio) {
                request.deny();
            } else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
            } else if (pendingMicrophone != null) {
                request.deny();
            } else {
                pendingMicrophone = request;
                requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, MICROPHONE);
            }
        }

        @Override public void onPermissionRequestCanceled(PermissionRequest request) {
            if (pendingMicrophone == request) pendingMicrophone = null;
        }
    }

    private void showReportWindow(Message message) {
        Dialog dialog = new Dialog(this, android.R.style.Theme_Material_Light_NoActionBar);
        reportDialog = dialog;
        LinearLayout content = column();
        content.setBackgroundColor(BACKGROUND);
        LinearLayout actions = new LinearLayout(this);
        actions.setGravity(Gravity.CENTER_VERTICAL);
        actions.setPadding(dp(12), dp(7), dp(12), dp(7));
        content.addView(actions, new LinearLayout.LayoutParams(-1, -2));
        WebView report = new WebView(this);
        report.getSettings().setJavaScriptEnabled(true);
        report.getSettings().setAllowFileAccess(false);
        report.getSettings().setAllowContentAccess(false);
        report.getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        report.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView child, WebResourceRequest request) {
                if (ServerAddress.sameOrigin(origin, request.getUrl().toString())
                        || request.getUrl().toString().equals("about:blank")) return false;
                if (request.isForMainFrame() && request.hasGesture()) openExternal(request.getUrl());
                if (request.isForMainFrame()) dialog.dismiss();
                return true;
            }
        });
        report.setWebChromeClient(new WebChromeClient() {
            @Override public void onCloseWindow(WebView window) {
                dialog.dismiss();
            }
        });
        actions.addView(button("چاپ یا ذخیرهٔ PDF", true, () -> print(report)), new LinearLayout.LayoutParams(0, -2, 1));
        LinearLayout.LayoutParams back = new LinearLayout.LayoutParams(dp(100), -2);
        back.setMarginStart(dp(8));
        actions.addView(button("بستن", false, dialog::dismiss), back);
        content.addView(report, new LinearLayout.LayoutParams(-1, 0, 1));
        dialog.setContentView(content);
        dialog.setOnDismissListener(ignored -> {
            reportDialog = null;
            content.removeView(report);
            report.destroy();
        });
        dialog.show();
        ((WebView.WebViewTransport) message.obj).setWebView(report);
        message.sendToTarget();
    }

    private void print(WebView printable) {
        PrintManager printer = getSystemService(PrintManager.class);
        if (printer != null) printer.print("مسیرا", printable.createPrintDocumentAdapter("Masira"),
                new PrintAttributes.Builder().build());
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != MICROPHONE || pendingMicrophone == null) return;
        PermissionRequest request = pendingMicrophone;
        pendingMicrophone = null;
        if (!showingSetup && ServerAddress.sameOrigin(origin, request.getOrigin().toString())
                && results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
        } else {
            request.deny();
        }
    }

    private String readBridgeScript() {
        try (InputStream source = getAssets().open("bridge.js"); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            copy(source, out);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException("Android bridge asset missing", e);
        }
    }

    private void installBridge() {
        if (bridge != null || showingSetup) return;
        String token = UUID.randomUUID().toString(), expected = origin;
        web.evaluateJavascript(bridgeScript + "(" + JSONObject.quote(token) + ")", result -> {
            if (showingSetup || connectionError != null || !expected.equals(origin)
                    || !ServerAddress.sameOrigin(origin, web.getUrl()) || bridge != null) return;
            WebMessagePort[] ports = web.createWebMessageChannel();
            bridge = ports[0];
            bridge.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                @Override public void onMessage(WebMessagePort channel, WebMessage message) {
                    if (channel == bridge && ServerAddress.sameOrigin(origin, web.getUrl())) handleMessage(message.getData());
                }
            });
            web.postWebMessage(new WebMessage(token, new WebMessagePort[] { ports[1] }), Uri.parse(origin));
        });
    }

    private void closeBridge() {
        if (bridge != null) {
            bridge.close();
            bridge = null;
        }
        cancelTransfer();
    }

    private void handleMessage(String raw) {
        if (raw == null || raw.length() > 68000) return;
        try {
            JSONObject message = new JSONObject(raw);
            switch (message.getString("kind")) {
                case "print": print(web); break;
                case "download-start": startTransfer(message); break;
                case "download-chunk":
                    if (receiving != null) receiving.append(message.getString("bytes"));
                    break;
                case "download-end": finishTransfer(); break;
                case "download-error": notifyUser("دریافت این فایل ممکن نشد."); break;
                default: break;
            }
        } catch (JSONException | IOException | IllegalArgumentException | ActivityNotFoundException e) {
            cancelTransfer();
            notifyUser("دریافت این فایل ممکن نشد.");
        }
    }

    private void startTransfer(JSONObject message) throws IOException, JSONException {
        cancelTransfer();
        int size = message.getInt("size");
        if (size <= 0 || size > DOWNLOAD_LIMIT || saving != null) return;
        receiving = new Transfer(File.createTempFile("masira-", ".download", getCacheDir()),
                safeName(message.optString("name")), message.optString("mime"), size);
    }

    private void finishTransfer() throws IOException {
        if (receiving == null) return;
        if (receiving.written != receiving.expected) throw new IOException("Incomplete transfer");
        receiving.close();
        Intent destination = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
        destination.setType(receiving.mime);
        destination.putExtra(Intent.EXTRA_TITLE, receiving.name);
        startActivityForResult(destination, SAVE_FILE);
        saving = receiving;
        receiving = null;
    }

    private void cancelTransfer() {
        if (receiving == null) return;
        receiving.discard();
        receiving = null;
    }

    private String safeName(String name) {
        String result = name.replaceAll("[\\p{Cntrl}/\\\\:]", "_").trim();
        if (result.isEmpty() || result.equals(".") || result.equals("..")) return "Masira";
        return result.substring(0, Math.min(140, result.length()));
    }

    private void download(String url, String agent, String disposition, String mime) {
        if (!ServerAddress.sameOrigin(origin, url)) {
            if (!url.startsWith("blob:")) openExternal(Uri.parse(url));
            return;
        }
        try {
            String name = safeName(URLUtil.guessFileName(url, disposition, mime));
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setTitle(name).setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, name);
            if (mime != null) request.setMimeType(mime);
            String cookie = CookieManager.getInstance().getCookie(url);
            if (cookie != null) request.addRequestHeader("Cookie", cookie);
            if (agent != null) request.addRequestHeader("User-Agent", agent);
            DownloadManager downloads = getSystemService(DownloadManager.class);
            if (downloads == null) throw new IllegalStateException();
            downloads.enqueue(request);
            notifyUser("دانلود شروع شد.");
        } catch (IllegalArgumentException | IllegalStateException | SecurityException e) {
            notifyUser("دانلود فایل ممکن نشد.");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_FILE && filePicker != null) {
            filePicker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            filePicker = null;
        } else if (request == SAVE_FILE && saving != null) {
            Transfer file = saving;
            saving = null;
            if (result != RESULT_OK || data == null || data.getData() == null) {
                file.discard();
                return;
            }
            Uri uri = data.getData();
            new Thread(() -> writeDownload(file, uri), "masira-save-download").start();
        }
    }

    private void writeDownload(Transfer file, Uri uri) {
        try (InputStream input = new FileInputStream(file.file);
             OutputStream output = getContentResolver().openOutputStream(uri)) {
            if (output == null) throw new IOException("File unavailable");
            copy(input, output);
            runOnUiThread(() -> notifyUser("فایل ذخیره شد."));
        } catch (IOException | SecurityException e) {
            runOnUiThread(() -> notifyUser("ذخیرهٔ فایل ممکن نشد."));
        } finally {
            file.discard();
        }
    }

    private static void copy(InputStream input, OutputStream output) throws IOException {
        byte[] buffer = new byte[16384];
        int length;
        while ((length = input.read(buffer)) != -1) output.write(buffer, 0, length);
    }

    private void notifyUser(String message) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
    }

    @Override public void onBackPressed() {
        if (showingSetup && web != null) {
            showBrowser();
            if (ServerAddress.sameOrigin(origin, web.getUrl())) installBridge();
        } else if (!showingSetup && connectionError != null) {
            showSetup();
        } else if (!showingSetup && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        if (web != null) web.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override protected void onStop() {
        CookieManager.getInstance().flush();
        super.onStop();
    }

    @Override protected void onDestroy() {
        if (reportDialog != null) reportDialog.dismiss();
        if (filePicker != null) filePicker.onReceiveValue(null);
        if (pendingMicrophone != null) pendingMicrophone.deny();
        if (saving != null) saving.discard();
        closeBridge();
        if (web != null) {
            browserContent.removeView(web);
            web.destroy();
        }
        super.onDestroy();
    }

    private static final class Transfer {
        final File file;
        final String name;
        final String mime;
        final int expected;
        int written;
        private final FileOutputStream output;

        Transfer(File file, String name, String mime, int expected) throws IOException {
            this.file = file;
            this.name = name;
            this.mime = mime.matches("[a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+") ? mime : "application/octet-stream";
            this.expected = expected;
            this.output = new FileOutputStream(file);
        }

        void append(String encoded) throws IOException {
            byte[] chunk = Base64.decode(encoded, Base64.NO_WRAP);
            if (chunk.length > expected - written) throw new IOException("Download exceeds advertised size");
            output.write(chunk);
            written += chunk.length;
        }

        void close() throws IOException {
            output.close();
        }

        void discard() {
            try { close(); } catch (IOException ignored) {}
            file.delete();
        }
    }
}
