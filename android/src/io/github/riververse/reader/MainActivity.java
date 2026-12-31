package io.github.riververse.reader;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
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
import android.view.inputmethod.InputMethodManager;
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
import java.io.IOException;
import java.io.OutputStream;
import java.net.URI;
import java.util.Collections;

/**
 * 联网阅读器。先让系统画出原生封面，再启动 WebView。页面、同源书签及学习记录仍由网站管理。
 * 不暴露 JavascriptInterface。仅在用户明确点击“下载公钥文件”后读取固定三项登记字段。
 */
public final class MainActivity extends Activity {
    private static final int FULL = FrameLayout.LayoutParams.MATCH_PARENT;
    private static final int WRAP = FrameLayout.LayoutParams.WRAP_CONTENT;
    private static final int SLOW_MS = 3500, TIMEOUT_MS = 15000;
    private static final int SAVE_DEVICE = 0x5244;

    // 兼容旧版 WebView 的 ES5 表达式，只返回布尔值。导航刚提交时 body 可能仍未排版。
    private static final String HAS_CONTENT = "(function(){var b=document.body;"
            + "if(!b||!b.getClientRects().length||!Math.max(b.offsetHeight,document.documentElement.scrollHeight))return false;"
            + "var s=getComputedStyle(b),r=getComputedStyle(document.documentElement);"
            + "if(s.visibility==='hidden'||s.opacity==='0'||r.visibility==='hidden'||r.opacity==='0')return false;"
            + "var box=document.querySelector('#shell #scroll');if(box){"
            + "var error=box.querySelector('.pk-fallback:not([hidden])');"
            + "if(error&&error.getClientRects().length)return true;"
            + "if(box.getAttribute('aria-busy')==='true')return false;"
            + "var host=box.querySelector('[data-page]');"
            + "if(!host||!host.firstElementChild||host.offsetHeight<1||host.offsetWidth<1)return false;"
            + "return !!host.querySelector('p,h1,h2,h3,button,input,[data-block],canvas,svg,img');}"
            + "if((b.innerText||'').trim().length>2)return true;"
            + "var p=b.querySelector('canvas,svg[role=img],img');"
            + "return !!p&&p.offsetWidth>20&&p.offsetHeight>20;})()";
    // WebView 自身不一定滚动。四页用 #scroll 作滚动容器，回到顶部之前不可下拉。
    private static final String CAN_REFRESH = "(function(){var e=document.activeElement,"
            + "s=document.getElementById('scroll'),sel=window.getSelection(),"
            + "m=document.querySelectorAll('dialog[open],[aria-modal=true],#overlay:not([hidden]),"
            + "details.fd-pick[open],details.rr-menu[open],details[data-menu][open],details.function-menu[open]');"
            + "if(window.scrollY>0||(s&&s.scrollTop>0)||(sel&&!sel.isCollapsed))return false;"
            + "for(var i=0;i<m.length;i++)if(m[i].getClientRects().length)return false;"
            + "return !e||(!e.isContentEditable&&!/^(TEXTAREA|INPUT|SELECT)$/.test(e.tagName));})()";
    // 只关闭可见的临时层，不改变正文里普通推导、周目录和用户主动展开的说明。
    private static final String CLOSE_DIALOG = "(function(){var m=window.RiverMobile,"
            + "o=document.getElementById('overlay'),a=document.querySelectorAll('dialog[open]'),i,d,b;"
            + "for(i=a.length-1;i>=0;i--){d=a[i];if(!d.getClientRects().length||!d.close)continue;"
            + "if(d.dispatchEvent(new Event('cancel',{cancelable:true}))&&d.open)d.close();return true;}"
            + "if(o&&!o.hidden&&o.getClientRects().length&&m&&m.back)return m.back()===true;"
            + "a=document.querySelectorAll('details.fd-pick[open],details.rr-menu[open],"
            + "details[data-menu][open],details.function-menu[open]');"
            + "for(i=a.length-1;i>=0;i--){d=a[i];if(!d.getClientRects().length)continue;"
            + "d.open=false;b=d.querySelector('summary');if(b)b.focus({preventScroll:true});return true;}"
            + "return !!(m&&m.back&&m.back()===true);})()";
    // 使用短白名单串。浏览器只序列化公开字段并先排除旧目标，Java 再独立验证内容。
    private static final String PUBLIC_DEVICE = "(function(){var r=window.RiverSync,s=r&&r.status(),"
            + "p=s&&s.available&&s.registration;if(!p||typeof p.publicKey!=='string'||p.publicKey.length!==124"
            + "||!/^[0-9a-f]{32}$/.test(p.deviceId)||!/^[0-9a-f]{16}$/.test(p.target))return null;"
            + "return p.deviceId+'.'+p.publicKey.split('/').join('_')+'.'+p.target;})()";

