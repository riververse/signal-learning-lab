package io.github.riververse.reader;

import android.app.Activity;
import android.app.Application;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.JsonReader;
import android.util.JsonToken;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import javax.net.ssl.HttpsURLConnection;

import io.github.riververse.reader.UpdatePolicy.Release;
import io.github.riververse.reader.UpdatePolicy.Scenario;
import io.github.riververse.reader.UpdatePolicy.State;

/** 应用安装包更新。每个 Activity 持有一个实例，所有界面入口均由主线程调用。 */
final class UpdateCheck implements Application.ActivityLifecycleCallbacks {
    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean closed, resumed, running, dismissed, dark;
    private Runnable pending;
    private UpdatePanel dialog;
    private Thread worker;

    /** 在 onCreate 建立，退到后台时保留结果，回到阅读器再提示。 */
    UpdateCheck(Activity activity) {
        this.activity = activity;
        activity.getApplication().registerActivityLifecycleCallbacks(this);
    }

    void setDark(boolean value) { dark = value; }

    /** 用户点“检查更新”或版本通知时重新读取清单。自动检查只由授权后的后台任务负责。 */
    void start() {
        request(Scenario.CHECK);
    }

    private void request(Scenario scenario) {
        if (closed || activity.isFinishing()) return;
        dismissed = false;
        // 快速重复点击复用同一次检查。关闭等待面板后不再打断用户阅读。
        if (!running) check(scenario);
        if (!ReaderBuild.ISOLATED) {
            UpdatePanel progress = new UpdatePanel(activity, dark, "正在检查应用版本…");
            progress.detail("正在读取发布清单，不会刷新课程或修改学习进度。");
            progress.action("返回阅读", false, this::silence);
            progress.setOnCancelListener(d -> silence());
            show(progress);
        }
    }

    private void silence() {
        dismissed = true;
        pending = null;
    }

    /** 从其他通知进入课程前撤销前台提示，已发出的网络请求可自然结束。 */
    void leavePanel() {
        silence();
        if (dialog != null) dialog.dismiss();
    }

    private void check(Scenario scenario) {
        if (closed || running || activity.isFinishing()) return;
        running = true;
        pending = null;
        dismissed = false;
        Context app = activity.getApplicationContext();
        worker = new Thread(() -> {
            String name = "", stamp = "";
            try {
                // 本地设置、包信息和网络都在工作线程。失败不能覆盖上次成功的时间。
                SharedPreferences prefs = app.getSharedPreferences("reader.updates", Context.MODE_PRIVATE);
                PackageInfo installed = app.getPackageManager().getPackageInfo(app.getPackageName(), 0);
                long code = Build.VERSION.SDK_INT >= 28 ? installed.getLongVersionCode() : installed.versionCode;
                name = installed.versionName == null ? "" : installed.versionName;
                stamp = prefs.getString("lastSuccess", "");
                byte[] bytes = UpdatePolicy.load(ReaderBuild.ISOLATED, scenario, code, name, UpdateCheck::fetch);
                Release release = parse(bytes);
                if (Thread.currentThread().isInterrupted()) return;
                State state = release.compare(code, name);
                if (state != State.INVALID) {
                    LocalDateTime time = LocalDateTime.now();
                    stamp = time.format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm", Locale.ROOT));
                    prefs.edit().putString("lastSuccess", stamp).apply();
                }
                complete(name, stamp, state, release, scenario);
            } catch (Exception error) {
                // 网络断开、错误响应和缺少字段都不能解释成“已是最新版本”。
                complete(name, stamp, State.INVALID, null, scenario);
            }
        }, "river-update");
        worker.start();
    }

