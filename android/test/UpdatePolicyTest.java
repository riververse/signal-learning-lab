package io.github.riververse.reader;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import io.github.riververse.reader.UpdatePolicy.Release;
import io.github.riververse.reader.UpdatePolicy.Scenario;
import io.github.riververse.reader.UpdatePolicy.State;

/** 只用内存中的清单和计数数据源。验证正式渠道分支也无需联网、安装包或设备凭据。 */
final class UpdatePolicyTest {
    private static int assertions;
    private static final String HASH = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    private interface Action { void run() throws IOException; }

    private static void require(boolean ok, String label) {
        if (!ok) throw new AssertionError(label);
        assertions++;
    }

    private static void rejects(Action action, String label) {
        try {
            action.run();
            throw new AssertionError("应拒绝 " + label);
        } catch (IOException expected) {
            assertions++;
        }
    }

    private static Map<String,String> fields() {
        Map<String,String> m = new HashMap<>();
        m.put("versionName", "1.10.0");
        m.put("versionCode", "12");
        m.put("size", "123456");
        m.put("sha256", HASH);
        m.put("notes", "  改进阅读  ");
        m.put("downloadUrl", "https://example.invalid/other.apk");
        return m;
    }

    private static void invalid(String key, String... values) {
        for (String v : values) {
            Map<String,String> m = fields();
            m.put(key, v);
            rejects(() -> new Release(m), key + "=" + v);
        }
    }

    /** 名称与内部版本码必须同向，不能将 1.10.0 按字典序判为早于 1.9.9。 */
    private static void checkRelease() throws IOException {
        Release r = new Release(fields());
        require(r.code == 12 && r.size == 123456 && r.name.equals("1.10.0"), "版本与大小");
        require(r.hash.equals(HASH) && r.notes.equals("改进阅读"), "摘要与说明");
        require(r.downloadUrl().equals("https://github.com/riververse/signal-learning-lab/releases/"
                + "download/river-android-v1.10.0/River-1.10.0.apk"), "下载地址只依赖有效版本号");
        require(r.compare(11, "1.9.9") == State.NEWER, "跨两位数次版本");
        require(r.compare(1, "0.100.10") == State.NEWER, "跨主版本");
        require(r.compare(11, "1.9.9-isolated") == State.NEWER, "本机模拟");
        require(r.compare(12, "1.10.0") == State.CURRENT, "相同版本");
        require(r.compare(12, "1.10.0-isolated") == State.CURRENT, "相同测试版");
        require(r.compare(13, "1.10.1") == State.AHEAD, "本地较新");
        require(r.compare(20, "2.0.0") == State.AHEAD, "不得降级");
        require(r.compare(11, "1.10.0") == State.INVALID, "同名却增加版本码");
        require(r.compare(13, "1.10.0") == State.INVALID, "同名却降低版本码");
        require(r.compare(12, "1.9.0") == State.INVALID, "名称更新但版本码不变");
        require(r.compare(11, "1.11.0") == State.INVALID, "名称回退但版本码更新");
        require(r.compare(13, "1.9.0") == State.INVALID, "名称更新但版本码回退");
        require(r.compare(0, "1.0.0") == State.INVALID, "安装版本缺失");
        for (String name : new String[]{null, "", "1.9", "1.09.0", "1.2.0-beta", "1.2.0-isolated-isolated"}) {
            require(r.compare(1, name) == State.INVALID, "无效安装名称 " + name);
        }
        for (String key : new String[]{"versionName","versionCode","size","sha256"}) {
            Map<String,String> m = fields();
            m.remove(key);
            rejects(() -> new Release(m), "缺少 " + key);
        }
        invalid("versionName", null, "", "1.2", "1.2.03", "v1.2.0", "1.2.0-isolated", "../1.2.3",
                "1.2.3/other.apk", "1.2.3?url=other", "1.2.3#", "1.2.3\n", "1234567.2.3");
        invalid("versionCode", null, "0", "-1", "1.2", "0001", "1e3", "2147483648");
        invalid("size", null, "0", "03", "-2", "42.1", "10000000000");
        invalid("sha256", null, HASH.substring(1), HASH+"a", HASH.replace('0','g'));
        invalid("notes", null, new String(new char[601]).replace('\0','字'));
        Map<String,String> boundary = fields();
        boundary.remove("notes");
        require(new Release(boundary).notes.isEmpty(), "说明可省略");
        boundary.put("versionCode", String.valueOf(Integer.MAX_VALUE));
        boundary.put("notes", new String(new char[600]).replace('\0','字'));
        require(new Release(boundary).notes.length() == 600, "允许长度上限");
    }

