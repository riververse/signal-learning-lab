package io.github.riververse.reader;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Application;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.JsonReader;
import android.util.JsonToken;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import javax.net.ssl.HttpsURLConnection;

/** 阅读器更新。每个 Activity 持有一个实例，所有入口均由主线程调用。 */
final class UpdateCheck implements Application.ActivityLifecycleCallbacks {
    private static final String INDEX = "https://riververse.github.io/signal-learning-lab/start/android-latest.json";
    private static final String RELEASES = "https://github.com/riververse/signal-learning-lab/releases";
    private static final int MAX_BYTES = 16 * 1024;
    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable auto = () -> check(false);
    private boolean closed, resumed, running, manual;
    private Runnable pending;
    private AlertDialog dialog;
    private Thread worker;

    /** 在 onCreate 建立，监听自身窗口的前后台切换。退到后台时保留结果，回到阅读器再提示。 */
    UpdateCheck(Activity activity) {
        this.activity = activity;
        activity.getApplication().registerActivityLifecycleCallbacks(this);
    }

    /** explicit 为 true 表示读者主动要求立即查询。合并同时发起的查询，避免多次弹窗。 */
    void start(boolean explicit) {
        if (closed || activity.isFinishing()) return;
        main.removeCallbacks(auto);
        if (!explicit) {
            // 首次绘制优先，自动检查不会占用 WebView 首屏加载链路。
            if (!running) main.postDelayed(auto, 4500);
            return;
        }
        manual = true;
        toast("正在检查阅读器版本…");
        if (!running) check(true);
    }

    private void check(boolean explicit) {
        if (closed || running || activity.isFinishing()) return;
        running = true;
        pending = null;
        Context app = activity.getApplicationContext();
        worker = new Thread(() -> {
            try {
                // 读取本地设置、包信息以及联网全部放到工作线程。只有成功解析才记当天已检查。
                SharedPreferences prefs = app.getSharedPreferences("reader.updates", Context.MODE_PRIVATE);
                if (!explicit && LocalDate.now().toString().equals(prefs.getString("checked", ""))) {
                    main.post(() -> {
                        running = false;
                        // 在后台查缓存的瞬间若收到手动请求，仍须真正联网。
                        if (manual && !closed) check(true);
                    });
                    return;
                }
                PackageInfo installed = app.getPackageManager().getPackageInfo(app.getPackageName(), 0);
                long code = Build.VERSION.SDK_INT >= 28 ? installed.getLongVersionCode() : installed.versionCode;
                Release release = fetch();
                if (Thread.currentThread().isInterrupted()) return;
                prefs.edit().putString("checked", LocalDate.now().toString()).apply();
                main.post(() -> finish(release, code, installed.versionName));
            } catch (Exception error) {
                // 网络断开、错误响应和缺少字段都不能解释成“已是最新版本”。
                main.post(() -> finish(null, 0, ""));
            }
        }, "river-update");
        worker.start();
    }

    /** 仅访问固定 HTTPS 清单，拒绝重定向及超大响应。不发送用户、设备号、进度或本地地址。 */
    private static Release fetch() throws IOException {
        HttpsURLConnection conn = (HttpsURLConnection) new URL(INDEX).openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setUseCaches(false);
        conn.setRequestProperty("Accept", "application/json");
        conn.setRequestProperty("Cache-Control", "no-cache");
        conn.setConnectTimeout(5500);
        conn.setReadTimeout(5500);
        try {
            if (conn.getResponseCode() != 200 || conn.getContentLengthLong() > MAX_BYTES) {
                throw new IOException("无法读取发布清单");
            }
            try (InputStream stream = conn.getInputStream()) {
                return parse(stream);
            }
        } finally {
            conn.disconnect();
        }
    }

    /** 不信任响应头中声明的大小。读到上限即拒绝，检查 JSON 字段类型、重复键和尾部内容。 */
    static Release parse(InputStream stream) throws IOException {
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        byte[] buf = new byte[1024];
        int count;
        while ((count = stream.read(buf)) != -1) {
            if (Thread.currentThread().isInterrupted() || data.size() + count > MAX_BYTES) {
                throw new IOException("版本清单不可用");
            }
            data.write(buf, 0, count);
        }
        Map<String, String> fields = new HashMap<>();
        try (JsonReader input = new JsonReader(new InputStreamReader(
                new ByteArrayInputStream(data.toByteArray()), StandardCharsets.UTF_8))) {
            input.beginObject();
            while (input.hasNext()) {
                String key = input.nextName();
                if (fields.containsKey(key)) throw new IOException("版本清单字段重复");
                boolean integer = "versionCode".equals(key) || "size".equals(key);
                if (!integer && !"versionName".equals(key) && !"notes".equals(key) && !"sha256".equals(key)) {
                    input.skipValue();
                    continue;
                }
                if (input.peek() != (integer ? JsonToken.NUMBER : JsonToken.STRING)) {
                    throw new IOException("版本清单字段类型错误");
                }
                fields.put(key, input.nextString());
            }
            input.endObject();
            if (input.peek() != JsonToken.END_DOCUMENT) throw new IOException("版本清单包含额外内容");
        }
        return new Release(fields);
    }

