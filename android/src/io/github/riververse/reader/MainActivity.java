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
import android.view.ViewTreeObserver;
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
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.util.Collections;

/**
 * 联网阅读器。先让系统画出原生封面，再启动 WebView。页面、同源书签及学习记录仍由网站管理。
 * 不暴露 JavascriptInterface。仅检查网页能否显示、是否正在编辑，不向原生返回页面文字。
 */
public final class MainActivity extends Activity {
    private static final int PAPER = 0xfffbf9f2, INK = 0xff133c47, ACCENT = 0xff096b68;
    private static final int FULL = FrameLayout.LayoutParams.MATCH_PARENT;
    private static final int WRAP = FrameLayout.LayoutParams.WRAP_CONTENT;
    private static final int SLOW_MS = 3500, TIMEOUT_MS = 15000;

    // 兼容旧版 WebView 的 ES5 表达式，只返回布尔值。导航刚提交时 body 可能仍未排版。
    private static final String HAS_CONTENT = "(function(){var b=document.body;"
            + "if(!b||!b.getClientRects().length||!Math.max(b.offsetHeight,document.documentElement.scrollHeight))return false;"
            + "var s=getComputedStyle(b),r=getComputedStyle(document.documentElement);"
            + "if(s.visibility==='hidden'||s.opacity==='0'||r.visibility==='hidden'||r.opacity==='0')return false;"
            + "if((b.innerText||'').trim().length>2)return true;"
            + "var p=b.querySelector('canvas,svg[role=img],img');"
            + "return !!p&&p.offsetWidth>20&&p.offsetHeight>20;})()";
    // 已经关闭的对话框仍可能带着 aria-modal。只在它实际占据屏幕时拦截刷新。
    private static final String CAN_REFRESH = "(function(){var e=document.activeElement,"
            + "m=document.querySelectorAll('dialog[open],[aria-modal=true]');"
            + "for(var i=0;i<m.length;i++)if(m[i].getClientRects().length)return false;"
            + "return !e||(!e.isContentEditable&&!/^(TEXTAREA|INPUT|SELECT)$/.test(e.tagName));})()";
    // 返回键先关最上层弹窗，触发页面自身的 close 处理以保留提问草稿，尊重网页取消关闭的决定。
    private static final String CLOSE_DIALOG = "(function(){var all=document.querySelectorAll('dialog[open]'),"
            + "d=all[all.length-1];if(!d||!d.close)return false;"
            + "if(d.dispatchEvent(new Event('cancel',{cancelable:true}))&&d.open)d.close();return true;})()";