    private FrameLayout root;
    private ReadingView web;
    private ReadingCover cover;
    private TextView pullLabel;
    private final GradientDrawable pullSurface = new GradientDrawable();
    private ProgressBar progress;
    private UpdateCheck updateCheck;
    // 只保存经过本机通知票据验证的目标。渲染器就绪并回到前台后再消费。
    private String pendingNotice;
    private BundledPages bundled;
    private volatile String lastPage = RiverSites.HOME;
    private byte[] exportData;
    private boolean failed, loading, foreground, checking, refreshing;
    private boolean darkBars;
    // 主导航每次变化都有独立批次。旧文档的回调不能关闭下一篇的封面，也不能误刷其输入。
    private long generation, interactions, backRequest;
    private boolean committed, resetHistory;
    private int checkDelay;
    private boolean probeRequested;
    private final Runnable backgroundCheck = () -> {
        if (foreground && !failed && !loading && bundled != null && lastPage.startsWith(RiverSites.START)) {
            bundled.checkAfterPaint();
        }
    };

    @Override protected void onCreate(Bundle state) {
        ReaderTrace.mark("start");
        super.onCreate(state);
        probeRequested = requestProbe(getIntent());
        root = new FrameLayout(this);
        setContentView(root);
        fitSystemBars();
        if (state != null && RiverSites.isInternal(state.getString("page"))) {
            lastPage = state.getString("page");
        }
        updateCheck = new UpdateCheck(this);
        pendingNotice = ReminderStore.consume(this, getIntent());
        if (pendingNotice == null && state != null) pendingNotice = state.getString("notice");
        addOverlays();
        applyTheme((getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES);
        // 视图第一次完成布局后再排入下一次主线程任务，避免 WebView 冷启动挡住首帧。
        root.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
            @Override public boolean onPreDraw() {
                root.getViewTreeObserver().removeOnPreDrawListener(this);
                root.post(() -> {
                    if (isFinishing() || isDestroyed()) return;
                    ReaderTrace.mark("cover");
                    bundled = new BundledPages(getApplicationContext());
                    bundled.prepareLocal();
                    // 冷启动直接加载正文，避免先打开今日再跳转。原生面板需要有可返回的底页。
                    if (!noticeContent(pendingNotice)) openPage(lastPage);
                    routeNotice();
                    // 校对持久作业会跨进程询问系统，先把 WebView 首帧的主线程时间留给排版。
                    root.postDelayed(() -> {
                        if (!isFinishing() && !isDestroyed()) ReminderJob.repair(MainActivity.this, false);
                    }, 1800);
                });
                return true;
            }
        });
    }

    /** 仅限由专门动作启动的隔离性能包。正常启动、切换应用和普通测试版均不自动触碰控件。 */
    private static boolean requestProbe(Intent intent) {
        return ReaderBuild.ISOLATED && ReaderBuild.MEASURE && !ReaderBuild.WEB_DEBUG
                && ReaderBuild.ORIGIN.isEmpty() && intent != null
                && "io.github.riververse.reader.isolated.PROBE".equals(intent.getAction());
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        probeRequested = requestProbe(intent);
        String target = ReminderStore.consume(this, intent);
        if (target == null) return;
        pendingNotice = target;
        // Android 可能先派发新 Intent 再恢复 Activity，此时交给 onResume 处理。
        routeNotice();
    }

    /** 原生提醒面板沿用读本的日夜选择。 */
    boolean isReaderDark() { return darkBars; }

    private static boolean noticeContent(String target) {
        return RiverSites.isInternal(target) && !RiverSites.CHECK_UPDATE.equals(target)
                && !RiverSites.REMINDERS.equals(target);
    }

    /**
     * 目标只由 ReminderStore 从本机期号生成，不接受外部传入的 URL 或 Javascript。
     * 热启动的同页导航交给读本的 hashchange 处理，避免重建 WebView 导致阅读位置丢失。
     */
    private void routeNotice() {
        if (pendingNotice == null || bundled == null || !foreground || isFinishing() || isDestroyed()) return;
        String target = pendingNotice;
        pendingNotice = null;
        ReminderSettings.onDestroy(this);
        updateCheck.leavePanel();
        if (RiverSites.REMINDERS.equals(target)) ReminderSettings.show(this);
        else if (RiverSites.CHECK_UPDATE.equals(target)) updateCheck.start();
        else if (noticeContent(target)) {
            resetHistory = false;
            if (web != null && !failed && !loading && RiverSites.sameDocument(web.getUrl(), target)
                    && !target.equals(web.getUrl())) {
                lastPage = target;
                web.loadUrl(target);
            } else openPage(target);
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(code, permissions, grants);
        if (code == ReminderStore.PERMISSION) ReminderSettings.onResume(this);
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
        root.setOnApplyWindowInsetsListener((parent, insets) -> {
            Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            parent.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return WindowInsets.CONSUMED;
        });
        root.requestApplyInsets();
    }

    /** 第一帧及轻点后只读取主题位。随身读本使用日夜两种固定底色，系统栏也保持相应对比度。 */
    private final Runnable inspectTheme = () -> {
        if (!foreground || failed || loading || web == null) return;
        final ReadingView target = web;
        final long ticket = generation;
        target.evaluateJavascript("document.documentElement.classList.contains('dark')", value -> {
            if (web != target || ticket != generation || failed || !foreground) return;
            boolean dark = "true".equals(value);
            if (dark != darkBars) applyTheme(dark);
        });
    };

    /** 首帧采用系统明暗，网页就绪后按读本偏好统一切换原生底色、状态栏图标与恢复层。 */
    private void applyTheme(boolean dark) {
        darkBars = dark;
        updateCheck.setDark(dark);
        int color = getColor(dark ? R.color.night_paper : R.color.paper);
        int accent = getColor(dark ? R.color.night_accent : R.color.river_accent);
        root.setBackgroundColor(color);
        if (web != null) web.setBackgroundColor(color);
        cover.applyTheme(dark, color, accent);
        pullLabel.setTextColor(dark ? 0xfff4f6fb : 0xff14171e);
        pullSurface.setColor(color);
        progress.setProgressTintList(ColorStateList.valueOf(accent));
        progress.setProgressBackgroundTintList(ColorStateList.valueOf(color));
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controls = getWindow().getInsetsController();
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (controls != null) controls.setSystemBarsAppearance(dark ? 0 : light, light);
        } else {
            View decor = getWindow().getDecorView();
            int appearance = decor.getSystemUiVisibility();
            int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            decor.setSystemUiVisibility(dark ? appearance & ~light : appearance | light);
        }
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
    }

    private void scheduleTheme() {
        root.removeCallbacks(inspectTheme);
        root.postDelayed(inspectTheme, 150);
    }

    /** 只开启阅读器所需的脚本和站内本地记录。禁止从设备文件、内容提供者加载资源。 */
    @SuppressLint("SetJavaScriptEnabled")
    private void addReader() {
        if (ReaderBuild.WEB_DEBUG && ReaderBuild.ISOLATED) WebView.setWebContentsDebuggingEnabled(true);
        web = new ReadingView();
        web.setBackgroundColor(getColor(darkBars ? R.color.night_paper : R.color.paper));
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
        settings.setUserAgentString(settings.getUserAgentString() + " RiverReader/" + versionName()
                + " RiverDeviceExport/1");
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
        ReaderTrace.mark("web_ready");
    }

    private int dp(int size) {
        return Math.round(size * getResources().getDisplayMetrics().density);
    }

    private TextView caption(String label, int sp) {
        TextView text = new TextView(this);
        text.setText(label);
        text.setTextSize(sp);
        text.setGravity(Gravity.CENTER);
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
                v -> openBrowser(currentPage()), v -> updateCheck.start());
        root.addView(cover, FULL, FULL);
        pullLabel = caption("下拉检查课件更新", 14);
        pullSurface.setCornerRadius(dp(20));
        pullLabel.setBackground(pullSurface);
        pullLabel.setElevation(dp(4));
        pullLabel.setPadding(dp(16), dp(8), dp(16), dp(8));
        pullLabel.setVisibility(View.GONE);
        root.addView(pullLabel, new FrameLayout.LayoutParams(WRAP, WRAP, Gravity.TOP | Gravity.CENTER_HORIZONTAL));
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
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
        if (ReaderBuild.ISOLATED) {
            toast("隔离测试包只打开内置课件，不访问外部网站。");
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(address)).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            Toast.makeText(this, "请先启用浏览器", Toast.LENGTH_SHORT).show();
        }
    }

    private void toast(String message) {
        Toast.makeText(getApplicationContext(), message, Toast.LENGTH_SHORT).show();
    }

    /** 只接受站内主框架的明确点击。调用系统“另存为”前先校验本次读取的公开登记信息。 */
    private void exportRegistration() {
        if (exportData != null || loading || failed || web == null || !foreground
                || !ReaderPolicy.learningPage(currentPage())) return;
        final ReadingView target = web;
        final long ticket = generation;
        target.evaluateJavascript(PUBLIC_DEVICE, result -> {
            if (web != target || ticket != generation || !foreground || exportData != null
                    || !ReaderPolicy.learningPage(currentPage())) return;
            exportData = ReaderPolicy.registration(result);
            if (exportData == null) {
                toast("登记信息不可用，请先核对中转目标并在本机生成公钥。");
                return;
            }
            try {
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json").putExtra(Intent.EXTRA_TITLE, "river-device.json");
                startActivityForResult(save, SAVE_DEVICE);
            } catch (ActivityNotFoundException | SecurityException unavailable) {
                exportData = null;
                toast("请启用系统文件选择器，或复制本机登记信息。");
            }
        });
    }

    /** 仅写本次选择的新文件。取消或进程被回收后不复用过期登记内容，也不读取用户文件。 */
    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != SAVE_DEVICE) return;
        final byte[] bytes = exportData;
        exportData = null;
        if (resultCode != RESULT_OK) return;
        Uri file = data == null ? null : data.getData();
        if (bytes == null || file == null || !"content".equals(file.getScheme())) {
            toast("未保存，请重新导出设备公钥。");
            return;
        }
        new Thread(() -> {
            try {
                try (OutputStream stream = getContentResolver().openOutputStream(file, "wt")) {
                    if (stream == null) throw new IOException();
                    stream.write(bytes);
                }
                runOnUiThread(() -> toast("已保存本应用的设备公钥。"));
            } catch (IOException | RuntimeException unavailable) {
                runOnUiThread(() -> toast("无法保存，请换一个本机位置重试。"));
            }
        }, "river-device-export").start();
    }

    /** 站内文章用片段定位，无完整加载事件。保存及导出时优先使用当前的完整地址。 */
    private String currentPage() {
        String address = !failed && !loading && web != null ? web.getUrl() : null;
        return RiverSites.isInternal(address) ? address : lastPage;
    }

    private final Runnable slow = () -> {
        if (loading) {
            if (bundled != null && bundled.localFailure()) {
                cover.show("课件暂时不可用", "本地课件缺失或校验失败。请重试或回到随身读本。", true);
            } else if (committed || lastPage.startsWith(RiverSites.START)) {
                cover.show("正在排版", "本页仍在准备。可以继续等待，或先回到随身读本。", true);
            } else cover.show("仍在载入", "联网资料响应较慢。可以继续等待，或先回到随身读本。", true);
        }
    };
    private final Runnable timeout = () -> {
        if (loading) showError(lastPage, bundled != null && bundled.localFailure()
                ? "本地课件缺失或校验失败。请重试，或回到随身读本。"
                : committed ? "正文尚未显示，请重试或更新系统 WebView 组件。" : "页面加载超时，请检查网络后重试。");
    };
    private final Runnable inspect = this::checkFrame;

    /** 返回聊天、应用切到后台、页面重试时都撤下旧计时器，不能把后台停留计入网络超时。 */
    private void clearTimers() {
        root.removeCallbacks(slow);
        root.removeCallbacks(timeout);
        root.removeCallbacks(inspect);
        root.removeCallbacks(inspectTheme);
        root.removeCallbacks(backgroundCheck);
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
        checkDelay = 32;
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
                if (foreground) {
                    root.postDelayed(inspect, checkDelay);
                    checkDelay = Math.min(250,checkDelay * 2);
                }
                return;
            }
            ReaderTrace.mark("content");
            target.postVisualStateCallback(ticket, new WebView.VisualStateCallback() {
                @Override public void onComplete(long id) {
                    if (id != generation || target != web || !loading) return;
                    checking = false;
                    if (!foreground) return;
                    if (resetHistory && RiverSites.sameDocument(lastPage, RiverSites.HOME)) {
                        target.clearHistory();
                        resetHistory = false;
                    }
                    // 仍保持 loading 状态直至实际撤下遮罩。切后台若打断了这一帧，恢复时重新检查，
                    // 不会把“网页可绘制”误当成“用户已看见”，也不会把封面永久留在前台。
                    checking = true;
                    target.postOnAnimation(() -> {
                        if (id != generation || target != web || failed || !foreground) return;
                        loading = checking = false;
                        clearTimers();
                        target.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
                        cover.setVisibility(View.GONE);
                        ReaderTrace.mark("visible");
                        scheduleTheme();
                        root.postDelayed(backgroundCheck, 1800);
                        if (probeRequested) {
                            probeRequested = false;
                            target.postOnAnimation(() -> {
                                if (id == generation && target == web && foreground && !failed)
                                    ReaderTrace.probe(target);
                            });
                        }
                    });
                }
            });
        });
    }

    private void showError(String address, String text) {
        ReaderTrace.mark("failure");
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
            if (ReaderPolicy.EXPORT.equals(address)) {
                if (clicked) exportRegistration();
                return true;
            }
            if (RiverSites.CHECK_UPDATE.equals(address)) {
                if (clicked && RiverSites.isInternal(view.getUrl())) updateCheck.start();
                return true;
            }
            if (RiverSites.REMINDERS.equals(address)) {
                if (clicked && RiverSites.isInternal(view.getUrl())) ReminderSettings.show(MainActivity.this);
                return true;
            }
            // 离线日报的返回按钮恢复原阅读栈，保留进入前的栏目与滚动位置。冷启动无历史才回到今日。
            if (RiverSites.radarBack(view.getUrl(), address, ReaderBuild.ISOLATED)) {
                if (clicked && "GET".equals(request.getMethod())) {
                    if (view.canGoBack()) view.goBack();
                    else goHome();
                }
                return true;
            }
            if (RiverSites.isInternal(address)) return false;
            // ChatGPT 等外部资料由系统接管，不让 WebView 离开站内域，也不通过脚本自动发送问题。
            if (clicked) {
                if (ReaderBuild.ISOLATED) toast("隔离测试包不打开联网资料。");
                else confirmBrowser(address, "用系统浏览器打开站外资料？");
            }
            return true;
        }

        /** 同源资源优先使用完整快照；隔离包缺资源直接失败，只有明确配置的测试中转可以联网。 */
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String address = request.getUrl().toString();
            if (ReaderPolicy.relay(lastPage, address, request.getMethod(),
                    request.isForMainFrame(), request.isRedirect())) return null;
            if (RiverSites.isInternal(address) && "GET".equals(request.getMethod())
                    && !ReaderPolicy.EXPORT.equals(address)) {
                WebResourceResponse local = bundled.response(request);
                if (local != null || !ReaderBuild.ISOLATED) return local;
            }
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
                ReaderTrace.mark("committed");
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
            showError(lastPage, bundled.localFailure() ? "本地课件缺失或校验失败。请重新打开读本。"
                    : ReaderBuild.ISOLATED ? "这是联网资料，隔离测试包仅提供内置课件。"
                    : response.getStatusCode() == 404
                    ? "课程地址可能已更新，请回到快速阅读查找。" : "网站暂时没有响应，请稍后重试。");
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view == web) {
                ReaderTrace.mark("renderer_gone");
                disposeReader();
                showError(lastPage, detail.didCrash()
                        ? "网页渲染进程意外退出。请重新载入，若反复出现请更新系统 WebView。"
                        : "系统已回收网页进程。请重新载入以恢复本机最近保存的位置。");
            }
            return true;
        }
    }

    /** 只检查、暂存并报告结果。更新就绪也不会刷新用户正在阅读或编辑的页面。 */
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
                toast("请返回随身读本检查课件更新。");
                return;
            }
            if (!ReaderBuild.ISOLATED) toast("正在检查课程更新…");
            bundled.refresh(result -> runOnUiThread(() -> {
                if (ticket != generation || target != web) return;
                refreshing = false;
                if (!foreground || actions != interactions || !page.equals(currentPage())) return;
                toast(result.message);
            }));
        });
    }

    /** 只有从页首开始、明显向下的单指拖动才刷新。缩放、横向滑动和中途滚到页首都不触发。 */
    private final class ReadingView extends WebView {
        private float downX, downY;
        private boolean pulling, approved;
        private long touch;

        ReadingView() { super(MainActivity.this); }

        /** 在按下时记住真实触点，避免滑块拖动后手指落在空白区而误判成下拉。 */
        private void startPull(MotionEvent motion) {
            final long ticket = ++touch;
            approved = false;
            downX = motion.getX();
            downY = motion.getY();
            pulling = downY <= dp(72) && !canScrollVertically(-1) && !failed && !loading && !refreshing;
            if (!pulling || getWidth() <= 0) return;
            String hit = "(function(){var v=window.visualViewport,w=v?v.width:innerWidth,"
                    + "n=document.elementFromPoint(" + (downX / getWidth()) + "*w,"
                    + (downY / getWidth()) + "*w);"
                    + "if((v&&v.scale>1.01)||!n||!n.closest||n.closest('input,button,select,textarea,label,a,"
                    + "svg,canvas,summary,[role=slider],[role=button],[contenteditable],[data-no-refresh]'))return false;"
                    + "for(;n;n=n.parentElement)if(n.scrollTop>0||n.scrollWidth>n.clientWidth+2&&"
                    + "/(auto|scroll)/.test(getComputedStyle(n).overflowX))return false;return true;})()";
            evaluateJavascript(CAN_REFRESH + "&&" + hit, result -> {
                if (ticket == touch && pulling) approved = "true".equals(result);
            });
        }

        @Override public boolean onTouchEvent(MotionEvent motion) {
            int action = motion.getActionMasked();
            if (action == MotionEvent.ACTION_DOWN) {
                ReaderTrace.mark("tap");
                interactions++;
                startPull(motion);
            }
            float dy = motion.getY() - downY;
            if (motion.getPointerCount() != 1 || dy < -dp(8)
                    || Math.abs(motion.getX() - downX) > dp(30) || canScrollVertically(-1)
                    || action == MotionEvent.ACTION_CANCEL) pulling = false;
            boolean ready = pulling && approved && dy >= dp(112);
            if (action == MotionEvent.ACTION_MOVE && pulling && approved && dy > dp(28)) {
                pullLabel.setTranslationY(Math.min(dp(52), dy / 3));
                pullLabel.setText(ready ? "松开检查课件更新" : "下拉检查课件更新");
                pullLabel.setVisibility(VISIBLE);
            } else {
                pullLabel.setVisibility(GONE);
            }
            boolean handled = super.onTouchEvent(motion);
            if (action == MotionEvent.ACTION_UP) pulling = false;
            if (action == MotionEvent.ACTION_UP && Math.abs(dy)<dp(8)
                    && Math.abs(motion.getX()-downX)<dp(8)) scheduleTheme();
            if (action == MotionEvent.ACTION_UP && ready) refreshCourse();
            return handled;
        }

        @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo node) {
            super.onInitializeAccessibilityNodeInfo(node);
            node.addAction(new AccessibilityNodeInfo.AccessibilityAction(android.R.id.button1, "检查课件更新"));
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
        if (Build.VERSION.SDK_INT >= 30 && root.getRootWindowInsets() != null
                && root.getRootWindowInsets().isVisible(WindowInsets.Type.ime())) {
            InputMethodManager input = getSystemService(InputMethodManager.class);
            if (input != null && input.hideSoftInputFromWindow(root.getWindowToken(), 0)) return;
        }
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
        if (pendingNotice != null) state.putString("notice", pendingNotice);
        super.onSaveInstanceState(state);
    }

    @Override protected void onPause() {
        ReaderTrace.mark("paused");
        foreground = false;
        clearTimers();
        interactions++;
        if (loading) {
            generation++;
            checking = false;
        }
        if (web != null) {
            if (ReaderPolicy.learningPage(currentPage()))
                web.evaluateJavascript("document.dispatchEvent(new Event('river-native-pause'))", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        ReaderTrace.mark("resumed");
        foreground = true;
        ReminderSettings.onResume(this);
        if (web != null) {
            web.onResume();
            scheduleTheme();
            if (ReaderPolicy.learningPage(currentPage()))
                web.evaluateJavascript("document.dispatchEvent(new Event('river-native-resume'))", null);
            if (!loading && !failed) {
                root.postDelayed(backgroundCheck, 1800);
                if (probeRequested) {
                    probeRequested = false;
                    ReadingView current = web;
                    web.postOnAnimation(() -> {
                        if (foreground && current == web && !loading && !failed) ReaderTrace.probe(current);
                    });
                }
            }
        }
        if (loading) {
            armTimers();
            if (committed) checkFrame();
        }
        routeNotice();
    }

    @Override protected void onDestroy() {
        generation++;
        clearTimers();
        ReminderSettings.onDestroy(this);
        updateCheck.close();
        disposeReader();
        super.onDestroy();
    }
}