    /** 只按 Android 内部版本号比较。显示版本仅能组成规范的固定 GitHub 路径，不使用远端 URL。 */
    static final class Release {
        final String name, notes, hash;
        final long code, size;

        Release(Map<String, String> fields) throws IOException {
            name = fields.getOrDefault("versionName", "");
            notes = fields.getOrDefault("notes", "").trim();
            hash = fields.getOrDefault("sha256", "");
            String version = fields.getOrDefault("versionCode", "");
            String bytes = fields.getOrDefault("size", "");
            if (!name.matches("(?:0|[1-9][0-9]{0,5})(?:\\.(?:0|[1-9][0-9]{0,5})){2}")
                    || !version.matches("[1-9][0-9]{0,9}") || !bytes.matches("[1-9][0-9]{0,9}")
                    || !hash.matches("[a-fA-F0-9]{64}") || notes.length() > 600) {
                throw new IOException("版本清单不完整");
            }
            code = Long.parseLong(version);
            size = Long.parseLong(bytes);
            if (code > Integer.MAX_VALUE) throw new IOException("版本号超出范围");
        }

        boolean newerThan(long installed) {
            return installed > 0 && code > installed;
        }

        String downloadUrl() {
            return RELEASES + "/download/river-android-v" + name + "/River-" + name + ".apk";
        }
    }

    private void finish(Release release, long installed, String name) {
        if (closed || activity.isFinishing()) return;
        running = false;
        boolean requested = manual;
        manual = false;
        if (release == null && requested) {
            pending = () -> show(new AlertDialog.Builder(activity)
                    .setTitle("暂时无法确认版本")
                    .setMessage("请检查网络后重试，也可以在 GitHub 发布页查看安装包。")
                    .setNegativeButton("取消", null)
                    .setNeutralButton("发布页", (d, i) -> open(RELEASES))
                    .setPositiveButton("重试", (d, i) -> start(true)));
        } else if (release != null && release.newerThan(installed)) {
            String size = String.format(Locale.ROOT, "%.1f MB", release.size / 1_000_000d);
            if (release.size < 100_000) size = (release.size + 999) / 1000 + " KB";
            String text = "当前 " + name + "　→　" + release.name + "（" + size + "）\n\n"
                    + (release.notes.isEmpty() ? "" : release.notes + "\n\n")
                    + "浏览器将打开 GitHub 下载地址。下载后请点开 APK 确认更新，无需卸载旧版本。\n\n"
                    + "发布方提供的 SHA-256\n" + release.hash;
            pending = () -> show(new AlertDialog.Builder(activity)
                    .setTitle("阅读器有新版本")
                    .setMessage(text)
                    .setNegativeButton("稍后", null)
                    .setNeutralButton("发布页", (d, i) -> open(RELEASES))
                    .setPositiveButton("下载更新", (d, i) -> open(release.downloadUrl())));
        } else if (release != null && requested) {
            pending = () -> toast("当前版本 " + name + "，暂无更新。");
        }
        deliver();
    }

    private void deliver() {
        if (!resumed || closed || activity.isFinishing() || activity.isDestroyed() || pending == null) return;
        Runnable result = pending;
        pending = null;
        result.run();
    }

    private void show(AlertDialog.Builder builder) {
        if (dialog != null) dialog.dismiss();
        dialog = builder.show();
    }

    private void open(String address) {
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(address))
                    .addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            toast("请先启用浏览器，再检查更新。");
        }
    }

    private void toast(String text) {
        Toast.makeText(activity.getApplicationContext(), text, Toast.LENGTH_SHORT).show();
    }

    /** 在 Activity 销毁时调用。取消尚未发出的查询，丢弃迟到的结果，不阻塞界面等待网络。 */
    void close() {
        if (closed) return;
        closed = true;
        activity.getApplication().unregisterActivityLifecycleCallbacks(this);
        main.removeCallbacksAndMessages(null);
        if (worker != null) worker.interrupt();
        if (dialog != null) dialog.dismiss();
        pending = null;
    }

    @Override public void onActivityResumed(Activity a) {
        if (a == activity) { resumed = true; deliver(); }
    }
    @Override public void onActivityPaused(Activity a) { if (a == activity) resumed = false; }
    @Override public void onActivityDestroyed(Activity a) { if (a == activity) close(); }
    @Override public void onActivityCreated(Activity a, Bundle b) {}
    @Override public void onActivityStarted(Activity a) {}
    @Override public void onActivityStopped(Activity a) {}
    @Override public void onActivitySaveInstanceState(Activity a, Bundle b) {}
}