    /**
     * 供版本提醒的后台线程使用。同一解析器检查版本码、版本名、文件大小和摘要。
     * 没有新版返回 null，读取异常交给任务稍后重试。隔离版禁止访问发布渠道。
     */
    static Release availableVersion(Context app, Network network) throws IOException {
        if (ReaderBuild.ISOLATED) return null;
        try {
            PackageInfo installed = app.getPackageManager().getPackageInfo(app.getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= 28 ? installed.getLongVersionCode() : installed.versionCode;
            Release release = parse(fetch(network));
            State state = release.compare(code, installed.versionName);
            if (state == State.INVALID) throw new IOException("版本清单不匹配");
            return state == State.NEWER ? release : null;
        } catch (android.content.pm.PackageManager.NameNotFoundException | RuntimeException invalid) {
            throw new IOException("无法核对当前应用版本", invalid);
        }
    }

    /** 用户手动操作使用当前默认网络。 */
    private static byte[] fetch() throws IOException {
        return fetch(null);
    }

    /**
     * 后台任务优先走系统为本次调度分配的网络。仅访问固定 HTTPS 清单，拒绝重定向、
     * 超大响应，不发送账号、学习记录或配对凭据。
     */
    private static byte[] fetch(Network network) throws IOException {
        URL url = new URL(UpdatePolicy.INDEX);
        HttpsURLConnection conn = (HttpsURLConnection) (network == null
                ? url.openConnection() : network.openConnection(url));
        conn.setInstanceFollowRedirects(false);
        conn.setUseCaches(false);
        conn.setRequestProperty("Accept", "application/json");
        conn.setRequestProperty("Cache-Control", "no-cache");
        conn.setConnectTimeout(5500);
        conn.setReadTimeout(5500);
        try {
            if (conn.getResponseCode() != 200 || conn.getContentLengthLong() > UpdatePolicy.MAX_BYTES)
                throw new IOException("无法读取发布清单");
            try (InputStream stream = conn.getInputStream()) {
                return UpdatePolicy.readLimited(stream);
            }
        } finally {
            conn.disconnect();
        }
    }

    /** 仅取必需字段，校验类型、重复键和尾部内容。模拟清单与线上清单采用同一路径。 */
    static Release parse(byte[] data) throws IOException {
        if (data.length > UpdatePolicy.MAX_BYTES) throw new IOException("清单过大");
        Map<String, String> fields = new HashMap<>();
        try (JsonReader input = new JsonReader(new InputStreamReader(
                new ByteArrayInputStream(data), StandardCharsets.UTF_8))) {
            input.beginObject();
            while (input.hasNext()) {
                String key = input.nextName();
                if (fields.containsKey(key)) throw new IOException("版本清单字段重复");
                boolean integer = "versionCode".equals(key) || "size".equals(key);
                if (!integer && !"versionName".equals(key) && !"notes".equals(key) && !"sha256".equals(key)) {
                    input.skipValue();
                    continue;
                }
                if (input.peek() != (integer ? JsonToken.NUMBER : JsonToken.STRING))
                    throw new IOException("版本清单字段类型错误");
                fields.put(key, input.nextString());
            }
            input.endObject();
            if (input.peek() != JsonToken.END_DOCUMENT) throw new IOException("版本清单包含额外内容");
        }
        return new Release(fields);
    }

    private void complete(String name, String stamp, State state, Release release, Scenario scenario) {
        main.post(() -> {
            running = false;
            if (closed || dismissed || activity.isFinishing()) return;
            pending = () -> result(name, stamp, state, release, scenario);
            deliver();
        });
    }

    /** 每次手动检查都给出可停留查看的结果。没有可靠版本差时绝不出现下载按钮。 */
    private void result(String name, String stamp, State state, Release release, Scenario scenario) {
        boolean test = ReaderBuild.ISOLATED;
        String title;
        switch (state) {
            case CURRENT: title = test ? "与模拟版本一致" : "应用已是最新版本"; break;
            case AHEAD: title = "本机版本较新"; break;
            case NEWER: title = test ? "模拟发现新版本" : "发现新版本"; break;
            default: title = scenario == Scenario.OFFLINE ? "模拟检查失败" : "暂时无法确认版本";
        }
        UpdatePanel panel = new UpdatePanel(activity, dark, title);
        panel.detail("已安装  " + (name.isEmpty() ? "无法读取版本" : name));
        if (test) panel.notice("隔离测试包只读取本机模拟清单，未联网，不能升级到正式版。");
        if (state == State.INVALID) {
            if (scenario == Scenario.OFFLINE) panel.notice("模拟断网。点「重新检查」恢复本机检查。");
            else if (release != null) panel.notice("版本名称和版本码不一致，暂不提供下载。");
            else panel.notice(test ? "模拟清单不可用。请重新检查。"
                    : "未能读取有效的发布清单。请稍后重试，当前应用仍可使用。");
            if (!stamp.isEmpty()) panel.detail("上次检查成功  " + stamp);
        } else {
            if (state == State.NEWER) {
                String size = release.size < 100_000 ? (release.size + 999) / 1000 + " KB"
                        : String.format(Locale.ROOT, "%.1f MB", release.size / 1_000_000d);
                panel.notice(test ? "模拟版本  " + release.name : "可用版本  " + release.name + "  ·  " + size);
                if (!test) {
                    if (!release.notes.isEmpty()) panel.notice(release.notes);
                    panel.detail("从项目 GitHub 发布页下载。打开安装包，由系统确认更新，请保留旧应用和记录。");
                }
            } else if (state == State.AHEAD) {
                panel.notice("发布清单为 " + release.name + "，已保留本机较新的版本。");
            } else if (!test) {
                panel.notice("当前无需更新应用。要单独检查课件，请在读本页顶部下拉。");
            }
            panel.detail((test ? "本机演示时间  " : "检查时间  ") + stamp);
        }
        if (!test && state == State.NEWER) {
            panel.action("下载更新", true, () -> open(release.downloadUrl()));
            panel.action("稍后再说", false, null);
            panel.more("查看安装包校验值", () -> panel.digest(release.hash));
        } else {
            boolean retry = state == State.INVALID;
            panel.action(retry ? "重新检查" : "完成", true, retry ? this::start : null);
            panel.action(retry ? "返回阅读" : "重新检查", false, retry ? null : this::start);
            if (test) panel.more("其他演示情景", () -> {
                panel.action("模拟发现新版", false, () -> request(Scenario.AVAILABLE));
                panel.action("模拟检查失败", false, () -> request(Scenario.OFFLINE));
            });
        }
        show(panel);
    }

    private void deliver() {
        if (!resumed || closed || activity.isFinishing() || activity.isDestroyed() || pending == null) return;
        Runnable result = pending;
        pending = null;
        result.run();
    }

    private void show(UpdatePanel next) {
        if (dialog != null) dialog.dismiss();
        dialog = next;
        next.setOnDismissListener(d -> { if (dialog == next) dialog = null; });
        next.show();
    }

    private void open(String address) {
        if (ReaderBuild.ISOLATED || closed || activity.isFinishing()) return;
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(address))
                    .addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            Toast.makeText(activity.getApplicationContext(), "请先启用浏览器，再检查更新。", Toast.LENGTH_LONG).show();
        }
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
