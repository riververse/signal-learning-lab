package io.github.riververse.reader;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.Insets;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.accessibility.AccessibilityNodeInfo;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.util.Collections;

/** 联网读本。所有正文、绘图和学习状态由同源网页管理，不注入脚本或原生接口。 */
public final class MainActivity extends Activity {
    private static final int PAPER = 0xfffbf9f2, INK = 0xff133c47, ACCENT = 0xff096b68;
    private static final int FULL = FrameLayout.LayoutParams.MATCH_PARENT;
    private static final int WRAP = FrameLayout.LayoutParams.WRAP_CONTENT;
    private FrameLayout root;
    private ReadingView web;
    private LinearLayout error;
    private TextView message;
    private TextView pullLabel;
    private ProgressBar progress;
    private String lastPage = RiverSites.HOME;
    private boolean failed;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(PAPER);
        setContentView(root);
        fitSystemBars();
        addReader();
        addOverlays();
        if (state != null && RiverSites.isInternal(state.getString("page"))) {
            lastPage = state.getString("page");
            Bundle history = state.getBundle("history");
            if (history != null && web.restoreState(history) != null) return;
        }
        web.loadUrl(lastPage);
    }

    /** 新版系统强制绘制到边缘。为状态栏、摄像孔、导航栏与输入法各预留一次空间。 */
    private void fitSystemBars() {
        if (Build.VERSION.SDK_INT < 30) return;
        getWindow().setDecorFitsSystemWindows(false);
        WindowInsetsController controls = getWindow().getInsetsController();
        if (controls != null) {
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            controls.setSystemBarsAppearance(light, light);
        }
        getWindow().setNavigationBarColor(PAPER);
        root.setOnApplyWindowInsetsListener((parent, insets) -> {
            Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            parent.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return WindowInsets.CONSUMED;
        });
        root.requestApplyInsets();
    }

    /** 只开启阅读器所需的脚本和站内本地记录。禁止从设备文件、内容提供者加载资源。 */
    @SuppressLint("SetJavaScriptEnabled")
    private void addReader() {
        web = new ReadingView();
        web.setBackgroundColor(PAPER);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setGeolocationEnabled(false);
        settings.setSafeBrowsingEnabled(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setUserAgentString(settings.getUserAgentString() + " RiverReader/1.0.0");
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new Navigation());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int percent) {
                if (view != web || progress == null) return;
                progress.setProgress(percent);
                progress.setVisibility(failed || percent == 100 ? View.GONE : View.VISIBLE);
            }
        });
        web.setDownloadListener((url, agent, disposition, type, size) -> {
            if (RiverSites.secureUrl(url) != null) {
                confirmBrowser(url, "在浏览器中下载文件？");
            } else if (url != null && (url.startsWith("blob:") || url.startsWith("data:"))) {
                confirmBrowser(currentPage(), "请在浏览器里重新设置实验条件并导出。打开这节课？");
            }
        });
        root.addView(web, 0, new FrameLayout.LayoutParams(FULL, FULL));
    }

    private int dp(int size) {
        return Math.round(size * getResources().getDisplayMetrics().density);
    }

    private TextView caption(String label, int sp) {
        TextView text = new TextView(this);
        text.setText(label);
        text.setTextSize(sp);
        text.setGravity(Gravity.CENTER);
        text.setTextColor(INK);
        return text;
    }

    private void addOverlays() {
        error = new LinearLayout(this);
        error.setOrientation(LinearLayout.VERTICAL);
        error.setBackgroundColor(PAPER);
        error.setGravity(Gravity.CENTER);
        error.setPadding(dp(24), 0, dp(24), 0);
        error.addView(caption("这页暂时打不开", 23));
        message = caption("", 16);
        message.setPadding(0, dp(12), 0, dp(20));
        error.addView(message);
        Button retry = new Button(this);
        retry.setText("重新加载");
        retry.setOnClickListener(v -> web.loadUrl(lastPage));
        error.addView(retry);
        Button home = new Button(this);
        home.setText("回到首页");
        home.setOnClickListener(v -> web.loadUrl(RiverSites.HOME));
        error.addView(home);
        error.setVisibility(View.GONE);
        root.addView(error, FULL, FULL);

        pullLabel = caption("下拉刷新", 14);
        GradientDrawable paper = new GradientDrawable();
        paper.setColor(PAPER);
        paper.setCornerRadius(dp(20));
        pullLabel.setBackground(paper);
        pullLabel.setElevation(dp(4));
        pullLabel.setPadding(dp(16), dp(8), dp(16), dp(8));
        pullLabel.setVisibility(View.GONE);
        root.addView(pullLabel, new FrameLayout.LayoutParams(WRAP, WRAP, Gravity.TOP | Gravity.CENTER_HORIZONTAL));
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setProgressTintList(ColorStateList.valueOf(ACCENT));
        progress.setProgressBackgroundTintList(ColorStateList.valueOf(PAPER));
        root.addView(progress, new FrameLayout.LayoutParams(FULL, dp(3), Gravity.TOP));
    }

    /** 下载必须二次确认，外部网页只在明确点击时交给系统。绝不转发内部文件地址或附加 Cookie。 */
    private void confirmBrowser(String address, String title) {
        URI url = RiverSites.secureUrl(address);
        if (url == null || isFinishing() || isDestroyed()) return;
        new AlertDialog.Builder(this).setTitle(title).setMessage(url.getHost())
                .setNegativeButton("取消", null).setPositiveButton("打开", (d, i) -> openBrowser(address)).show();
    }

    private void openBrowser(String address) {
        if (RiverSites.secureUrl(address) == null) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(address)).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            Toast.makeText(this, "请先启用浏览器", Toast.LENGTH_SHORT).show();
        }
    }

    /** 站内文章用片段定位，无完整加载事件。保存及导出时优先使用当前的完整地址。 */
    private String currentPage() {
        String address = web.getUrl();
        return !failed && RiverSites.isInternal(address) ? address : lastPage;
    }

    private void showError(String address, String text) {
        if (RiverSites.isInternal(address)) lastPage = address;
        failed = true;
        message.setText(text);
        progress.setVisibility(View.GONE);
        pullLabel.setVisibility(View.GONE);
        error.setVisibility(View.VISIBLE);
        web.setVisibility(View.INVISIBLE);
    }

    private final class Navigation extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            String address = request.getUrl().toString();
            if (RiverSites.isInternal(address)) return false;
            if (request.isForMainFrame() && request.hasGesture() && !request.isRedirect()) {
                openBrowser(address);
            }
            return true;
        }

        /** 同时约束脚本和图片等子资源。回调在工作线程，禁止操作界面。 */
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (RiverSites.isInternal(request.getUrl().toString())) return null;
            if (!request.isForMainFrame() && "data".equals(request.getUrl().getScheme())) return null;
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", Collections.emptyMap(),
                    new ByteArrayInputStream(new byte[0]));
        }

        @Override public void onPageStarted(WebView view, String address, Bitmap icon) {
            if (view != web) return;
            if (!RiverSites.isInternal(address)) {
                view.stopLoading();
                showError(lastPage, "该地址不属于站内课程。");
                return;
            }
            failed = false;
            lastPage = address;
            error.setVisibility(View.GONE);
            view.setVisibility(View.VISIBLE);
        }

        @Override public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError ssl) {
            handler.cancel();
            if (view == web && ssl.getUrl().equals(view.getUrl())) {
                showError(lastPage, "证书验证失败，请检查网络与手机日期。");
            }
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError reason) {
            if (view != web || !request.isForMainFrame()) return;
            showError(request.getUrl().toString(), reason.getErrorCode() == ERROR_FAILED_SSL_HANDSHAKE
                    ? "无法建立安全连接，请检查网络与系统时间。" : "请检查网络连接，再试一次。");
        }

        @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (view != web || !request.isForMainFrame()) return;
            showError(request.getUrl().toString(), response.getStatusCode() == 404
                    ? "课程地址可能已更新，请回首页查找。" : "网站暂时没有响应，请稍后重试。");
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view != web) return true;
            root.removeView(view);
            view.destroy();
            addReader();
            showError(lastPage, "页面进程已停止，请重新加载。");
            return true;
        }
    }

    /** 只有从页首开始、明显向下的单指拖动才刷新。缩放、横向滑动和中途滚到页首都不触发。 */
    private final class ReadingView extends WebView {
        private float downX, downY;
        private boolean pulling;

        ReadingView() { super(MainActivity.this); }

        @Override public boolean onTouchEvent(MotionEvent motion) {
            int action = motion.getActionMasked();
            if (action == MotionEvent.ACTION_DOWN) {
                downX = motion.getX();
                downY = motion.getY();
                pulling = !canScrollVertically(-1) && !failed;
            }
            float dy = motion.getY() - downY;
            if (motion.getPointerCount() != 1 || dy < -dp(8)
                    || Math.abs(motion.getX() - downX) > dp(30)) pulling = false;
            boolean ready = pulling && dy >= dp(112);
            if (action == MotionEvent.ACTION_MOVE && pulling && dy > dp(28)) {
                pullLabel.setTranslationY(Math.min(dp(52), dy / 3));
                pullLabel.setText(ready ? "松开刷新" : "下拉刷新");
                pullLabel.setVisibility(VISIBLE);
            } else {
                pullLabel.setVisibility(GONE);
            }
            boolean handled = super.onTouchEvent(motion);
            if (action == MotionEvent.ACTION_UP && ready) reload();
            return handled;
        }

        @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo node) {
            super.onInitializeAccessibilityNodeInfo(node);
            node.addAction(new AccessibilityNodeInfo.AccessibilityAction(android.R.id.button1, "刷新课程"));
        }

        @Override public boolean performAccessibilityAction(int action, Bundle args) {
            if (action == android.R.id.button1) {
                reload();
                return true;
            }
            return super.performAccessibilityAction(action, args);
        }
    }

    @Override public boolean onKeyShortcut(int key, KeyEvent event) {
        if (key != KeyEvent.KEYCODE_R || !event.isCtrlPressed()) return super.onKeyShortcut(key, event);
        if (failed) web.loadUrl(lastPage);
        else web.reload();
        return true;
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        state.putString("page", currentPage());
        if (!failed) {
            Bundle history = new Bundle();
            if (web.saveState(history) != null) state.putBundle("history", history);
        }
        super.onSaveInstanceState(state);
    }

    @Override protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override protected void onDestroy() {
        root.removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