    /** 测试渠道应当零次调用外部来源，正式渠道不得以演示版本兜底。 */
    private static void checkChannels() throws IOException {
        require(UpdatePolicy.INDEX.equals("https://riververse.github.io/signal-learning-lab/start/android-latest.json"),
                "固定正式清单地址");
        int[] calls = {0};
        byte[] sample = "仅供测试".getBytes(StandardCharsets.UTF_8);
        UpdatePolicy.Source online = () -> { calls[0]++; return sample; };
        String current = new String(UpdatePolicy.load(true, Scenario.CHECK, 3, "1.2.0-isolated", online),
                StandardCharsets.UTF_8);
        require(current.contains("\"versionCode\":3,") && current.contains("\"versionName\":\"1.2.0\""), "本地同版");
        String newer = new String(UpdatePolicy.load(true, Scenario.AVAILABLE, 3, "1.2.9-isolated", online),
                StandardCharsets.UTF_8);
        require(newer.contains("\"versionCode\":4,") && newer.contains("\"versionName\":\"1.2.10\""), "本地模拟更新");
        rejects(() -> UpdatePolicy.load(true, Scenario.OFFLINE, 3, "1.2.0-isolated", online), "模拟断网");
        rejects(() -> UpdatePolicy.load(true, Scenario.CHECK, 0, "1.2.0-isolated", online), "本机版本码缺失");
        rejects(() -> UpdatePolicy.load(true, Scenario.CHECK, 3, null, online), "本机版本名缺失");
        require(calls[0] == 0, "隔离版不触达外部清单");
        for (Scenario s : new Scenario[]{Scenario.AVAILABLE, Scenario.OFFLINE}) {
            rejects(() -> UpdatePolicy.load(false, s, 3, "1.2.0", online), "正式版不接受模拟入口");
        }
        require(calls[0] == 0, "无效入口不发起请求");
        require(Arrays.equals(sample, UpdatePolicy.load(false, Scenario.CHECK, 3, "1.2.0", online)), "正式渠道读取原始内容");
        require(calls[0] == 1, "一次检查只取一次");
        rejects(() -> UpdatePolicy.load(false, Scenario.CHECK, 3, "1.2.0", () -> {
            throw new IOException("模拟网络不可用");
        }), "正式来源失败不得回退到模拟数据");
    }

    private static void checkLimits() throws IOException {
        byte[] limit = new byte[16 * 1024];
        Arrays.fill(limit, (byte) 37);
        require(Arrays.equals(limit, UpdatePolicy.readLimited(new ByteArrayInputStream(limit))), "16 KiB 完整读取");
        rejects(() -> UpdatePolicy.readLimited(new ByteArrayInputStream(new byte[limit.length+1])), "超出一字节");
        Thread.currentThread().interrupt();
        try {
            rejects(() -> UpdatePolicy.readLimited(new ByteArrayInputStream(limit)), "取消读取");
        } finally {
            Thread.interrupted();
        }
    }

    public static void main(String[] args) throws IOException {
        checkRelease();
        checkChannels();
        checkLimits();
        System.out.println("JVM UpdatePolicy OK, assertions=" + assertions + ", isolated source calls=0");
    }
}