    private FrameLayout root;
    private ReadingView web;
    private ReadingCover cover;
    private TextView pullLabel;
    private ProgressBar progress;
    private UpdateCheck updateCheck;
    private BundledPages bundled;
    private String lastPage = RiverSites.HOME;
    private boolean failed, loading, foreground, checking, refreshing;
    // 主导航每次变化都有独立批次。旧文档的回调不能关闭下一篇的封面，也不能误刷其输入。
    private long generation, interactions, backRequest;
    private boolean committed, resetHistory;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(PAPER);
        setContentView(root);
        fitSystemBars();
        if (state != null && RiverSites.isInternal(state.getString("page"))) {
            lastPage = state.getString("page");
        }
        updateCheck = new UpdateCheck(this);
        addOverlays();
        // 视图第一次完成布局后再排入下一次主线程任务，避免 WebView 冷启动挡住首帧。
        root.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
            @Override public boolean onPreDraw() {
                root.getViewTreeObserver().removeOnPreDrawListener(this);
                root.post(() -> {
                    if (isFinishing() || isDestroyed()) return;
                    bundled = new BundledPages(getApplicationContext());
                    openPage(lastPage);
                    updateCheck.start(false);
                });
                return true;
            }
        });
    }

    /** 仅在恢复或用户主动重试时重建渲染器，避免系统组件损坏后反复崩溃。 */
    private void openPage(String address) {
        if (isFinishing() || isDestroyed()) return;
        if (!RiverSites.isInternal(address)) address = RiverSites.HOME;
        lastPage = address;
        try {
            // 恢复按钮可能只改动书签。WebView 不会为这样的跳转发起主文档回调。
            // 仅在从故障或超时页恢复时重建该视图，保证真正重载，不影响正常页内翻阅。
            if (web != null && RiverSites.sameDocument(web.getUrl(), address)
                    && !address.equals(web.getUrl())) disposeReader();
            if (web == null) addReader();
            begin(address);
            web.loadUrl(address);
        } catch (RuntimeException | LinkageError unavailable) {
            disposeReader();
            showError(address, "请更新或启用 Android System WebView 与 Chrome，再试一次。");
        }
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
        settings.setUserAgentString(settings.getUserAgentString() + " RiverReader/" + versionName());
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

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (android.content.pm.PackageManager.NameNotFoundException unavailable) {
            return "unknown";
        }
    }

    private void addOverlays() {
        cover = new ReadingCover(this, v -> openPage(lastPage), v -> goHome(),
                v -> openBrowser(currentPage()), v -> updateCheck.start(true));
        root.addView(cover, FULL, FULL);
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
        progress.setVisibility(View.GONE);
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
        String address = !failed && !loading && web != null ? web.getUrl() : null;
        return RiverSites.isInternal(address) ? address : lastPage;
    }

    private final Runnable slow = () -> {
        if (loading) cover.show("仍在载入", "网络较慢。可以继续等待，或先回到快速阅读。", true);
    };
    private final Runnable timeout = () -> {
        if (loading) showError(lastPage, "等待了 15 秒，仍未能显示正文。请重试或在浏览器中打开。");
    };
    private final Runnable inspect = this::checkFrame;

    /** 返回聊天、应用切到后台、页面重试时都撤下旧计时器，不能把后台停留计入网络超时。 */
    private void clearTimers() {
        root.removeCallbacks(slow);
        root.removeCallbacks(timeout);
        root.removeCallbacks(inspect);
    }

    private void armTimers() {
        clearTimers();
        if (!foreground) return;
        root.postDelayed(slow, SLOW_MS);
        root.postDelayed(timeout, TIMEOUT_MS);
    }

    /** 每个主文档一次。遮罩覆盖可见的 WebView，让渲染器在加载过程中正常布局。 */
    private void begin(String address) {
        generation++;
        lastPage = address;
        loading = true;
        failed = checking = refreshing = committed = false;
        web.setVisibility(View.VISIBLE);
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        pullLabel.setVisibility(View.GONE);
        if (cover.getVisibility() != View.VISIBLE) {
            cover.show("江河奔涌", "正在载入这一页…", false);
        } else {
            cover.show("江河奔涌", "正在打开读本…", false);
        }
        armTimers();
    }

    /** onPageCommitVisible 只保证旧画面已失效，下一帧仍可能是背景色。
     * 先等待可排版内容，再等合成器确认这一批 DOM 已可绘制；不等待图片与非必要脚本全部结束。
     */
    private void checkFrame() {
        if (!loading || !foreground || checking || web == null) return;
        checking = true;
        final long ticket = generation;
        final ReadingView target = web;
        target.evaluateJavascript(HAS_CONTENT, ready -> {
            if (ticket != generation || target != web || !loading) return;
            if (!"true".equals(ready)) {
                checking = false;
                if (foreground) root.postDelayed(inspect, 250);
                return;
            }
            target.postVisualStateCallback(ticket, new WebView.VisualStateCallback() {
                @Override public void onComplete(long id) {
                    if (id != generation || target != web || !loading) return;
                    checking = false;
                    if (!foreground) return;
                    loading = false;
                    if (resetHistory && RiverSites.sameDocument(lastPage, RiverSites.HOME)) {
                        target.clearHistory();
                        resetHistory = false;
                    }
                    clearTimers();
                    target.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
                    // 旧版系统没有可靠首帧指标。多保留一个绘制周期，防止背景色先闪一下。
                    target.postOnAnimation(() -> {
                        if (id == generation && target == web && !failed) cover.setVisibility(View.GONE);
                    });
                }
            });
        });
    }

    private void showError(String address, String text) {
        clearTimers();
        generation++;
        if (RiverSites.isInternal(address)) lastPage = address;
        failed = true;
        loading = checking = refreshing = false;
        progress.setVisibility(View.GONE);
        pullLabel.setVisibility(View.GONE);
        if (web != null) web.setVisibility(View.INVISIBLE);
        cover.show("这页暂时打不开", text, true);
    }

    /** 仅移除失效的渲染器，不清站点存储。重试会沿用上一篇的有效地址。 */
    private void disposeReader() {
        ReadingView old = web;
        web = null;
        if (old != null) {
            root.removeView(old);
            old.destroy();
        }
    }

    private final class Navigation extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (view != web) return true;
            String address = request.getUrl().toString();
            boolean clicked = request.isForMainFrame() && request.hasGesture() && !request.isRedirect();
            if (RiverSites.CHECK_UPDATE.equals(address)) {
                if (clicked) updateCheck.start(true);
                return true;
            }
            if (RiverSites.isInternal(address)) return false;
            // ChatGPT 等外部资料由系统接管，不让 WebView 离开站内域，也不通过脚本自动发送问题。
            if (clicked) openBrowser(address);
            return true;
        }

        /** 同源资源优先使用完整的启动快照，未收录的内容交由原网络请求。此处在工作线程执行。 */
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (RiverSites.isInternal(request.getUrl().toString())) return bundled.response(request);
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
            begin(address);
        }

        @Override public void doUpdateVisitedHistory(WebView view, String url, boolean reload) {
            if (view == web && !failed && RiverSites.isInternal(url)) lastPage = url;
        }

        @Override public void onPageCommitVisible(WebView view, String url) {
            if (view == web && RiverSites.sameDocument(url, lastPage)) {
                committed = true;
                checkFrame();
            }
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (view == web && RiverSites.sameDocument(url, lastPage)) {
                committed = true;
                checkFrame();
            }
        }

        @Override public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError ssl) {
            handler.cancel();
            if (view == web && RiverSites.sameDocument(ssl.getUrl(), lastPage)) {
                showError(lastPage, "证书验证失败，请检查网络与手机日期。");
            }
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError reason) {
            if (view != web || !request.isForMainFrame() || failed
                    || !RiverSites.sameDocument(request.getUrl().toString(), lastPage)) return;
            showError(lastPage, reason.getErrorCode() == ERROR_FAILED_SSL_HANDSHAKE
                    ? "无法建立安全连接，请检查网络与系统时间。" : "请检查网络连接，再试一次。");
        }

        @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (view != web || !request.isForMainFrame() || failed
                    || !RiverSites.sameDocument(request.getUrl().toString(), lastPage)) return;
            showError(lastPage, response.getStatusCode() == 404
                    ? "课程地址可能已更新，请回到快速阅读查找。" : "网站暂时没有响应，请稍后重试。");
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view == web) {
                disposeReader();
                showError(lastPage, "系统已回收网页进程。重新载入即可打开刚才的页面。");
            }
            return true;
        }
    }

    /** 刷新只作用于发起时的页面。等待在线校验时继续允许阅读，若有新交互则留到下次打开时更新。 */
    private void refreshCourse() {
        if (loading || failed || refreshing || web == null || !foreground) return;
        final ReadingView target = web;
        final long ticket = generation, actions = interactions;
        final String page = currentPage();
        refreshing = true;
        target.evaluateJavascript(CAN_REFRESH, allowed -> {
            if (ticket != generation || target != web) return;
            if (!"true".equals(allowed) || !foreground || actions != interactions) {
                refreshing = false;
                return;
            }
            if (!page.startsWith(RiverSites.START)) {
                refreshing = false;
                target.reload();
                return;
            }
            Toast.makeText(this, "正在检查课程更新…", Toast.LENGTH_SHORT).show();
            bundled.refresh(() -> runOnUiThread(() -> {
                if (ticket != generation || target != web) return;
                refreshing = false;
                if (!foreground || actions != interactions || !page.equals(currentPage())) return;
                target.evaluateJavascript(CAN_REFRESH, safe -> {
                    if (ticket == generation && target == web && foreground && actions == interactions
                            && page.equals(currentPage()) && "true".equals(safe)) target.reload();
                });
            }));
        });
    }

    /** 只有从页首开始、明显向下的单指拖动才刷新。缩放、横向滑动和中途滚到页首都不触发。 */
    private final class ReadingView extends WebView {
        private float downX, downY;
        private boolean pulling;

        ReadingView() { super(MainActivity.this); }

        @Override public boolean onTouchEvent(MotionEvent motion) {
            int action = motion.getActionMasked();
            if (action == MotionEvent.ACTION_DOWN) {
                interactions++;
                downX = motion.getX();
                downY = motion.getY();
                pulling = downY <= dp(72) && !canScrollVertically(-1) && !failed && !loading && !refreshing;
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
            if (action == MotionEvent.ACTION_UP && ready) refreshCourse();
            return handled;
        }

        @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo node) {
            super.onInitializeAccessibilityNodeInfo(node);
            node.addAction(new AccessibilityNodeInfo.AccessibilityAction(android.R.id.button1, "刷新课程"));
        }

        @Override public boolean performAccessibilityAction(int action, Bundle args) {
            if (action == android.R.id.button1) {
                refreshCourse();
                return true;
            }
            return super.performAccessibilityAction(action, args);
        }
    }

    @Override public boolean onKeyShortcut(int key, KeyEvent event) {
        if (key != KeyEvent.KEYCODE_R || !event.isCtrlPressed()) return super.onKeyShortcut(key, event);
        if (failed) openPage(lastPage);
        else refreshCourse();
        return true;
    }

    /** 快速阅读作为恢复落点，避免回到加载失败的地址后被困在两个页面之间。 */
    private void goHome() {
        resetHistory = true;
        openPage(RiverSites.HOME);
    }

    @Override public void onBackPressed() {
        if (failed || loading) {
            if (web != null) web.stopLoading();
            if (!RiverSites.sameDocument(lastPage, RiverSites.HOME)) goHome();
            else super.onBackPressed();
            return;
        }
        if (web == null) {
            super.onBackPressed();
            return;
        }
        final long request = ++backRequest, ticket = generation, actions = interactions;
        // 脚本线程繁忙时不能永久截住系统返回键。延时兜底与正常回调只有先到的一方能生效。
        Runnable navigate = () -> {
            if (request != backRequest || ticket != generation || actions != interactions || !foreground) return;
            backRequest++;
            if (web.canGoBack()) web.goBack();
            else if (!RiverSites.sameDocument(currentPage(), RiverSites.HOME)) goHome();
            else super.onBackPressed();
        };
        root.postDelayed(navigate, 650);
        web.evaluateJavascript(CLOSE_DIALOG, closed -> {
            root.removeCallbacks(navigate);
            if (!"true".equals(closed)) navigate.run();
        });
    }

    /** 只保留站内阅读地址，不把大体积 WebView 历史打包到系统状态，避免恢复到空白页面。 */
    @Override protected void onSaveInstanceState(Bundle state) {
        state.putString("page", currentPage());
        super.onSaveInstanceState(state);
    }

    @Override protected void onPause() {
        foreground = false;
        clearTimers();
        interactions++;
        if (loading) {
            generation++;
            checking = false;
        }
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        foreground = true;
        if (web != null) web.onResume();
        if (loading) {
            armTimers();
            if (committed) checkFrame();
        }
    }

    @Override protected void onDestroy() {
        generation++;
        clearTimers();
        updateCheck.close();
        disposeReader();
        super.onDestroy();
    }
}
